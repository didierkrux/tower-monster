export const MOTION_NAMES = [
  "idle1", "idle2", "idle3", "idle4", "idle5",
  "walk1", "walk2", "walk3", "walk4", "walk5",
  "run1", "run2", "run3",
  "chat1", "chat2", "chat3",
  "greet1", "greet2", "greet3", "greet4",
  "present1", "present2", "present3",
  // Dances: Mixamo clips (as packaged for didierkrux.com), converted to the kit's format by
  // scripts/convert-dances.mjs, and our own from scripts/make-dances.mjs. One version for every skeleton ("all").
  "dance-boogie", "dance-gangnam-style", "dance-macarena", "dance-shuffling", "dance-thriller", "dance-salsa",
  "dance-silly", "dance-wave-hip-hop", "dance-two-step", "dance-pump-it-up", "dance-cancan", "dance-belly-dance",
  "dance-floss", "dance-dab", "dance-break-toprock", "dance-disco", "dance-robot", "dance-rumba", 
  "dance-break-2", "dance-chicken", "dance-moonwalk", "dance-headbang", "dance-capoeira", "dance-break-wave", 
  "dance-twist", "dance-break-flare", "dance-swim", "dance-egyptian", "dance-thriller-2", "dance-dj", 
  "dance-break-6", "dance-hula", "dance-air-guitar", "dance-bottom-g", "dance-sprinkler", "dance-break-3", 
  "dance-lasso", "dance-star-jump", "dance-piano", "dance-belly-dance-2", "dance-break-10", "dance-excited", 
  "dance-ninja", "dance-floating", "dance-combo-2", "dance-laughing", "dance-break-4", "dance-spin", 
  "dance-thriller-3", "dance-taunt", "dance-combo-3", "dance-run-ninja", "dance-kamehameha",
] as const;
export type MotionName = (typeof MOTION_NAMES)[number];
