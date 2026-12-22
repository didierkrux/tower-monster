// Which kind each Meebit is: 1,119 of the 20,000 aren't human. From the traits on meebits.app
// (list compiled by github.com/shoheitanahara/find-the-meebits); the totals match the official ones.

export type MeebitType = "human" | "pig" | "elephant" | "robot" | "skeleton" | "visitor" | "dissected";

export type Tier = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic" | "divine";
/** The rarity rank of each type, with its colour. */
export const TIERS: Record<MeebitType, { tier: Tier; color: string }> = {
  human: { tier: "common", color: "#b8bcc8" },
  pig: { tier: "uncommon", color: "#5ad66a" },
  elephant: { tier: "rare", color: "#4aa8ff" },
  robot: { tier: "epic", color: "#b67aff" },
  skeleton: { tier: "legendary", color: "#ffb020" },
  visitor: { tier: "mythic", color: "#ff5a7a" },
  dissected: { tier: "divine", color: "#5ff0ff" },
};

/** Token numbers in order, each written as the gap from the one before, in base 36. */
const PACKED: Record<Exclude<MeebitType, "human">, string> = {
  pig: "19 c 2 b 12 8 37 15 a 15 10 5 f j 1g e 2 1h n n 19 i s g 1u b 2 25 w 1r 1d 7 2 s 3 16 1 5 3v 1q 3 c q l q z 10 b k 1q 12 1 l 2 c 13 b d 14 9 1 7 3 23 2 l d j x 1e 1t m 1 2p h b k j 4 3 9 13 9 p h f 1v 1v 16 l 17 9 u i 17 j h 11 y t d 21 m 6 k h k a 3 1l 10 16 1w v 9 1x b e n 2 6 p e u 1f 17 19 r 2n 18 n 48 7 5 4 q 23 z 8 12 e b 9 b b 1q f 8 1 p o 19 i h q v 1f 22 2 m l 13 f 7 e 14 1b 2 6 45 2d a 2q b y 5 6 3 24 h 24 b 2 7 g 19 11 15 4v 4 2 1 7 2 3e f 9 q t o b 1s 5 b 4 1k 15 i j g m 13 1u 11 l a k 2e q 5 a 1 j 6 2 1c l 1 f d 2 8 5 t 1z 3 v 5 p 1a g 3 c 2w 6 2 11 9 1 8 2 1b 1w w 1m 1e c 21 h c u 2o 8 l 3 4 3 j 3 7 l i 5 z g e r 6 e 3 19 f 15 i 15 10 i 1 q b d 1t c n 1i s 1r l 24 p 1 a e t 8 f a 9 y 6 9 e 9 t 3 1g 5 1p 1u q 8 l 7 2t 7 b 3 t 1z 34 b p 12 p 3 g 1p 6 y u 23 3 9 9 5 2 d i 1x z a e a q 21 3 5 s 3 p 4 1 1f 10 5 b u 9 j 8 y 2 o 1 i j 15 3 2n 2c q p d 6 2 2 c 7 3 9 4 e m 11 q d e 1m g 6 d 2 1m d 1 1 1j k 25 x v g y t t l 12 d 1e 2n 15 h 18 3 2a 18 d b r 16 7 l p 1b a 19 1c 2 2 k y i 32 3 s 16 8 5 8 a h 4o e 2l e c h 9 5 b 1u n 18 1i 10 18 1a 1b f 9 2 33 e f n 2r j r 4 11 b a i 17 y 1s 1 o 1l 22 g g 1f j l g g o 1f a n a b u 2u n s n n 2 q 18 6 4 1b v 12 4 p 7 s 1 12 1 a o 31 10 5 1f 29 2 4 b d 1f a m 1d z 7 t h 5 8 b r 9 7 6 4 11 1z 7 1m 1n z a 3 d 22 1l 13 e 1d 6 1y o r e l 12 26 20 9 2m 9 1t 1g 2 1 14 n f 26 x h 6 2 q 3 k 3 g 5 s 16 2k 7 v 1c 2o 9 c 6 1h i j 6 2o d 1z 4 h t 4 f 2p 8 6 l 1x 1 h s c h 8 1q 9 9 1d 9 4 1h 2 1a 1s 3 3j 2 y b g 1o f 2j 6 1d 18 y y 11 7 o 25 c e i f 6 2x s 1i 10 4 1 17 1 4 17 f w i 2 18 x 6 23 1i m z 1l 8 y 4 3 37 4x 1o 1c n 1g h 11 w e 2 9 c a h 2f b 3 d l 5 n b h",
  elephant: "7 21 p 21 1 i t 1q 27 16 4a 10 6i 3a 1o 3i 6a 31 10 20 1h 42 o 13 1f 15 2x 2w 6 n 4c 1f n 1q aq 43 2y 1n 19 1e 1z 1k f 1y 24 38 1 1a 3c 1t 3j 47 g 2z s p 7d 1l 11 c 8 3m 1u 6 20 1z 3z 3r x 1 w 1x 5w 3l cs 5 f z 78 v 2n 1h 16 9 35 3 4x 4 1k 3 2u 23 36 e 5e 94 b 28 16 c 3a 4 18 f g 1o 3q 2p 3s 5 v 2p 2u i 3k w e 1h 9 v 69 6p m 2n 1i 11 1m 8 t 18 1x 25 16 18 7 l 3k 2b 2h 19 11 o 52 2b 3m 24 n 1f 3 p 4m p y 9 a 3u 16 i 1b au 13 5a i 2w 3 8 24 3s 7 3s e 20 1m 28 2o 4h z 1e 7 66 4a 1e af 5 24 1g i 3p 33 20 3v 8 2o 3z 1e 38 4 3r al 10 1 c 3j 25 d 3s 15 1v 3f 3p m 1g 2g a k c 17 n 57 32 19 1 h r 97 n q u 2c 1c 2u 29 1l 2g 28 t 3f s 28 7u 3f j 3n 1 k c 1r 1l 1b 6q t 4 10 2 9w 22",
  robot: "ed 1b oh ad q 3k hc 18 46 h5 3 1c 6b 56 68 49 5x 31 cy ds s 7 fu 3r 3 a5 n2 n2 8s b8 3d 10 4q 2x 1j 3j 2a 8b kr 4a k6 cv 7j 2r 1s ce 3c ck 37 5a 8a 6l 5 au 14 1w 7g 2o 73 2x p1 1t 49 ot z fq 1o 4p h8 bj 6z 2u",
  skeleton: "4b 2t c2 y 9m 52 i5 1ay 9j 49 h9 qj 8w 9q 2n 3n 5b 2s dp hr fx 7u 9v e0 6j 86 4h 28 ol 8y ws 3j mf e0 86 8z 4 5g 1n 7r 40 38 1y 1i 6r p bi 1i 1r 4q 1k e2 cp 3s 8p 177 1h",
  visitor: "lk xq qm qz l8 30r 3f 18l 1iy b2 un 1ak we 1hj 86 h0 6x 1a",
  dissected: "5an 15u 1ug 46v 2hp",
};

const TYPES = new Map<number, MeebitType>();
/** How many Meebits of each type exist. */
export const TYPE_COUNT: Record<MeebitType, number> = { human: 20000, pig: 0, elephant: 0, robot: 0, skeleton: 0, visitor: 0, dissected: 0 };
for (const [type, gaps] of Object.entries(PACKED) as [MeebitType, string][]) {
  let token = 0;
  for (const g of gaps.split(" ")) {
    TYPES.set((token += parseInt(g, 36)), type);
    TYPE_COUNT[type]++;
    TYPE_COUNT.human--;
  }
}

export function meebitType(token: number): MeebitType {
  return TYPES.get(token) ?? "human";
}
