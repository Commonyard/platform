// The presentation of a project: a small part of Markdown, turned into pieces the site can draw safely.
export const MAX_DOC = 12000;

export type Span = { text: string; kind?: 'bold' | 'code' } | { text: string; kind: 'link'; url: string };
export type Block =
  | { kind: 'title'; level: 2 | 3; spans: Span[] }
  | { kind: 'text'; spans: Span[] }
  | { kind: 'list'; ordered: boolean; items: Span[][] }
  | { kind: 'code'; text: string };

/** What was pasted, cleaned. Null when it is empty or too long. */
export function readDoc(value: unknown): string | null {
  let text = typeof value === 'string' ? value.replaceAll('\r\n', '\n').trim() : '';
  // Copying a block from Claude sometimes takes its frame too.
  const framed = /^```(?:markdown|md)?\n([\s\S]*)\n```$/.exec(text);
  if (framed) text = framed[1]!.trim();
  return text && text.length <= MAX_DOC ? text : null;
}

function spans(text: string): Span[] {
  const found: Span[] = [];
  let from = 0;
  for (const m of text.matchAll(/\*\*([^*\n]+)\*\*|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g)) {
    if (m.index > from) found.push({ text: text.slice(from, m.index) });
    if (m[1]) found.push({ text: m[1], kind: 'bold' });
    else if (m[2]) found.push({ text: m[2], kind: 'code' });
    else found.push({ text: m[3]!, kind: 'link', url: m[4]! });
    from = m.index + m[0].length;
  }
  if (from < text.length) found.push({ text: text.slice(from) });
  return found;
}

/** Anything we do not know stays plain text. `name`: a first title that repeats it is left out. */
export function blocks(doc: string, name = ''): Block[] {
  const found: Block[] = [];
  const lines = doc.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!line.trim()) continue;
    if (line.startsWith('```')) {
      const start = i + 1;
      while (i + 1 < lines.length && !lines[i + 1]!.startsWith('```')) i++;
      found.push({ kind: 'code', text: lines.slice(start, ++i).join('\n') });
      continue;
    }
    const title = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (title) {
      if (!found.length && title[2]!.toLowerCase() === name.toLowerCase()) continue;
      found.push({ kind: 'title', level: title[1]!.length <= 2 ? 2 : 3, spans: spans(title[2]!) });
      continue;
    }
    const item = /^\s*(?:[-*]|(\d+)[.)])\s+(.+)$/.exec(line);
    const last = found.at(-1);
    const joined = i > 0 && lines[i - 1]!.trim() !== '';
    if (item) {
      const ordered = item[1] !== undefined;
      if (last?.kind === 'list' && last.ordered === ordered) last.items.push(spans(item[2]!));
      else found.push({ kind: 'list', ordered, items: [spans(item[2]!)] });
    } else if (joined && last?.kind === 'text') last.spans.push({ text: ' ' }, ...spans(line.trim()));
    else if (joined && last?.kind === 'list') last.items.at(-1)!.push({ text: ' ' }, ...spans(line.trim()));
    else if (!/^\s*([-*_]\s*){3,}$/.test(line)) found.push({ kind: 'text', spans: spans(line.trim()) });
  }
  return found;
}
