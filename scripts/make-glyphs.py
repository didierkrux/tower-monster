# `npm run glyphs`: art/glyphs.txt -> public/fonts/signs.woff2. Needs Python with fonttools and brotli.
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

glyphs, rows = {}, None
for line in open("art/glyphs.txt", encoding="utf8").read().split("\n"):
    if not line.strip() or (line.startswith("#") and rows is None):
        rows = None
    elif rows is None:
        rows = glyphs.setdefault(line.strip(), [])
    else:
        rows.append(line)

U = 80  # units per block, 1000 per em
names = {c: f"u{ord(c):04X}" for c in glyphs}
drawn, metrics = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (500, 0)}
for c, rows in glyphs.items():
    pen, w = TTGlyphPen(None), max(map(len, rows))
    top = 370 + len(rows) * U / 2  # centred on the capitals
    # One rectangle per run of blocks, stretched down while the rows below have the same run.
    runs = [[(x, next((e for e in range(x, len(r)) if r[e] != "#"), len(r))) for x in range(len(r)) if r[x] == "#" and (x == 0 or r[x - 1] != "#")] for r in rows]
    for y, line in enumerate(runs):
        for run in line:
            if y and run in runs[y - 1]:
                continue
            end = y + 1
            while end < len(runs) and run in runs[end]:
                end += 1
            x0, x1, y0, y1 = 40 + run[0] * U, 40 + run[1] * U, int(top - end * U), int(top - y * U)
            pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()
    drawn[names[c]] = pen.glyph()
    metrics[names[c]] = (w * U + 80, 40)
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(list(drawn))
fb.setupCharacterMap({ord(c): n for c, n in names.items()})
fb.setupGlyf(drawn)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=860, descent=-140)
fb.setupNameTable({"familyName": "Tower Monster Signs", "styleName": "Regular"})
fb.setupOS2(sTypoAscender=860, sTypoDescender=-140, usWinAscent=860, usWinDescent=140)
fb.setupPost()
fb.font.flavor = "woff2"
fb.save("public/fonts/signs.woff2")
print(len(glyphs), "signs, unicode-range:", ",".join(f"U+{ord(c):04X}" for c in glyphs))
