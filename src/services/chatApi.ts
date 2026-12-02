import type { ChatMessage, ModelId } from '../types/chat';
import { getSupabase } from '../lib/supabase';

export interface StreamChatOptions {
  model: ModelId;
  messages: ChatMessage[];
  systemInstruction?: string;
  useWebSearch?: boolean;
  signal?: AbortSignal;
  onDelta: (text: string) => void;
  onSources?: (sources: { title: string; uri: string }[]) => void;
}

export async function streamChatCompletion({
  model,
  messages,
  systemInstruction,
  useWebSearch,
  signal,
  onDelta,
  onSources,
}: StreamChatOptions): Promise<void> {
  const payloadMessages = messages
    .filter((m) => !m.error && (m.content.trim().length > 0 || (m.attachments && m.attachments.length > 0)))
    .map((m) => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments?.filter((a) => a.data.length > 0),
    }));

  const supabase = await getSupabase();
  let accessToken: string | undefined = undefined;
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    accessToken = data?.session?.access_token;
  }

  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({
      model,
      messages: payloadMessages,
      systemInstruction: systemInstruction?.trim() || undefined,
      useWebSearch,
    }),
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (typeof data?.error === 'string' && data.error.trim()) {
        errorMessage = data.error;
      }
    } catch {
      const fallbackText = await response.text().catch(() => '');
      if (fallbackText.trim()) {
        errorMessage = fallbackText.slice(0, 240);
      }
    }
    throw new Error(errorMessage);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body is unavailable in this browser.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let receivedDelta = false;
  let receivedDone = false;

  const processEventBlock = (rawEvent: string): boolean => {
    const lines = rawEvent.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;

      let parsed: {
        type?: string;
        text?: string;
        sources?: { title: string; uri: string }[];
        error?: string;
      };
      try {
        parsed = JSON.parse(jsonStr);
      } catch {
        continue;
      }

      if (parsed.type === 'delta' && typeof parsed.text === 'string') {
        if (parsed.text.length > 0) {
          receivedDelta = true;
          onDelta(parsed.text);
        }
      } else if (parsed.type === 'sources' && Array.isArray(parsed.sources)) {
        onSources?.(parsed.sources);
      } else if (parsed.type === 'error') {
        throw new Error(parsed.error || 'Gemini returned an error while generating a response.');
      } else if (parsed.type === 'done') {
        receivedDone = true;
        return true;
      }
    }
    return false;
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() ?? '';

      for (const rawEvent of events) {
        if (processEventBlock(rawEvent)) {
          return;
        }
      }
    }

    // Flush any remaining buffered bytes
    buffer += decoder.decode();
    if (buffer.trim()) {
      processEventBlock(buffer);
    }

    if (!receivedDelta && !receivedDone && !signal?.aborted) {
      throw new Error(
        'The server closed the stream before returning any response. Please try again.'
      );
    }
  } finally {
    reader.releaseLock();
  }
}
