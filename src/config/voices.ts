/** The one voice list. Nothing else may list voices. Labels and prompts are TENTATIVE. */
export type VoiceGroup = "fun" | "natural";

export interface VoiceEntry {
  key: string;
  label: string;
  group: VoiceGroup;
  /** English description used once by scripts/create-voices.mjs to design the Inworld voice. */
  designPrompt: string;
  /** Filled in by scripts/create-voices.mjs after the voice is published in Inworld. */
  inworldVoiceId: string;
  /**
   * Redesigned voices: all published samples (1, 2, 3). To pick another sample, copy its id
   * into inworldVoiceId.
   */
  inworldCandidates?: string[];
  /** A playback effect applied in the offscreen document (Inworld voice only). */
  effect?: "robot";
  /** A rough feel for the free Chrome dev voice. */
  browser: { pitch: number; rate: number };
}

export const VOICES: VoiceEntry[] = [
  {
    key: "bouncy-toon",
    label: "Bouncy",
    group: "fun",
    designPrompt: "An original, over-the-top cartoon character voice: very high-pitched, squeaky and springy, exaggerated and zany, rapid comic delivery with big pitch jumps, like a classic animated short. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-90e97dfe",
    inworldCandidates: ["nifty-flute-1911__design-voice-90e97dfe","nifty-flute-1911__design-voice-a2d3a21c","nifty-flute-1911__design-voice-c4062487"],
    browser: { pitch: 1.8, rate: 1.25 },
  },
  {
    key: "scary",
    label: "Scary",
    group: "fun",
    designPrompt: "An original horror-film narrator: a deep, slow, low, raspy, menacing whisper-growl, ominous pauses, chilling and unsettling. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-38afb78d",
    inworldCandidates: ["nifty-flute-1911__design-voice-38afb78d","nifty-flute-1911__design-voice-a139d362","nifty-flute-1911__design-voice-46b294ef"],
    browser: { pitch: 0.4, rate: 0.8 },
  },
  {
    key: "robot",
    label: "Robot",
    group: "fun",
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
    designPrompt: "An original hip-hop MC: confident, rhythmic, punchy delivery with swagger and bounce, crisp consonants, energetic flow. Not an imitation of any real artist.",
    inworldVoiceId: "nifty-flute-1911__design-voice-01e35ec0",
    inworldCandidates: ["nifty-flute-1911__design-voice-01e35ec0","nifty-flute-1911__design-voice-c9090952","nifty-flute-1911__design-voice-6c923675"],
    browser: { pitch: 1.1, rate: 1.2 },
  },
  {
    key: "podcaster-f",
    label: "Podcaster F",
    group: "natural",
    designPrompt: "A warm, engaging female podcast host in her thirties: conversational and natural, friendly, clear diction, relaxed and easy to listen to.",
    inworldVoiceId: "nifty-flute-1911__design-voice-7e2c4bcb",
    browser: { pitch: 1, rate: 1 },
  },
  {
    key: "gentle-f",
    label: "Gentle F",
    group: "natural",
    designPrompt: "A gentle, warm, older female voice like a caring mother or grandmother: soft, slow, soothing and kind.",
    inworldVoiceId: "nifty-flute-1911__design-voice-d0e49001",
    browser: { pitch: 1.05, rate: 0.85 },
  },
  {
    key: "podcaster-m",
    label: "Podcaster M",
    group: "natural",
    designPrompt: "A warm, engaging male podcast host in his thirties: conversational and natural, friendly, clear diction, relaxed and easy to listen to.",
    inworldVoiceId: "nifty-flute-1911__design-voice-f962d9a9",
    browser: { pitch: 0.85, rate: 1 },
  },
  {
    key: "gentle-m",
    label: "Gentle M",
    group: "natural",
    designPrompt: "A gentle, warm, older male voice like a caring father or grandfather: deep, calm, slow and reassuring.",
    inworldVoiceId: "nifty-flute-1911__design-voice-a9ea9740",
    browser: { pitch: 0.8, rate: 0.85 },
  },
];

export const DEFAULT_VOICE_KEY = "podcaster-f";

/** The voice for a stored key; an unknown or missing key falls back to the default. */
export function voiceByKey(key: string | undefined): VoiceEntry {
  return VOICES.find((voice) => voice.key === key) ?? VOICES.find((voice) => voice.key === DEFAULT_VOICE_KEY)!;
}
