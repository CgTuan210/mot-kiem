export const MAX_CHAT_LENGTH = 120;

const BLOCKED_TERMS = [
  'dm', 'dmm', 'dkm', 'vcl', 'vl', 'cl', 'cc', 'cmm', 'dcm', 'dit', 'du ma', 'con cac', 'lon', 'buoi',
  'fuck', 'shit', 'bitch', 'asshole', 'nigger', 'faggot', 'retard',
] as const;

export function normalizeForFilter(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function sanitizeChatText(raw: string): string {
  // Strip ASCII control chars, collapse whitespace, and enforce length cap.
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CHAT_LENGTH);
}

export function filterProfanity(raw: string): { text: string; censored: boolean } {
  const cleaned = sanitizeChatText(raw);
  if (!cleaned) return { text: '', censored: false };

  let censored = false;
  const normalized = normalizeForFilter(cleaned);
  let out = cleaned;

  for (const term of BLOCKED_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'gi');
    const matches: Array<{ start: number; end: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(normalized)) !== null) {
      matches.push({ start: m.index, end: m.index + m[0].length });
    }
    if (matches.length > 0 && normalized.length === cleaned.length) {
      censored = true;
      for (let i = matches.length - 1; i >= 0; i--) {
        out = `${out.slice(0, matches[i].start)}***${out.slice(matches[i].end)}`;
      }
      break;
    } else if (matches.length > 0) {
      censored = true;
      out = out.replace(new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'giu'), '***');
      if (out === cleaned) out = '***';
    }
  }
  return { text: out, censored };
}
