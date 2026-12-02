export interface Artifact {
  id: string;
  title: string;
  type: 'html' | 'svg';
  code: string;
}

export function extractArtifacts(content: string): Artifact[] {
  if (!content || typeof content !== 'string') return [];
  const artifacts: Artifact[] = [];
  let counter = 1;

  // 1. Match fenced code blocks (```html ... ```, ```svg ... ```, ```xml ... <svg ... ```)
  const fenceRegex = /```([a-zA-Z_-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    const lang = (match[1] || '').toLowerCase();
    const code = match[2].trim();

    if (lang === 'html' || lang === 'svg' || (lang === 'xml' && code.includes('<svg')) || code.startsWith('<!DOCTYPE') || code.startsWith('<html') || code.startsWith('<svg')) {
      const type: 'html' | 'svg' = lang === 'svg' || code.startsWith('<svg') ? 'svg' : 'html';
      
      // Try to infer title
      let title = type === 'svg' ? `SVG Graphic ${counter}` : `Interactive App ${counter}`;
      if (type === 'html') {
        const titleMatch = code.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleMatch && titleMatch[1]) {
          title = titleMatch[1].replace(/<[^>]+>/g, '').trim();
        } else {
          const h1Match = code.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
          if (h1Match && h1Match[1]) {
            title = h1Match[1].replace(/<[^>]+>/g, '').trim();
          }
        }
      } else {
        const idMatch = code.match(/id="([^"]+)"/i);
        if (idMatch) {
          title = `SVG: ${idMatch[1]}`;
        }
      }

      artifacts.push({
        id: `art-${counter++}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        type,
        code,
      });
    }
  }

  // 2. If no fenced blocks found, check for raw un-fenced <!DOCTYPE html> or <html ...> or <svg ...>
  if (artifacts.length === 0) {
    const trimmed = content.trim();
    if (trimmed.startsWith('<!DOCTYPE html>') || trimmed.startsWith('<html') || trimmed.startsWith('<svg')) {
      const type: 'html' | 'svg' = trimmed.startsWith('<svg') ? 'svg' : 'html';
      let title = type === 'svg' ? 'SVG Graphic' : 'Interactive Web Application';
      if (type === 'html') {
        const titleMatch = trimmed.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleMatch && titleMatch[1]) {
          title = titleMatch[1].replace(/<[^>]+>/g, '').trim();
        }
      }
      artifacts.push({
        id: `art-raw-${Math.random().toString(36).slice(2, 7)}`,
        title,
        type,
        code: trimmed,
      });
    }
  }

  return artifacts;
}
