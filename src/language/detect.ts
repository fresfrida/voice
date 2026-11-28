// Works out a page's language from its text and lang attribute. Pure, no I/O.
import { FAMILY_TIE_LANGUAGE, LANGUAGES, type LanguageFamily, type LanguageInfo, type SupportedLanguage } from "../config/languages";
import type { DetectedLanguage } from "../shared/types";

const HAN = /\p{Script=Han}/gu;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const TAMIL = /\p{Script=Tamil}/gu;
const LATIN = /\p{Script=Latin}/gu;
const WORDS = /\p{L}+/gu;

/** Rule 1: map the lang attribute (zh-CN, in, en-GB, ms-SG, …) to a supported language, if any. */
export function normaliseHtmlLang(htmlLang: string): SupportedLanguage | null {
  const primary = htmlLang.trim().toLowerCase().split(/[-_]/)[0];
  if (!primary) return null;
  for (const lang of Object.values(LANGUAGES)) {
    if (lang.htmlLangTags.includes(primary)) return lang.code;
  }
  return null;
}

/** Rules 2 and 3: the text decides; the attribute only breaks a tie (and picks inside a family). */
export function detectLanguage(text: string, htmlLang: string): DetectedLanguage {
  const fromAttribute = normaliseHtmlLang(htmlLang);
  const han = count(text, HAN);
  const kana = count(text, KANA);
  const tamil = count(text, TAMIL);
  const latin = count(text, LATIN);

  if (kana > 0) return { code: "unsupported", sure: true };
  if (tamil > han && tamil > latin) return { code: "ta", sure: true };
  if (han === 0 && latin === 0) {
    return fromAttribute ? { code: fromAttribute, sure: false } : { code: "unsupported", sure: false };
  }
  if (han >= latin) return { code: "zh", sure: han >= 2 * latin };
  return guessLatinLanguage(text, fromAttribute);
}

/** A language, or a family whose members share their common words. */
interface Candidate {
  key: string;
  words: string[];
  family?: LanguageFamily;
  code?: SupportedLanguage;
}

function guessLatinLanguage(text: string, fromAttribute: SupportedLanguage | null): DetectedLanguage {
  const words = text.toLowerCase().match(WORDS) ?? [];
  const scores = latinCandidates()
    .map((candidate) => ({ candidate, hits: words.filter((w) => candidate.words.includes(w)).length }))
    .sort((a, b) => b.hits - a.hits);
  const [best, runnerUp] = scores;
  if (best.hits > runnerUp.hits) {
    const sure = best.hits >= 3 && best.hits >= 2 * runnerUp.hits;
    if (best.candidate.family) return pickInFamily(best.candidate.family, words, fromAttribute, sure);
    return { code: best.candidate.code!, sure };
  }
  // Tie (including no hits): use the attribute if it names a Latin-script language, else English.
  const tieBreak = fromAttribute && LANGUAGES[fromAttribute].commonWords.length > 0 ? fromAttribute : "en";
  return { code: tieBreak, sure: false };
}

/** Inside a family: the lang attribute wins; else distinguishing words; a tie gives the family default. */
function pickInFamily(
  family: LanguageFamily,
  words: string[],
  fromAttribute: SupportedLanguage | null,
  familySure: boolean,
): DetectedLanguage {
  const members = Object.values(LANGUAGES).filter((lang) => lang.family === family);
  if (fromAttribute && members.some((lang) => lang.code === fromAttribute)) {
    return { code: fromAttribute, sure: true };
  }
  const scores = members
    .map((lang) => ({ code: lang.code, hits: words.filter((w) => lang.distinguishingWords?.includes(w)).length }))
    .sort((a, b) => b.hits - a.hits);
  const [best, runnerUp] = scores;
  if (best.hits > runnerUp.hits) {
    return { code: best.code, sure: familySure && best.hits >= 2 && best.hits >= 2 * runnerUp.hits };
  }
  return { code: FAMILY_TIE_LANGUAGE[family], sure: false };
}

/** Latin-script languages with common words; members of a family are scored as one candidate. */
function latinCandidates(): Candidate[] {
  const candidates = new Map<string, Candidate>();
  for (const lang of Object.values(LANGUAGES) as LanguageInfo[]) {
    if (lang.commonWords.length === 0) continue;
    const key = lang.family ?? lang.code;
    if (!candidates.has(key)) {
      candidates.set(key, { key, words: lang.commonWords, family: lang.family, code: lang.family ? undefined : lang.code });
    }
  }
  return Array.from(candidates.values());
}

function count(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}
