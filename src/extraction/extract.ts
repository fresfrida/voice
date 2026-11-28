// Pulls the main readable text out of a page. Knows about the DOM only.
import { Readability } from "@mozilla/readability";
import { MAX_CHARS } from "../config/constants";
import type { ExtractedPage } from "../shared/types";

const SENTENCE_ENDS = /[。！？.!?]/g;
const SENTENCE_LOOKBACK = 300;

export function extractMainText(doc: Document): ExtractedPage {
  const article = new Readability(doc.cloneNode(true) as Document).parse();
  const raw = article?.textContent?.trim() ? article.textContent : bodyText(doc);
  return {
    text: capAtSentence(collapseWhitespace(raw), MAX_CHARS),
    title: (article?.title || doc.title || "").trim(),
    htmlLang: doc.documentElement.lang || "",
    url: doc.URL,
  };
}

function bodyText(doc: Document): string {
  const body = doc.body;
  if (!body) return "";
  // innerText respects layout (hidden text dropped); jsdom has no layout, so fall back to textContent there.
  return body.innerText ?? body.textContent ?? "";
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Cut at max, then back to the last sentence end if one is within the last 300 characters. */
export function capAtSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  let lastEnd = -1;
  for (const match of cut.matchAll(SENTENCE_ENDS)) lastEnd = match.index;
  return lastEnd >= max - SENTENCE_LOOKBACK ? cut.slice(0, lastEnd + 1) : cut;
}
