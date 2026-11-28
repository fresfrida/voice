// Badge colours and every user-facing string (docs/DESIGN.md). Copy is TENTATIVE.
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
  idle: "Voice: click to read this page aloud",
  working: "Voice: getting the page ready…",
  speaking: (nativeName: string, englishName: string, providerLabel: string) =>
    `Voice: reading in ${nativeName} · ${englishName}, read aloud by ${providerLabel}. Click to stop.`,
  unknownLanguage: "Voice: can't tell this page's language. Right-click the icon > Read as.",
  error: (reason: string) => `Voice: ${reason}. Click to try again.`,
  off: "Voice is off: no audio, no API calls. Right-click > Voice on.",
} as const;

/** Short reasons shown in the error tooltip ("Voice: <reason>. Click to try again."). */
export const ERROR_REASONS = {
  noText: "No readable text on this page",
  cannotRead: "Can't read this kind of page",
  speechFailed: "The voice could not speak",
} as const;

export const PROVIDER_LABELS = {
  browser: "Chrome voice (dev)",
  elevenlabs: "ElevenLabs",
} as const;

export const MENU_TITLES = {
  masterSwitch: "Voice on",
} as const;
