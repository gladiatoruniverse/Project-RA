export type ThemeMode = 'light' | 'dark';

export type ModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'gemini-2.5-flash'
  | 'gemini-2.5-pro';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'text';
  /** Base64 data URL (for images) or UTF-8 string content (for text/code files) */
  data: string;
  size: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  attachments?: Attachment[];
  sources?: { title: string; uri: string }[];
  createdAt: number;
  model?: ModelId;
  error?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  knowledgeText: string;
  createdAt: number;
  updatedAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  model: ModelId;
  projectId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceSettings {
  systemInstruction: string;
  defaultModel: ModelId;
}
