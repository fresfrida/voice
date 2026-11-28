// The Kids voice: one child voice plus three slightly delayed, slowly wobbling, panned copies
// (a chorus), so it sounds like a small group reading together, in sync, for one synthesis.
// Used by the offscreen player and, unchanged, by scripts/kids-check.mjs.

/** Each copy: base delay (s), wobble rate (Hz), wobble depth (s), stereo position (-1 left … 1 right). */
export const KIDS_VOICES = [
  { delay: 0.018, rate: 0.35, depth: 0.002, pan: -0.5 },
  { delay: 0.027, rate: 0.55, depth: 0.003, pan: 0.45 },
  { delay: 0.035, rate: 0.8, depth: 0.004, pan: -0.15 },
] as const;
/**
 * Mix levels for the dry voice and each copy. The copies are delayed, so they rarely add in
 * phase: at these levels the rendered check peaks well below full scale with loudness close to a
 * dry voice (scripts/kids-check.mjs reports the peak).
 */
export const KIDS_DRY_MIX = 0.55;
export const KIDS_COPY_MIX = 0.3;

/** Connects input → dry + 3 chorus copies → output. Returns a function that undoes it. */
export function connectKidsEffect(ctx: BaseAudioContext, input: AudioNode, output: AudioNode): () => void {
  const created: AudioNode[] = [];
  const oscillators: OscillatorNode[] = [];

  const dry = ctx.createGain();
  dry.gain.value = KIDS_DRY_MIX;
  input.connect(dry);
  dry.connect(output);
  created.push(dry);

  for (const copy of KIDS_VOICES) {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = copy.delay;
    const wobble = ctx.createOscillator();
    wobble.frequency.value = copy.rate;
    const depth = ctx.createGain();
    depth.gain.value = copy.depth;
    wobble.connect(depth);
    depth.connect(delay.delayTime); // a moving delay gives a small pitch drift, like another child
    const level = ctx.createGain();
    level.gain.value = KIDS_COPY_MIX;
    const pan = ctx.createStereoPanner();
    pan.pan.value = copy.pan;
    input.connect(delay);
    delay.connect(level);
    level.connect(pan);
    pan.connect(output);
    wobble.start();
    oscillators.push(wobble);
    created.push(delay, wobble, depth, level, pan);
  }

  return () => {
    for (const osc of oscillators) osc.stop();
    for (const node of created) node.disconnect();
    input.disconnect();
  };
}
