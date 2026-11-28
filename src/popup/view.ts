// Renders the popup from PlayerState. No Chrome calls and no decisions about playback:
// every button only reports what the user pressed.
import { VOICE_PROVIDER } from "../config/constants";
import { LANGUAGES, type SupportedLanguage } from "../config/languages";
import type { PlayerState } from "../shared/types";
import { ERROR_REASONS, PLAYER_TEXT, PROVIDER_LABELS } from "../ui/tokens";
import { createIconButton } from "./components/icon-button";
import { ICONS } from "./components/icons";
import { createLanguageSelect, type SelectOption } from "./components/language-select";
import { createStatusLine } from "./components/status-line";
import { createSwitch } from "./components/switch";

export interface ViewHandlers {
  play(): void;
  pause(): void;
  stop(): void;
  setLanguage(value: SupportedLanguage | "auto"): void;
  setMaster(enabled: boolean): void;
}

export interface View {
  render(state: PlayerState): void;
}

const AUTO = "auto";

export function createView(root: HTMLElement, handlers: ViewHandlers): View {
  let current: PlayerState | null = null;

  const header = el("header", "player__header");
  const brand = el("div", "brand");
  const mark = el("span", "brand__mark");
  mark.innerHTML = ICONS.mark;
  const name = el("span", "brand__name");
  name.textContent = PLAYER_TEXT.appName;
  brand.append(mark, name);
  const master = createSwitch(PLAYER_TEXT.switchLabel, (checked) => handlers.setMaster(checked));
  header.append(brand, master.el);

  const page = el("section", "page");
  const title = el("h1", "page__title");
  const host = el("p", "page__host");
  page.append(title, host);

  const status = createStatusLine(PLAYER_TEXT.progressLabel);

  const controls = el("div", "controls");
  const stop = createIconButton("secondary", () => handlers.stop());
  const primary = createIconButton("primary", () => {
    if (current?.status === "playing") handlers.pause();
    else handlers.play();
  });
  controls.append(stop.el, primary.el);

  const language = createLanguageSelect(PLAYER_TEXT.languageLabel, (value) =>
    handlers.setLanguage(value as SupportedLanguage | "auto"),
  );

  const provider = el("p", "provider");
  provider.textContent = PLAYER_TEXT.providerPrefix + PROVIDER_LABELS[VOICE_PROVIDER];

  root.replaceChildren(header, page, status.el, controls, language.el, provider);

  return {
    render(state) {
      current = state;
      const off = state.status === "off";
      const working = state.status === "working";
      const playing = state.status === "playing";

      master.set(!off, off ? PLAYER_TEXT.switchOff : PLAYER_TEXT.switchOn);

      title.textContent = state.title || PLAYER_TEXT.untitledPage;
      title.lang = state.language ?? "";
      host.textContent = state.hostname;
      host.hidden = !state.hostname;

      status.set(progressOf(state), statusText(state), toneOf(state));

      primary.set(playing ? "pause" : "play", playing ? PLAYER_TEXT.pause : PLAYER_TEXT.play, off || working);
      const stoppable = working || playing || state.status === "paused";
      stop.set("stop", PLAYER_TEXT.stop, off || !stoppable);

      language.set(languageOptions(state), state.languageChosenBy === "site" && state.language ? state.language : AUTO, off);
      root.dataset.status = state.status;
      root.hidden = false;
    },
  };
}

function statusText(state: PlayerState): string {
  if (state.status === "error") {
    const kind = state.error?.kind ?? "speechFailed";
    const detail = kind === "speechFailed" && state.error?.detail ? ` (${state.error.detail})` : "";
    return ERROR_REASONS[kind] + detail;
  }
  return PLAYER_TEXT.status[state.status];
}

function toneOf(state: PlayerState): "normal" | "working" | "danger" {
  if (state.status === "error") return "danger";
  if (state.status === "working") return "working";
  return "normal";
}

function progressOf(state: PlayerState): number | null {
  switch (state.status) {
    case "working":
      return null;
    case "playing":
    case "paused":
      return state.progress;
    case "ended":
      return 1;
    default:
      return 0;
  }
}

function languageOptions(state: PlayerState): SelectOption[] {
  const detected = state.languageChosenBy === "detected" && state.language;
  const autoLabel = detected
    ? `${LANGUAGES[state.language!].label} ${PLAYER_TEXT.detectedSuffix}`
    : PLAYER_TEXT.autoLanguage;
  return [
    { value: AUTO, label: autoLabel },
    ...Object.values(LANGUAGES).map((lang) => ({ value: lang.code, label: lang.label })),
  ];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}
