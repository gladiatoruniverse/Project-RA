import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ChatMessage, Conversation, ModelId, Project, ThemeMode, WorkspaceSettings } from '../types/chat';

let client: SupabaseClient | null = null;

export async function getSupabase(): Promise<SupabaseClient | null> {
  if (client) return client;

  let url = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  let key = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

  if (!url || !key) {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const cfg = await res.json();
        url = cfg.supabaseUrl || '';
        key = cfg.supabaseAnonKey || '';
      }
    } catch {
      // fallback to local mode
    }
  }

  if (!url || !key) return null;
  client = createClient(url, key);
  return client;
}

export async function fetchCloudWorkspace(userId: string): Promise<{
  conversations: Conversation[];
  projects: Project[];
  settings: Partial<WorkspaceSettings> | null;
  theme: ThemeMode | null;
}> {
  const supabase = await getSupabase();
  if (!supabase) return { conversations: [], projects: [], settings: null, theme: null };

  const [{ data: convRows }, { data: msgRows }, { data: projRows }, { data: settingsRow }] = await Promise.all([
    supabase
      .from('conversations')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('projects')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  const msgsByConv = new Map<string, ChatMessage[]>();
  for (const m of msgRows || []) {
    const list = msgsByConv.get(m.conversation_id) || [];
    list.push({
      id: m.id,
      role: m.role === 'assistant' ? 'model' : 'user',
      content: m.content,
      createdAt: new Date(m.created_at).getTime(),
    });
    msgsByConv.set(m.conversation_id, list);
  }

  const conversations: Conversation[] = (convRows || []).map((c: any) => ({
    id: c.id,
    title: c.title,
    model: (c.model || 'gemini-2.5-flash') as ModelId,
    projectId: c.project_id || null,
    messages: msgsByConv.get(c.id) || [],
    createdAt: new Date(c.created_at).getTime(),
    updatedAt: new Date(c.updated_at).getTime(),
  }));

  const projects: Project[] = (projRows || []).map((p: any) => ({
    id: p.id,
    name: p.name,
    description: p.description || '',
    systemPrompt: p.system_prompt || '',
    knowledgeText: p.knowledge_text || '',
    createdAt: new Date(p.created_at).getTime(),
    updatedAt: new Date(p.updated_at).getTime(),
  }));

  return {
    conversations,
    projects,
    settings: settingsRow
      ? {
          systemInstruction: settingsRow.system_instructions || '',
          defaultModel: (settingsRow.default_model || 'gemini-2.5-flash') as ModelId,
        }
      : null,
    theme: (settingsRow?.theme as ThemeMode) || null,
  };
}

export async function syncConversationToCloud(userId: string, conv: Conversation) {
  const supabase = await getSupabase();
  if (!supabase) return;

  const { error: convError } = await supabase.from('conversations').upsert({
    id: conv.id,
    user_id: userId,
    title: conv.title,
    model: conv.model,
    project_id: conv.projectId || null,
    created_at: new Date(conv.createdAt).toISOString(),
    updated_at: new Date(conv.updatedAt).toISOString(),
  });
  if (convError) {
    console.error('Supabase sync error:', convError);
  }

  // Replace messages for this conversation cleanly
  const { error: delError } = await supabase.from('messages').delete().eq('conversation_id', conv.id);
  if (delError) {
    console.error('Supabase sync error:', delError);
  }

  const validMsgs = conv.messages.filter((m) => !m.error && m.content.trim().length > 0);
  if (validMsgs.length > 0) {
    const { error: insError } = await supabase.from('messages').insert(
      validMsgs.map((m) => ({
        id: m.id,
        conversation_id: conv.id,
        user_id: userId,
        role: m.role === 'model' ? 'assistant' : 'user',
        content: m.content,
        created_at: new Date(m.createdAt).toISOString(),
      }))
    );
    if (insError) {
      console.error('Supabase sync error:', insError);
    }
  }
}

export async function deleteConversationFromCloud(convId: string) {
  const supabase = await getSupabase();
  if (!supabase) return;
  await supabase.from('conversations').delete().eq('id', convId);
}

export async function syncProjectToCloud(userId: string, project: Project) {
  const supabase = await getSupabase();
  if (!supabase) return;

  const { error } = await supabase.from('projects').upsert({
    id: project.id,
    user_id: userId,
    name: project.name,
    description: project.description || '',
    system_prompt: project.systemPrompt || '',
    knowledge_text: project.knowledgeText || '',
    created_at: new Date(project.createdAt).toISOString(),
    updated_at: new Date(project.updatedAt).toISOString(),
  });
  if (error) {
    console.error('Supabase project sync error:', error);
  }
}

export async function deleteProjectFromCloud(projectId: string) {
  const supabase = await getSupabase();
  if (!supabase) return;
  await supabase.from('projects').delete().eq('id', projectId);
}

export async function syncSettingsToCloud(
  userId: string,
  settings: WorkspaceSettings,
  theme: ThemeMode
) {
  const supabase = await getSupabase();
  if (!supabase) return;

  await supabase.from('user_settings').upsert({
    user_id: userId,
    system_instructions: settings.systemInstruction,
    default_model: settings.defaultModel,
    theme,
    updated_at: new Date().toISOString(),
  });
}