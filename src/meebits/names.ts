export const MOTION_NAMES = [
  "idle1", "idle2", "idle3", "idle4", "idle5",
  "walk1", "walk2", "walk3", "walk4", "walk5",
  "run1", "run2", "run3",
  "chat1", "chat2", "chat3",
  "greet1", "greet2", "greet3", "greet4",
  "present1", "present2", "present3",
  // Dances: Mixamo clips (as packaged for didierkrux.com), converted to the kit's format by
  // scripts/convert-dances.mjs. One version for every skeleton ("all").
  "dance-boogie", "dance-gangnam-style", "dance-macarena", "dance-shuffling", "dance-thriller", "dance-salsa",
  "dance-silly", "dance-wave-hip-hop", "dance-two-step", "dance-pump-it-up", "dance-cancan", "dance-belly-dance",
] as const;
export type MotionName = (typeof MOTION_NAMES)[number];
