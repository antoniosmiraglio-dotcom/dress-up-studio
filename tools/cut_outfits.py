"""Ritaglia i vestiti dal foglio: toglie lo sfondo bianco e le linguette di carta.

Uso: python3 -I cut_outfits.py <foglio.jpg> <cartella_uscita> [--debug cartella]
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

SRC, DST = sys.argv[1], sys.argv[2]
DEBUG = sys.argv[4] if len(sys.argv) > 4 and sys.argv[3] == "--debug" else None

PANELS = {
    1: (20, 27, 272, 425), 2: (285, 27, 458, 425), 3: (469, 27, 664, 425), 4: (675, 27, 833, 425),
    5: (20, 440, 258, 836), 6: (270, 440, 514, 836), 7: (526, 440, 832, 836),
    8: (20, 852, 305, 1228), 9: (306, 852, 628, 1228), 10: (629, 852, 832, 1228),
}
INSET = 5
UPSCALE = 3


def flood(seed, allowed):
    """Espande seed dentro allowed (4-connesso) finche' non cambia piu'."""
    cur = seed & allowed
    while True:
        grown = cur.copy()
        grown[1:, :] |= cur[:-1, :]
        grown[:-1, :] |= cur[1:, :]
        grown[:, 1:] |= cur[:, :-1]
        grown[:, :-1] |= cur[:, 1:]
        grown &= allowed
        if (grown == cur).all():
            return cur
        cur = grown


def cut(panel_img):
    a = np.asarray(panel_img.convert("RGB")).astype(np.int16)
    mn, mx = a.min(axis=2), a.max(axis=2)
    h, w = mn.shape
    border = np.zeros((h, w), bool)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    # 1) sfondo: bianco collegato ai bordi
    bg = flood(border, mn >= 228)
    # 2) carta (linguette): grigio chiaro/bianco poco saturo, attaccato allo sfondo
    paper = (mx - mn <= 22) & (mn >= 168)
    near_bg = bg.copy()
    for _ in range(2):  # le linee delle linguette possono essere separate dallo sfondo da 1-2 px
        g = near_bg.copy()
        g[1:, :] |= near_bg[:-1, :]
        g[:-1, :] |= near_bg[1:, :]
        g[:, 1:] |= near_bg[:, :-1]
        g[:, :-1] |= near_bg[:, 1:]
        near_bg = g
    removed = flood(near_bg, paper | bg)
    # tra le parti "carta" tolte, solo le linguette (piccoli rettangoli) vanno via davvero;
    # camicie bianche, scarpe bianche e tulle restano
    extra = removed & ~bg
    final = bg.copy()
    light = (mx - mn <= 30) & (mn >= 175)
    for size, (ya, xa, yb, xb), pts in components(extra):
        tab_like = 200 <= size <= 520 and (xb - xa) <= 36 and (yb - ya) <= 40
        if not tab_like:
            continue
        for y, x in pts:
            final[y, x] = True
        # resti sbiaditi del bordo della linguetta
        y0, y1, x0, x1 = max(ya - 3, 0), min(yb + 4, h), max(xa - 3, 0), min(xb + 4, w)
        final[y0:y1, x0:x1] |= light[y0:y1, x0:x1]
    alpha = np.where(final, 0, 255).astype(np.uint8)
    return alpha


def components(mask):
    h, w = mask.shape
    seen = np.zeros((h, w), bool)
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]:
            continue
        seen[y0, x0] = True
        stack, pts = [(y0, x0)], []
        while stack:
            cy, cx = stack.pop()
            pts.append((cy, cx))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
        ys = [p[0] for p in pts]
        xs = [p[1] for p in pts]
        yield len(pts), (min(ys), min(xs), max(ys), max(xs)), pts


def main():
    sheet = Image.open(SRC).convert("RGB")
    for k, (x0, y0, x1, y1) in PANELS.items():
        box = (x0 + INSET, y0 + INSET, x1 - INSET, y1 - INSET)
        crop = sheet.crop(box)
        alpha = Image.fromarray(cut(crop))
        # bordi morbidi e ingrandimento
        big = crop.resize((crop.width * UPSCALE, crop.height * UPSCALE), Image.LANCZOS)
        a = alpha.resize(big.size, Image.LANCZOS).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
        big = big.convert("RGBA")
        big.putalpha(a)
        bbox = a.point(lambda v: 255 if v > 20 else 0).getbbox()
        big = big.crop(bbox)
        big.save(f"{DST}/completo-{k}.png")
        # coordinate del ritaglio nel foglio (per la taratura)
        print(k, "bbox foglio:", (box[0] + bbox[0] / UPSCALE, box[1] + bbox[1] / UPSCALE,
                                  box[0] + bbox[2] / UPSCALE, box[1] + bbox[3] / UPSCALE), big.size)
        if DEBUG:
            dbg = Image.new("RGBA", big.size, (255, 150, 200, 255))
            dbg.alpha_composite(big)
            dbg.convert("RGB").save(f"{DEBUG}/dbg-{k}.jpg", quality=85)


main()


# ------------------------------------------------------------------ taratura sui corpi delle modelle
# Coordinate "locali" = pixel del foglio dentro il ritaglio di ogni riquadro.
# s = ingrandimento verso lo stage 848x1264; ay -> sy aggancia una riga del vestito
# a una riga della modella (spalle ~300, piedi 1150); cx = centro del vestito -> x 433.
MX = 433
OUTFITS = {
    1: [dict(id="fiori-blu", cat="abito", name="Abito a fiori blu", s=2.15, ay=32, sy=300, cx=107)],
    2: [dict(id="righe-jeans", cat="abito", name="Righe e jeans", s=2.4, ay=26, sy=296, cx=62.5)],
    3: [dict(id="sera-viola", cat="abito", name="Abito da sera viola", s=2.75, ay=8, sy=372, cx=91.5)],
    4: [dict(id="parka", cat="abito", name="Parka e jeans", s=2.6, bottom=1150, cx=65, covers=["scarpe"])],
    5: [dict(id="felpa-leggings", cat="abito", name="Felpa e leggings", s=2.55, bottom=1150, cx=88, covers=["scarpe"])],
    6: [dict(id="divisa", cat="abito", name="Divisa scolastica", s=2.62, ay=16, sy=296, cx=67, rows=(0, 230)),
        dict(id="calzettoni", cat="scarpe", name="Calzettoni blu", s=2.44, bottom=1152, rows=(230, 999))],
    7: [dict(id="principessa-rosa", cat="abito", name="Abito da principessa", s=2.35, ay=24, sy=296, cx=138.5)],
    8: [dict(id="salopette", cat="abito", name="Salopette", s=2.5, ay=16, sy=300, cx=58, rows=(0, 260)),
        dict(id="sneakers-bianche", cat="scarpe", name="Sneakers bianche", s=2.25, bottom=1152, rows=(260, 999))],
    9: [dict(id="tailleur", cat="abito", name="Tailleur blu", s=2.2, ay=16, sy=300, cx=80.5)],
    10: [dict(id="pigiama", cat="abito", name="Pigiama", s=2.48, ay=16, sy=290, cx=74)],
}


def export_pieces(out_dir):
    import json
    import os
    os.makedirs(out_dir, exist_ok=True)
    items = []
    for k, pieces in OUTFITS.items():
        full = Image.open(f"{DST}/completo-{k}.png")
        for p in pieces:
            r0, r1 = p.get("rows", (0, 9999))
            part = full.crop((0, int(r0 * UPSCALE), full.width, min(full.height, int(r1 * UPSCALE))))
            a = part.getchannel("A").point(lambda v: 0 if v < 40 else v)  # via i residui sbiaditi
            part.putalpha(a)
            bb = part.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
            part = part.crop(bb)
            # bbox del pezzo in coordinate locali
            px0, py0 = bb[0] / UPSCALE, r0 + bb[1] / UPSCALE
            pw, ph = part.width / UPSCALE, part.height / UPSCALE
            s = p["s"]
            cx = p.get("cx", px0 + pw / 2)
            x = MX + (px0 - cx) * s
            if "bottom" in p:
                y = p["bottom"] - ph * s
            else:
                y = p["sy"] + (py0 - p["ay"]) * s
            path = f"{out_dir}/{p['id']}.webp"
            part.save(path, "WEBP", quality=90, method=6)
            item = {"id": f"{p['cat']}-{p['id']}", "cat": p["cat"], "name": p["name"],
                    "src": os.path.relpath(path, ROOT).replace(os.sep, "/"),
                    "box": [round(x, 1), round(y, 1), round(pw * s, 1), round(ph * s, 1)]}
            if p.get("covers"):
                item["covers"] = p["covers"]
            items.append(item)
            print(f"  {item['id']:28s} box={item['box']}  {os.path.getsize(path) // 1024} KB")
    with open(f"{out_dir}/foglio.json", "w") as f:
        json.dump(items, f, ensure_ascii=False, indent=1)


if len(sys.argv) > 5 and sys.argv[5] == "--export":
    ROOT = sys.argv[6]
    export_pieces(f"{ROOT}/assets/clothes/foglio")
