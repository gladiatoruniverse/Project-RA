import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, type Content, type Part } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const serverSupabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const ALLOWED_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
]);

interface IncomingAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'text';
  data: string;
  size: number;
}

interface IncomingMessage {
  role: 'user' | 'model';
  content: string;
  attachments?: IncomingAttachment[];
}

interface StreamChatBody {
  model?: string;
  messages?: IncomingMessage[];
  systemInstruction?: string;
  useWebSearch?: boolean;
}

interface WebSource {
  title: string;
  uri: string;
  snippet?: string;
}

async function fetchWebSearchSources(query: string): Promise<WebSource[]> {
  const sources: WebSource[] = [];

  // 1. Fetch Google News RSS for real-time headlines & news
  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
    const res = await fetch(rssUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    if (res.ok) {
      const xml = await res.text();
      const itemRegex = /<item>([\s\S]*?)<\/item>/g;
      let match;
      while ((match = itemRegex.exec(xml)) !== null && sources.length < 4) {
        const itemContent = match[1];
        const titleMatch = itemContent.match(/<title>([\s\S]*?)<\/title>/);
        const linkMatch = itemContent.match(/<link>([\s\S]*?)<\/link>/);
        const dateMatch = itemContent.match(/<pubDate>([\s\S]*?)<\/pubDate>/);

        if (titleMatch && linkMatch) {
          const title = titleMatch[1].replace(/<\/?(?:![CDATA[)?([^\]]+)(?:\]\])?>/g, '$1').replace(/<[^>]+>/g, '').trim();
          const uri = linkMatch[1].replace(/<\/?(?:![CDATA[)?([^\]]+)(?:\]\])?>/g, '').trim();
          const pubDate = dateMatch ? dateMatch[1].replace(/<[^>]+>/g, '').trim() : '';

          if (uri && (uri.startsWith('http://') || uri.startsWith('https://'))) {
            if (!sources.some((s) => s.uri === uri)) {
              sources.push({
                title,
                uri,
                snippet: pubDate ? `Published: ${pubDate}` : 'Google News Result',
              });
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('Google News RSS search error:', err);
  }

  // 2. Fetch DuckDuckGo HTML search for broader web results
  try {
    const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetch(ddgUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const resultRegex =
        /<a[^>]*class="result__url"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>(.*?)<\/a>/g;
      let match;
      while ((match = resultRegex.exec(html)) !== null && sources.length < 6) {
        let uri = match[1];
        if (uri.includes('uddg=')) {
          try {
            const parsedUrl = new URL(uri.startsWith('http') ? uri : `https:${uri}`);
            const uddg = parsedUrl.searchParams.get('uddg');
            if (uddg) uri = decodeURIComponent(uddg);
          } catch {}
        }
        const title = match[2].replace(/<[^>]+>/g, '').trim();
        const snippet = match[3].replace(/<[^>]+>/g, '').trim();
        if (uri && (uri.startsWith('http://') || uri.startsWith('https://'))) {
          if (!sources.some((s) => s.uri === uri)) {
            sources.push({
              title: title || uri,
              uri,
              snippet,
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('DuckDuckGo search error:', err);
  }

  // 3. Fallback to Wikipedia if needed
  if (sources.length < 3) {
    try {
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&format=json&srlimit=5`;
      const wikiRes = await fetch(wikiUrl, {
        headers: { 'User-Agent': 'RA-AI-Workspace/1.0' },
      });
      if (wikiRes.ok) {
        const wikiData = await wikiRes.json();
        const searchResults = wikiData?.query?.search || [];
        for (const item of searchResults) {
          if (sources.length >= 6) break;
          const title = item.title;
          const uri = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
          const snippet = (item.snippet || '').replace(/<[^>]+>/g, '').trim();
          if (!sources.some((s) => s.uri === uri)) {
            sources.push({ title, uri, snippet });
          }
        }
      }
    } catch (err) {
      console.error('Wikipedia fallback search error:', err);
    }
  }

  return sources.slice(0, 6);
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripDataUriPrefix(data: string): string {
  const commaIdx = data.indexOf(',');
  if (data.startsWith('data:') && commaIdx !== -1) {
    return data.slice(commaIdx + 1);
  }
  return data;
}

function formatErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const upper = raw.toUpperCase();

  if (raw === 'MISSING_API_KEY') {
    return {
      status: 500,
      message:
        'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets and try again.',
    };
  }
  if (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('403') ||
    upper.includes('401')
  ) {
    return {
      status: 403,
      message:
        'Your Gemini API key appears invalid or lacks permission for this request. Please verify it in Settings > Secrets.',
    };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429') || upper.includes('QUOTA')) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached for this model. Try switching to Gemini 4 Flash or Gemini 3.1 Flash Lite, or verify your billing tier in Settings > Secrets.',
    };
  }
  if (upper.includes('NOT_FOUND') || upper.includes('404')) {
    return {
      status: 404,
      message:
        'The selected model is currently unavailable for your API key. Try switching to Gemini 4 Flash.',
    };
  }
  if (upper.includes('SAFETY') || upper.includes('BLOCKED')) {
    return {
      status: 400,
      message: 'The response was blocked by safety filters. Please rephrase your request and try again.',
    };
  }
  if (upper.includes('INVALID_ARGUMENT') || upper.includes('400')) {
    return {
      status: 400,
      message: `Invalid request sent to Gemini: ${raw}`,
    };
  }
  return {
    status: 500,
    message: raw || 'An unexpected error occurred while communicating with Gemini. Please try again.',
  };
}

function buildGeminiContents(messages: IncomingMessage[]): Content[] {
  const contents: Content[] = [];

  for (const msg of messages) {
    const parts: Part[] = [];

    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments) {
        if (!att || typeof att.data !== 'string') continue;

        if (att.kind === 'image') {
          const base64 = stripDataUriPrefix(att.data);
          if (base64.length > 0) {
            parts.push({
              inlineData: {
                mimeType: att.mimeType || 'image/png',
                data: base64,
              },
            });
          }
        } else if (att.kind === 'text') {
          parts.push({
            text: `Attached file: ${att.name}\n\`\`\`\n${att.data}\n\`\`\``,
          });
        }
      }
    }

    if (typeof msg.content === 'string' && msg.content.trim().length > 0) {
      parts.push({ text: msg.content });
    }

    if (parts.length > 0) {
      contents.push({
        role: msg.role === 'model' ? 'model' : 'user',
        parts,
      });
    }
  }

  return contents;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });
  app.get('/api/config', (_req: Request, res: Response) => {
    res.json({
      supabaseUrl: process.env.VITE_SUPABASE_URL || '',
      supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY || '',
    });
  });

  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (serverSupabase && token) {
      try {
        await serverSupabase.auth.getUser(token);
      } catch (err) {
        console.warn('Optional token verification warning:', err);
      }
    }

    const body = (req.body || {}) as StreamChatBody;
    const requestedModel = typeof body.model === 'string' ? body.model.trim() : 'gemini-4-hydrogen';
    const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : 'gemini-4-hydrogen';
    const messages = Array.isArray(body.messages) ? body.messages : [];
    let systemInstruction =
      typeof body.systemInstruction === 'string' ? body.systemInstruction.trim() : '';
    const useWebSearch = Boolean(body.useWebSearch);

    if (messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    let webSources: WebSource[] = [];
    if (useWebSearch) {
      const userMessages = messages.filter((m) => m.role === 'user');
      const lastUserMsg = userMessages[userMessages.length - 1];
      let query = lastUserMsg?.content?.trim() || '';

      // Rewrite short follow-up queries like "For ssc" by combining them with previous user messages
      if (userMessages.length > 1 && query.length < 25 && !query.toLowerCase().includes('what') && !query.toLowerCase().includes('how') && !query.toLowerCase().includes('why')) {
        const prevUserMsg = userMessages[userMessages.length - 2];
        if (prevUserMsg && prevUserMsg.content) {
          query = `${prevUserMsg.content} ${query}`;
        }
      }

      if (query) {
        webSources = await fetchWebSearchSources(query);
      }
    }

    if (webSources.length > 0) {
      const searchContext = webSources
        .map(
          (s, idx) =>
            `[${idx + 1}] Title: ${s.title}\nURL: ${s.uri}\nSnippet: ${s.snippet || 'N/A'}`
        )
        .join('\n\n');
      const webInstruction = `\n\nReal-time Web Search Results:\n${searchContext}\n\nInstructions: Use ONLY these live search results to answer the user's question directly with dates and facts. Never say you don't have real-time access. Cite sources using [1], [2], etc.`;
      systemInstruction = systemInstruction ? `${systemInstruction}\n${webInstruction}` : webInstruction;
    }

    const contents = buildGeminiContents(messages);
    if (contents.length === 0) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      const formatted = formatErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let aborted = false;
    const onResponseClose = () => {
      if (!res.writableEnded) {
        aborted = true;
      }
    };
    res.on('close', onResponseClose);

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!aborted && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: systemInstruction
          ? {
              systemInstruction,
            }
          : undefined,
      });

      let emittedText = false;
      let lastFinishReason: string | undefined;

      for await (const chunk of stream) {
        if (aborted) break;
        const candidate = chunk.candidates?.[0];
        const finishReason = candidate?.finishReason;
        if (finishReason) {
          lastFinishReason = String(finishReason);
        }

        const delta = chunk.text;
        if (typeof delta === 'string' && delta.length > 0) {
          emittedText = true;
          writeEvent({ type: 'delta', text: delta });
        }
      }

      if (!aborted) {
        if (webSources.length > 0) {
          const sources = webSources.map((s) => ({
            title: s.title,
            uri: s.uri,
          }));
          writeEvent({ type: 'sources', sources });
        }

        if (!emittedText) {
          const reasonMsg =
            lastFinishReason && lastFinishReason !== 'STOP'
              ? `The model returned an empty response (finish reason: ${lastFinishReason}).`
              : 'The model returned an empty response. Please try again or switch models.';
          writeEvent({ type: 'error', error: reasonMsg });
        } else {
          writeEvent({ type: 'done' });
        }
      }
    } catch (err) {
      console.error(`[RA /api/chat/stream] model=${model} error:`, err);
      if (!aborted) {
        const formatted = formatErrorMessage(err);
        writeEvent({ type: 'error', error: formatted.message });
      }
    } finally {
      res.off('close', onResponseClose);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RA workspace server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RA server:', err);
  process.exit(1);
});
