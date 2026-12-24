// Beat grid measured from the intro track: a steady 115 BPM, first downbeat at 0.877 s.
export const BEAT = 60 / 115;
export const FIRST_BEAT = 0.877;

/** Time in seconds of beat `n` (fractions are allowed: 9.5 is the off-beat after beat 9). */
export const beat = (n: number) => FIRST_BEAT + n * BEAT;

// Every cue lands on the beat; entrances start early so that the *impact* is what you hear.
export const CUE = {
  shield: beat(0),
  esspl: beat(4),
  cross: beat(5),
  presents: beat(6),
  charge: beat(7),
  drop: beat(8),
  hack: beat(9),
  srusti: beat(9.5),
  tower: beat(10),
  swoosh: beat(10.5),
  it: beat(11),
  sheen: beat(12),
  theme: beat(13),
  tagline: beat(14),
  exit: beat(16),
} as const;

// Measured onset strength of beats 0-17, so quiet beats move the picture less than loud ones.
const STRENGTH = [0.75, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 0.85, 1, 0.9, 0.95, 0.85, 1, 0.9, 1, 0.7, 0.9, 1];

export const beatStrength = (n: number) => STRENGTH[n] ?? 0;

/** 0..1 pulse: jumps on the beat, then decays before the next one. */
export function pulseAt(time: number): number {
  const position = (time - FIRST_BEAT) / BEAT;
  if (position < 0) return 0;
  const n = Math.floor(position);
  return beatStrength(n) * Math.exp(-(position - n) * 4.2);
}

/** Wheel angle in radians. It ticks forward one spoke (22.5°) per beat, like clockwork. */
export function wheelAngleAt(time: number): number {
  const position = (time - FIRST_BEAT) / BEAT;
  const spoke = Math.PI / 8;
  if (position < 0) return spoke * position * 0.35;
  const n = Math.floor(position);
  const t = Math.min(1, (position - n) / 0.62);
  const s = 1.4;
  const eased = 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2; // ease-out with a small overshoot
  return spoke * (n + eased);
}
