import type { Attachment } from '../types/chat';
import { generateId } from './storage';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_TEXT_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
const MAX_ATTACHMENTS_PER_MESSAGE = 6;

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'xml', 'yaml', 'yml', 'toml', 'ini', 'env', 'log',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'swift', 'c', 'h',
  'cpp', 'hpp', 'cs', 'php', 'sql', 'sh', 'bash', 'zsh', 'html', 'htm', 'css', 'scss', 'less',
  'svg', 'graphql', 'gql', 'prisma', 'dockerfile', 'makefile', 'gitignore', 'vue', 'svelte',
]);

export const ACCEPTED_FILE_TYPES =
  'image/*,.txt,.md,.markdown,.json,.csv,.tsv,.xml,.yaml,.yml,.toml,.ini,.log,.js,.jsx,.ts,.tsx,.py,.rb,.go,.rs,.java,.kt,.swift,.c,.h,.cpp,.hpp,.cs,.php,.sql,.sh,.html,.css,.scss,.svg,.vue,.svelte';

function isTextFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true;
  if (
    file.type === 'application/json' ||
    file.type === 'application/xml' ||
    file.type === 'application/javascript' ||
    file.type === 'application/x-javascript' ||
    file.type === 'application/typescript' ||
    file.type === 'application/x-sh' ||
    file.type === 'image/svg+xml'
  ) {
    return true;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return TEXT_EXTENSIONS.has(ext);
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsText(file);
  });
}

export interface FileReadResult {
  attachments: Attachment[];
  errors: string[];
}

export async function processSelectedFiles(
  files: FileList | File[],
  existingCount: number
): Promise<FileReadResult> {
  const list = Array.from(files);
  const attachments: Attachment[] = [];
  const errors: string[] = [];

  for (const file of list) {
    if (existingCount + attachments.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
      errors.push(`Up to ${MAX_ATTACHMENTS_PER_MESSAGE} attachments can be added per message.`);
      break;
    }

    const isRasterImage = file.type.startsWith('image/') && file.type !== 'image/svg+xml';

    if (isRasterImage) {
      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`"${file.name}" exceeds the 10 MB image size limit.`);
        continue;
      }
      try {
        const dataUrl = await readAsDataURL(file);
        attachments.push({
          id: generateId(),
          name: file.name,
          mimeType: file.type || 'image/png',
          kind: 'image',
          data: dataUrl,
          size: file.size,
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to load "${file.name}".`);
      }
    } else if (isTextFile(file)) {
      if (file.size > MAX_TEXT_BYTES) {
        errors.push(`"${file.name}" exceeds the 1.5 MB text file limit.`);
        continue;
      }
      try {
        const text = await readAsText(file);
        attachments.push({
          id: generateId(),
          name: file.name,
          mimeType: file.type || 'text/plain',
          kind: 'text',
          data: text,
          size: file.size,
        });
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to read "${file.name}".`);
      }
    } else {
      errors.push(`"${file.name}" is not a supported image or text/code file.`);
    }
  }

  return { attachments, errors };
}
