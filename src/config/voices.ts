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
  /** A rough feel for the free Chrome dev voice. */
  browser: { pitch: number; rate: number };
}

export const VOICES: VoiceEntry[] = [
  {
    key: "bouncy-toon",
    label: "Bouncy",
    group: "fun",
    designPrompt: "An original, energetic cartoon character: fast, bouncy, cheeky and playful, bright mid-high pitch, quick comic timing. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-19ab541f",
    browser: { pitch: 1.6, rate: 1.2 },
  },
  {
    key: "grumpy-toon",
    label: "Grumpy",
    group: "fun",
    designPrompt: "An original cartoon character: a comically grumpy, sputtering, exasperated voice with big indignant reactions, mid pitch, fast bursts. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-24566b37",
    browser: { pitch: 0.9, rate: 1.15 },
  },
  {
    key: "robot",
    label: "Robot",
    group: "fun",
    designPrompt: "An original giant robot: deep, booming, metallic and mechanical, slow and commanding, with a slight synthetic resonance. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-c6ff8e27",
    browser: { pitch: 0.5, rate: 0.85 },
  },
  {
    key: "goofy-pup",
    label: "Pup",
    group: "fun",
    designPrompt: "An original cartoon dog-like character: warm, silly, a little nervous and easily startled, slightly raspy, friendly and goofy. Not an imitation of any existing character or actor.",
    inworldVoiceId: "nifty-flute-1911__design-voice-245d478d",
    browser: { pitch: 1.3, rate: 1.05 },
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
