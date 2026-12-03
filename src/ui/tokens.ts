// Badge colours and every user-facing string (docs/DESIGN.md). Copy is TENTATIVE.
// CSS values (colours, type, spacing, radius) live in tokens.css.
export const BADGE_COLORS = {
  working: "#B45309",
  speaking: "#0F766E",
  unknownLanguage: "#B45309",
  error: "#B42318",
  off: "#6B665E",
} as const;

export const BADGE_TEXT = {
  working: "…",
  unknownLanguage: "?",
  error: "!",
  off: "OFF",
} as const;

export const TOOLTIPS = {
  idle: "Voice: open the player to read this page aloud",
  working: "Voice: getting the page ready…",
  speaking: (nativeName: string, englishName: string, providerLabel: string) =>
    `Voice: reading in ${nativeName} · ${englishName}, read aloud by ${providerLabel}.`,
  unknownLanguage: "Voice: can't tell this page's language. Pick one in the player.",
  noFreeVoice: "Voice: no free voice for this language on this computer.",
  error: (reason: string) => `Voice: ${reason}. Open the player to try again.`,
  off: "Voice is off: no audio, no API calls. Switch it on in the player.",
} as const;

/** Short reasons for each error kind, shown in the player and the error tooltip. */
export const ERROR_REASONS = {
  noText: "No readable text on this page",
  cannotRead: "Can't read this kind of page",
  unknownLanguage: "Can't tell this page's language. Pick one below",
  noFreeVoice: "Your computer has no free voice for this language. Try a fun voice below",
  speechFailed: "The voice could not speak",
} as const;

export const PROVIDER_LABELS = {
  browser: "your computer's voice",
  inworld: "Inworld",
} as const;

/** Popup player copy. */
export const PLAYER_TEXT = {
  appName: "Voice",
  status: {
    idle: "Ready",
    working: "Getting the page ready…",
    playing: "Speaking",
    paused: "Paused",
    ended: "Finished. Play again",
    off: "Voice is off: no audio, no API calls",
  },
  /** While the old voice keeps reading and the new one is being prepared. TENTATIVE. */
  switchingTo: (voice: string) => `Switching to ${voice}…`,
  /** The new voice was not ready in time; the old voice keeps reading. TENTATIVE. */
  switchFailed: "Couldn't switch voice. Try again.",
  untitledPage: "This page",
  play: "Play",
  pause: "Pause",
  stop: "Stop",
  languageLabel: "Language",
  autoLanguage: "Auto (detect)",
  detectedSuffix: "(detected)",
  switchLabel: "Voice on",
  switchOn: "On",
  switchOff: "Off",
  providerPrefix: "read aloud by ",
  providerVoiceSeparator: " · ",
  voiceLabel: "Voice",
  speedLabel: "Speed",
  /** Speed labels: "0.5×", "0.75×", "1×", "1.5×", "2×". */
  speedSuffix: "×",
  voiceGroups: { free: "Free", fun: "Fun", natural: "Natural" },
  progressLabel: "Reading progress",
} as const;
