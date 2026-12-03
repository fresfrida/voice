// Pulls the main readable text out of a page. Knows about the DOM only.
import { Readability } from "@mozilla/readability";
import { MAX_READ_CHARS } from "../config/constants";
import type { ExtractedPage } from "../shared/types";
import { extractVisibleText } from "./visible";

const SENTENCE_ENDS = /[。！？.!?]/g;
const SENTENCE_LOOKBACK = 300;
/** Below this, visible-text extraction is taken to have missed the article. */
const MIN_VISIBLE_CHARS = 200;

/** Visible text from the live page first; Readability on a clone if that finds too little. */
export function extractMainText(doc: Document): ExtractedPage {
  const visible = extractVisibleText(doc);
  if (visible.text.length >= MIN_VISIBLE_CHARS) {
    return {
      text: capAtSentence(visible.text, MAX_READ_CHARS),
      title: (visible.title || doc.title || "").trim(),
      htmlLang: doc.documentElement.lang || "",
      url: doc.URL,
      method: "visible",
    };
  }
  return extractWithReadability(doc);
}

function extractWithReadability(doc: Document): ExtractedPage {
  const article = new Readability(doc.cloneNode(true) as Document).parse();
  const raw = article?.textContent?.trim() ? article.textContent : bodyText(doc);
  return {
    text: capAtSentence(collapseWhitespace(raw), MAX_READ_CHARS),
    title: (article?.title || doc.title || "").trim(),
    htmlLang: doc.documentElement.lang || "",
    url: doc.URL,
    method: "readability",
  };
}

function bodyText(doc: Document): string {
  const body = doc.body;
  if (!body) return "";
  return body.innerText;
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
