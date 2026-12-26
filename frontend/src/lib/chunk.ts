const SENTENCE_SPLIT_RE = /(?<=[.!?।؟])\s+|\n+/;

export const TTS_MAX_CHARS = 500;
export const TTS_TIMEOUT_MS = 90_000;

export function chunkTextForTts(text: string, maxChars = TTS_MAX_CHARS): string[] {
  const cleaned = (text || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (maxChars < 1) throw new Error("maxChars must be at least 1");

  const sentences = cleaned
    .split(SENTENCE_SPLIT_RE)
    .map((part) => part.trim())
    .filter(Boolean);
  const source = sentences.length ? sentences : [cleaned];

  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    if (current) {
      chunks.push(current);
      current = "";
    }
  };

  for (const sentence of source) {
    for (const piece of splitLongSpan(sentence, maxChars)) {
      if (!current) {
        current = piece;
      } else if (current.length + 1 + piece.length <= maxChars) {
        current = `${current} ${piece}`;
      } else {
        flush();
        current = piece;
      }
    }
  }
  flush();
  return chunks;
}

function splitLongSpan(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const parts: string[] = [];
  let remaining = text;
  while (remaining) {
    if (remaining.length <= maxChars) {
      parts.push(remaining);
      break;
    }
    const window = remaining.slice(0, maxChars);
    let splitAt = Math.max(window.lastIndexOf(", "), window.lastIndexOf("; "), window.lastIndexOf(" "));
    if (splitAt < Math.floor(maxChars / 3)) splitAt = maxChars;
    let piece = remaining.slice(0, splitAt).trim();
    if (!piece) {
      piece = remaining.slice(0, maxChars);
      splitAt = maxChars;
    }
    parts.push(piece);
    remaining = remaining.slice(splitAt).replace(/^[\s,;]+/, "");
  }
  return parts;
}
