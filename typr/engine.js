// Pure helpers for the TYPR demo. The page simulates typing in the browser; these mirror the
// documented rules of the real app (docs/TECHNICAL.md): ms per character = 60000 / CPM,
// Enter and Tab are kept, other control characters are removed, emoji count as one character.

// Everything below U+0020 except Tab (\t), LF (\n), CR (\r), plus DEL.
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export const msPerChar = (cpm) => 60000 / cpm;

export const chars = (text) => Array.from(text); // code points: a surrogate pair is one character

export function cleanText(text) {
  const normal = text.replace(/\r\n/g, '\n'); // CRLF is one Enter
  const removed = (normal.match(CONTROL) || []).length;
  return { text: normal.replace(CONTROL, ''), removed };
}

export const estimateSeconds = (count, cpm) => Math.max(count ? 1 : 0, Math.floor((count * 60) / cpm));

export const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
