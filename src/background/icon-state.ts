import { VOICE_PROVIDER } from "../config/constants";
import { LANGUAGES, type SupportedLanguage } from "../config/languages";
import { BADGE_COLORS, BADGE_TEXT, PROVIDER_LABELS, TOOLTIPS } from "../ui/tokens";

export type IconState =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "speaking"; language: SupportedLanguage }
  | { kind: "unknownLanguage" }
  | { kind: "error"; reason: string }
  | { kind: "off" };

interface IconLook {
  text: string;
  color?: string;
  title: string;
}

function lookFor(state: IconState): IconLook {
  switch (state.kind) {
    case "idle":
      return { text: "", title: TOOLTIPS.idle };
    case "working":
      return { text: BADGE_TEXT.working, color: BADGE_COLORS.working, title: TOOLTIPS.working };
    case "speaking": {
      const lang = LANGUAGES[state.language];
      return {
        text: lang.badge,
        color: BADGE_COLORS.speaking,
        title: TOOLTIPS.speaking(lang.nativeName, lang.englishName, PROVIDER_LABELS[VOICE_PROVIDER]),
      };
    }
    case "unknownLanguage":
      return { text: BADGE_TEXT.unknownLanguage, color: BADGE_COLORS.unknownLanguage, title: TOOLTIPS.unknownLanguage };
    case "error":
      return { text: BADGE_TEXT.error, color: BADGE_COLORS.error, title: TOOLTIPS.error(state.reason) };
    case "off":
      return { text: BADGE_TEXT.off, color: BADGE_COLORS.off, title: TOOLTIPS.off };
  }
}

/** Sets badge text, colour and tooltip. tabId null means the global (all-tabs) look. */
export async function setIconState(tabId: number | null, state: IconState): Promise<void> {
  const look = lookFor(state);
  const target = tabId === null ? {} : { tabId };
  await chrome.action.setBadgeText({ ...target, text: look.text });
  if (look.color) await chrome.action.setBadgeBackgroundColor({ ...target, color: look.color });
  await chrome.action.setTitle({ ...target, title: look.title });
}
