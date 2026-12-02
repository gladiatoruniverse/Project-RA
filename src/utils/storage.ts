import type { Conversation, ModelId, Project, ThemeMode, WorkspaceSettings } from '../types/chat';
import { DEFAULT_MODEL, MODEL_OPTIONS } from '../constants/models';

const KEYS = {
  CONVERSATIONS: 'ra_conversations_v1',
  ACTIVE_CHAT_ID: 'ra_active_chat_v1',
  SETTINGS: 'ra_settings_v1',
  THEME: 'ra_theme',
  SIDEBAR_OPEN: 'ra_sidebar_open_v1',
  PROJECTS: 'ra_projects_v1',
} as const;

const VALID_MODEL_IDS = new Set<string>(MODEL_OPTIONS.map((m) => m.id));

function isValidModelId(val: unknown): val is ModelId {
  return typeof val === 'string' && VALID_MODEL_IDS.has(val);
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(KEYS.CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && typeof c.id === 'string' && Array.isArray(c.messages))
      .map((c) => ({
        ...c,
        title: typeof c.title === 'string' && c.title.trim() ? c.title : 'Untitled Chat',
        model: isValidModelId(c.model) ? c.model : DEFAULT_MODEL,
        createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
        updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : Date.now(),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(KEYS.CONVERSATIONS, JSON.stringify(conversations));
    return { ok: true };
  } catch {
    // Handle localStorage quota gracefully by trimming large base64 images from older chats if needed
    try {
      const trimmed = conversations.map((conv, index) => {
        if (index < 2) return conv;
        return {
          ...conv,
          messages: conv.messages.map((msg) => ({
            ...msg,
            attachments: msg.attachments?.map((att) =>
              att.kind === 'image' && att.data.length > 50_000
                ? { ...att, data: '' }
                : att
            ),
          })),
        };
      });
      localStorage.setItem(KEYS.CONVERSATIONS, JSON.stringify(trimmed));
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Browser storage is full. Consider deleting older conversations with large images.',
      };
    }
  }
}

export function loadActiveChatId(): string | null {
  try {
    return localStorage.getItem(KEYS.ACTIVE_CHAT_ID);
  } catch {
    return null;
  }
}

export function saveActiveChatId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(KEYS.ACTIVE_CHAT_ID, id);
    } else {
      localStorage.removeItem(KEYS.ACTIVE_CHAT_ID);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSettings(): WorkspaceSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) {
      return { systemInstruction: '', defaultModel: DEFAULT_MODEL };
    }
    const parsed = JSON.parse(raw);
    return {
      systemInstruction:
        typeof parsed?.systemInstruction === 'string' ? parsed.systemInstruction : '',
      defaultModel: isValidModelId(parsed?.defaultModel) ? parsed.defaultModel : DEFAULT_MODEL,
    };
  } catch {
    return { systemInstruction: '', defaultModel: DEFAULT_MODEL };
  }
}

export function saveSettings(settings: WorkspaceSettings): void {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(KEYS.THEME);
    if (stored === 'light' || stored === 'dark') return stored;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // Ignore
  }
}

export function loadSidebarOpen(): boolean {
  try {
    const raw = localStorage.getItem(KEYS.SIDEBAR_OPEN);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // Ignore
  }
  return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
}

export function saveSidebarOpen(open: boolean): void {
  try {
    localStorage.setItem(KEYS.SIDEBAR_OPEN, String(open));
  } catch {
    // Ignore
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveChatTitle(text: string, fallbackAttachmentName?: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length > 0) {
    return cleaned.length > 48 ? `${cleaned.slice(0, 48).trimEnd()}…` : cleaned;
  }
  if (fallbackAttachmentName) {
    return `Analysis: ${fallbackAttachmentName}`;
  }
  return 'New Chat';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(KEYS.PROJECTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
      .map((p) => ({
        id: p.id,
        name: p.name,
        description: typeof p.description === 'string' ? p.description : '',
        systemPrompt: typeof p.systemPrompt === 'string' ? p.systemPrompt : '',
        knowledgeText: typeof p.knowledgeText === 'string' ? p.knowledgeText : '',
        createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
        updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveProjects(projects: Project[]): void {
  try {
    localStorage.setItem(KEYS.PROJECTS, JSON.stringify(projects));
  } catch {
    // Ignore
  }
}

