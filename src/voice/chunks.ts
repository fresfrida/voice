// Splits text into synthesis chunks at sentence ends. Pure; the only place chunking rules live.
import { CHUNKED_PLAYBACK, CHUNK_MAX, CHUNK_MIN } from "../config/constants";

export interface TextChunk {
  text: string;
  /** Offset of this chunk in the full text. */
  start: number;
}

/** A sentence: up to and including its end mark (。！？.!? or a line break), or the trailing rest. */
const SENTENCE = /[^。！？.!?\n]*(?:[。！？.!?\n]+|$)/g;

/**
 * One sentence per chunk. A sentence longer than CHUNK_MAX is split (at a comma or space if one
 * is near the limit); a sentence shorter than CHUNK_MIN is merged with the next one, as long as
 * the result stays within CHUNK_MAX. With CHUNKED_PLAYBACK off, the whole text is one chunk
 * (the earlier whole-text behaviour).
 */
export function splitIntoChunks(text: string): TextChunk[] {
  if (!CHUNKED_PLAYBACK || text.length === 0) return text ? [{ text, start: 0 }] : [];
  const pieces: TextChunk[] = [];
  for (const match of text.matchAll(SENTENCE)) {
    if (match[0].length > 0) pieces.push(...cutLong({ text: match[0], start: match.index }, CHUNK_MAX));
  }

  // Pieces are contiguous, so a short one can absorb the next by appending its text.
  const chunks: TextChunk[] = [];
  let current: TextChunk | null = null;
  for (const piece of pieces) {
    if (current && current.text.length < CHUNK_MIN && current.text.length + piece.text.length <= CHUNK_MAX) {
      current.text += piece.text;
    } else {
      if (current) chunks.push(current);
      current = { ...piece };
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/** Cuts a sentence longer than `max` into pieces, preferring a space or comma near the limit. */
function cutLong(sentence: TextChunk, max: number): TextChunk[] {
  const pieces: TextChunk[] = [];
  let rest = sentence.text;
  let start = sentence.start;
  while (rest.length > max) {
    const window = rest.slice(0, max);
    const soft = Math.max(window.lastIndexOf(" "), window.lastIndexOf("，"), window.lastIndexOf(","), window.lastIndexOf("、"));
    const cut = soft > max * 0.5 ? soft + 1 : max;
    pieces.push({ text: rest.slice(0, cut), start });
    rest = rest.slice(cut);
    start += cut;
  }
  if (rest) pieces.push({ text: rest, start });
  return pieces;
}
