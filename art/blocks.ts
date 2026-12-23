// The colours of the drawings made of letters (icons.txt), and how they are read.
export const COLORS: Record<string, number> = {
  k: 0x1d1a26, w: 0xf6f2e6, s: 0xc4c4c8, d: 0x77748a, n: 0x9a6636, N: 0x5a3a20, f: 0xe2ab80,
  g: 0xffc020, G: 0xc98210, y: 0xffe98a, o: 0xff8420, r: 0xe03a40, R: 0x8f2030, m: 0xff72b4,
  b: 0x2f6ad8, B: 0x86c8ff, c: 0x3fd8ea, v: 0x3fb558, V: 0x1f7a3c, l: 0xb4ffb0, p: 0x7d50f0, P: 0x4326a0,
};

export function parse(text: string): Map<string, string[]> {
  const icons = new Map<string, string[]>();
  let rows: string[] | null = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("# ") || !line.trim()) rows = null;
    else if (!rows) icons.set(line.trim(), (rows = []));
    else rows.push(line.replace(/ /g, "."));
  }
  return icons;
}
