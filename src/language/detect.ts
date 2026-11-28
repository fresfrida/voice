// Works out a page's language from its text and lang attribute. Pure, no I/O.
import { LANGUAGES, type SupportedLanguage } from "../config/languages";
import type { DetectedLanguage } from "../shared/types";

const HAN = /\p{Script=Han}/gu;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const LATIN = /\p{Script=Latin}/gu;
const WORDS = /\p{L}+/gu;

/** Rule 1: map the lang attribute (zh-CN, in, en-GB, …) to a supported language, if any. */
export function normaliseHtmlLang(htmlLang: string): SupportedLanguage | null {
  const primary = htmlLang.trim().toLowerCase().split(/[-_]/)[0];
  if (!primary) return null;
  for (const lang of Object.values(LANGUAGES)) {
    if (lang.htmlLangTags.includes(primary)) return lang.code;
  }
  return null;
}

/** Rules 2 and 3: the text decides; the attribute only breaks a tie. */
export function detectLanguage(text: string, htmlLang: string): DetectedLanguage {
  const fromAttribute = normaliseHtmlLang(htmlLang);
  const han = count(text, HAN);
  const kana = count(text, KANA);
  const latin = count(text, LATIN);

  if (kana > 0) return { code: "unsupported", sure: true };
  if (han === 0 && latin === 0) {
    return fromAttribute ? { code: fromAttribute, sure: false } : { code: "unsupported", sure: false };
  }
  if (han >= latin) return { code: "zh", sure: han >= 2 * latin };
  return guessLatinLanguage(text, fromAttribute);
}

function guessLatinLanguage(text: string, fromAttribute: SupportedLanguage | null): DetectedLanguage {
  const words = (text.toLowerCase().match(WORDS) ?? []);
  const scores = Object.values(LANGUAGES)
    .filter((lang) => lang.commonWords.length > 0)
    .map((lang) => ({ code: lang.code, hits: words.filter((w) => lang.commonWords.includes(w)).length }))
    .sort((a, b) => b.hits - a.hits);
  const [best, runnerUp] = scores;
  if (best.hits > runnerUp.hits) {
    return { code: best.code, sure: best.hits >= 3 && best.hits >= 2 * runnerUp.hits };
  }
  // Tie (including no hits): use the attribute if it names a Latin-script language, else English.
  const tieBreak = fromAttribute && fromAttribute !== "zh" ? fromAttribute : "en";
  return { code: tieBreak, sure: false };
}

function count(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}
