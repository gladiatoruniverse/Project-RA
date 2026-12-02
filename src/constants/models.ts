import type { ModelId } from '../types/chat';

export interface ModelOption {
  id: ModelId;
  name: string;
  shortName: string;
  description: string;
}

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Flash',
    shortName: '4 Flash',
    description: 'Fast, capable reasoning for everyday work',
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash Lite',
    shortName: '3.1 Lite',
    description: 'Ultra-fast responses for quick drafts and lookups',
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    shortName: '2.5 Flash',
    description: 'Balanced speed and multimodal versatility',
  },
  
];

export const DEFAULT_MODEL: ModelId = 'gemini-2.5-flash';

export function getModelOption(id: ModelId): ModelOption {
  return MODEL_OPTIONS.find((m) => m.id === id) ?? MODEL_OPTIONS[0];
}

export interface QuickStartPrompt {
  id: string;
  category: string;
  title: string;
  prompt: string;
}

export const QUICK_START_PROMPTS: QuickStartPrompt[] = [
  {
    id: 'arch-event-bus',
    category: 'Architecture',
    title: 'Typed TypeScript event bus',
    prompt:
      'Design a clean, zero-dependency TypeScript event bus with strongly typed event payloads, one-time listeners, and automatic unsubscribe cleanup. Include usage examples.',
  },
  {
    id: 'db-comparison',
    category: 'Analysis',
    title: 'Compare local-first databases',
    prompt:
      'Compare SQLite, PostgreSQL, and DuckDB for an analytics-heavy application. Present the trade-offs in a clear comparison table covering concurrency, query speed, and operational overhead.',
  },
  {
    id: 'writing-rfc',
    category: 'Writing',
    title: 'Draft a concise technical RFC',
    prompt:
      'Help me outline a crisp, 1-page technical RFC proposing a gradual migration from a legacy REST API to a typed RPC layer, including risks and rollback strategy.',
  },
  {
    id: 'systems-hashing',
    category: 'Systems',
    title: 'Explain consistent hashing visually',
    prompt:
      'Explain how consistent hashing with virtual nodes minimizes key redistribution when servers join or leave a cluster. Include a clear ASCII ring diagram and pseudocode.',
  },
];

export interface SystemInstructionPreset {
  id: string;
  label: string;
  instruction: string;
}

export const SYSTEM_INSTRUCTION_PRESETS: SystemInstructionPreset[] = [
  {
    id: 'balanced',
    label: 'Clear & Direct',
    instruction:
      'You are RA, a thoughtful and concise AI workspace assistant. Give direct, well-structured answers without unnecessary filler. Use clean Markdown formatting and code blocks when helpful.',
  },
  {
    id: 'engineer',
    label: 'Senior Engineer',
    instruction:
      'Act as a principal software engineer. Prioritize correctness, edge cases, clean architecture, and idiomatic TypeScript/Python/SQL. Explain trade-offs briefly and provide production-ready code.',
  },
  {
    id: 'editor',
    label: 'Editorial Partner',
    instruction:
      'Act as a sharp editorial writing partner. Favor clarity, active voice, and natural rhythm. Tighten prose without losing the author’s voice, and explain major revisions briefly.',
  },
  {
    id: 'tutor',
    label: 'First-Principles Tutor',
    instruction:
      'Explain complex topics from first principles using clear analogies, structured breakdowns, and concrete examples. Check assumptions and highlight common misconceptions.',
  },
];
