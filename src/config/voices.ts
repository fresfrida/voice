/** The one voice list. Nothing else may list voices. Labels and prompts are TENTATIVE. */
export type VoiceGroup = "free" | "fun" | "natural";
/** Who speaks a voice: "browser" is the computer's own voice via chrome.tts (free); "inworld" is paid. */
export type VoiceProviderName = "browser" | "inworld";

export interface VoiceEntry {
  key: string;
  label: string;
  group: VoiceGroup;
  provider: VoiceProviderName;
  /** English description used once by scripts/create-voices.mjs to design the Inworld voice. Absent for system voices. */
  designPrompt?: string;
  /** Inworld voices only: filled in by scripts/create-voices.mjs after the voice is published in Inworld. */
  inworldVoiceId?: string;
  /**
   * Redesigned voices: all published samples (1, 2, 3). To pick another sample, copy its id
   * into inworldVoiceId.
   */
  inworldCandidates?: string[];
  /** A playback effect applied in the offscreen document (Inworld voice only). */
  effect?: "robot";
  /** Pitch and rate for chrome.tts: the Standard voice's settings, and a rough feel for the others. */
  browser: { pitch: number; rate: number };
}

export const VOICES: VoiceEntry[] = [
  {
    key: "standard",
    label: "Standard",
    group: "free",
    provider: "browser",
    browser: { pitch: 1, rate: 1 },
  },
  {
    key: "scary",
    label: "Scary",
    group: "fun",
    provider: "inworld",
    designPrompt: "An original horror-film narrator: a deep, slow, low, raspy, menacing whisper-growl, ominous pauses, chilling and unsettling. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-a139d362", // Owner's pick: sample 2
    inworldCandidates: ["nifty-flute-1911__design-voice-38afb78d","nifty-flute-1911__design-voice-a139d362","nifty-flute-1911__design-voice-46b294ef"],
    browser: { pitch: 0.4, rate: 0.8 },
  },
  {
    key: "robot",
    label: "Robot",
    group: "fun",
    provider: "inworld",
    designPrompt: "An original robot: flat, monotone, perfectly even mechanical pacing, clipped syllables, cold and emotionless, synthetic and metallic. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-f8fb4186",
    inworldCandidates: ["nifty-flute-1911__design-voice-f8fb4186","nifty-flute-1911__design-voice-ccddeddd","nifty-flute-1911__design-voice-64ba73af"],
    effect: "robot",
    browser: { pitch: 0.5, rate: 0.85 },
  },
  {
    key: "rapper",
    label: "Rapper",
    group: "fun",
    provider: "inworld",
    designPrompt: "An original hip-hop MC: laid-back swagger and attitude, a rhythmic flow that rides a beat, punchy bars, street-smart cadence, a deep confident tone with a slight rasp, playful ad-lib energy. Not an imitation of any real artist.",
    inworldVoiceId: "nifty-flute-1911__design-voice-515d4dd0", // Owner's pick: sample 3
    inworldCandidates: ["nifty-flute-1911__design-voice-a8793816","nifty-flute-1911__design-voice-11e66806","nifty-flute-1911__design-voice-515d4dd0"],
    browser: { pitch: 1.1, rate: 1.2 },
  },
  {
    key: "podcaster-f",
    label: "Podcaster F",
    group: "natural",
    provider: "inworld",
    designPrompt: "An original, high-energy female radio DJ in her late twenties: bright, upbeat, punchy and charismatic, a big smile in her voice, quick lively pace, crisp diction, like hosting a morning drive-time show. Not an imitation of any real person.",
    inworldVoiceId: "nifty-flute-1911__design-voice-d4f54c82", // Owner's pick: sample 2
    inworldCandidates: ["nifty-flute-1911__design-voice-cbdc0433","nifty-flute-1911__design-voice-d4f54c82","nifty-flute-1911__design-voice-a14849ad"],
    browser: { pitch: 1, rate: 1 },
  },
  {
    key: "sweet-f",
    label: "Female",
    group: "natural",
    provider: "inworld",
    designPrompt: "An original, warm, affectionate young woman in her twenties talking softly to someone she cares about: sweet and tender, a smile in her voice, gentle and caring, relaxed pace. Not an imitation of any existing character or person.",
    inworldVoiceId: "nifty-flute-1911__design-voice-08f42d34",
    inworldCandidates: ["nifty-flute-1911__design-voice-08f42d34","nifty-flute-1911__design-voice-023daff7","nifty-flute-1911__design-voice-77e2f2ec"],
    browser: { pitch: 1.15, rate: 0.95 },
  },
  {
    key: "podcaster-m",
    label: "Podcaster M",
    group: "natural",
    provider: "inworld",
    designPrompt: "An original, high-energy male radio DJ in his early thirties: bright, upbeat, punchy and charismatic, a big smile in his voice, quick lively pace, crisp diction, like hosting a morning drive-time show. Not an imitation of any real person.",
    inworldVoiceId: "nifty-flute-1911__design-voice-0deb5700", // Owner's pick: sample 3
    inworldCandidates: ["nifty-flute-1911__design-voice-171cc014","nifty-flute-1911__design-voice-c6b604a5","nifty-flute-1911__design-voice-0deb5700"],
    browser: { pitch: 0.85, rate: 1 },
  },
  {
    key: "sweet-m",
    label: "Male",
    group: "natural",
    provider: "inworld",
    designPrompt: "An original, warm, affectionate young man in his twenties talking softly to someone he cares about: sweet and tender, a smile in his voice, gentle and reassuring, relaxed pace. Not an imitation of any existing character or person.",
    inworldVoiceId: "nifty-flute-1911__design-voice-e0c95bb2",
    inworldCandidates: ["nifty-flute-1911__design-voice-e0c95bb2","nifty-flute-1911__design-voice-3a900667","nifty-flute-1911__design-voice-f6ff23bf"],
    browser: { pitch: 0.9, rate: 0.95 },
  },
];

/** Installs with no saved voice get the free voice; a saved choice is kept. */
export const DEFAULT_VOICE_KEY = "standard";

/** Keys of voices that were replaced, mapped to their replacement. */
// Kids (formerly bouncy-toon) was removed: those stored choices fall back to the default voice.
const RENAMED_VOICES: Record<string, string> = { "gentle-f": "sweet-f", "gentle-m": "sweet-m" };

/** The voice for a stored key; a replaced key maps to its successor, anything unknown to the default. */
export function voiceByKey(key: string | undefined): VoiceEntry {
  const current = key ? (RENAMED_VOICES[key] ?? key) : key;
  return VOICES.find((voice) => voice.key === current) ?? VOICES.find((voice) => voice.key === DEFAULT_VOICE_KEY)!;
}
