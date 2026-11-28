// Splits text into synthesis chunks at sentence ends. Pure; the only place chunking rules live.
import { CHUNKED_PLAYBACK, CHUNK_FIRST_MAX, CHUNK_LATER_MAX } from "../config/constants";

export interface TextChunk {
  text: string;
  /** Offset of this chunk in the full text. */
  start: number;
}

/** A sentence: up to and including its end mark (。！？.!? or a line break), or the trailing rest. */
const SENTENCE = /[^。！？.!?\n]*(?:[。！？.!?\n]+|$)/g;

/**
 * First chunk: one sentence (at most CHUNK_FIRST_MAX characters) for the fastest first audio.
 * Later chunks: whole sentences packed up to CHUNK_LATER_MAX. A sentence is cut only when it
 * alone is longer than the limit (at a space or comma if one is near). With CHUNKED_PLAYBACK
 * off, the whole text is one chunk (the earlier whole-text behaviour).
 */
export function splitIntoChunks(text: string): TextChunk[] {
  if (!CHUNKED_PLAYBACK || text.length === 0) return text ? [{ text, start: 0 }] : [];
  const sentences: TextChunk[] = [];
  for (const match of text.matchAll(SENTENCE)) {
    if (match[0].length > 0) sentences.push({ text: match[0], start: match.index });
  }

  const [first, ...rest] = sentences;
  if (!first) return [];
  // First chunk: the first sentence, or its first piece if that sentence is very long.
  const firstPieces = cutLong(first, CHUNK_FIRST_MAX);
  const chunks: TextChunk[] = [firstPieces[0]];
  const remaining = firstPieces.length > 1
    ? [{ text: first.text.slice(firstPieces[0].text.length), start: first.start + firstPieces[0].text.length }, ...rest]
    : rest;

  // Later chunks: pack whole sentences (they are contiguous) up to CHUNK_LATER_MAX.
  let current: TextChunk | null = null;
  for (const sentence of remaining) {
    for (const piece of cutLong(sentence, CHUNK_LATER_MAX)) {
      if (current && current.text.length + piece.text.length <= CHUNK_LATER_MAX) {
        current.text += piece.text;
      } else {
        if (current) chunks.push(current);
        current = { ...piece };
      }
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
