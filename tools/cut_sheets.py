"""Ritaglia i vestiti dai fogli (10 riquadri ciascuno, sempre nella stessa disposizione):
toglie lo sfondo bianco e le linguette di carta, separa scarpe e calze disegnate a parte,
e calcola per ogni capo la misura di partenza sulle modelle.

Uso: python3 -I cut_sheets.py <cartella_app> [--debug <cartella>]
I fogli sono in tools/fogli/foglio1.jpg, foglio2.jpg, ...
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = sys.argv[1]
DEBUG = sys.argv[3] if len(sys.argv) > 3 and sys.argv[2] == "--debug" else None
OUT_DIR = f"{ROOT}/assets/clothes/fogli"

PANELS = {
    1: (20, 27, 272, 425), 2: (285, 27, 458, 425), 3: (469, 27, 664, 425), 4: (675, 27, 833, 425),
    5: (20, 440, 258, 836), 6: (270, 440, 514, 836), 7: (526, 440, 832, 836),
    8: (20, 852, 305, 1228), 9: (306, 852, 628, 1228), 10: (629, 852, 832, 1228),
}
INSET = 5
UPSCALE = 3
MX = 433  # centro della modella

# Misure di partenza per riquadro (stessa posizione = stesso tipo di vestito in tutti i fogli):
# s = ingrandimento dal foglio allo stage 848x1264; top = y dove va il bordo alto del capo,
# oppure bottom = y dove va il bordo basso (capi con gli stivali attaccati).
FIT = {
    1: dict(s=2.15, top=300),
    2: dict(s=2.4, top=296),
    3: dict(s=2.75, top=372),
    4: dict(s=2.6, bottom=1150),
    5: dict(s=2.55, top=270, bottom_if_whole=1150),
    6: dict(s=2.62, top=296),
    7: dict(s=2.35, top=296),
    8: dict(s=2.5, top=300),
    9: dict(s=2.2, top=300),
    10: dict(s=2.48, top=290),
}
SHOES_BOTTOM = 1152

# Fogli dove in un riquadro c'e' un capo diverso dal solito (sostituisce FIT per quel riquadro)
SHEET_FIT = {
    (4, 3): dict(s=2.3, top=300),   # abito lungo con collo all'americana
    (4, 4): dict(s=2.1, top=300),   # tuta lunga senza stivali
    (4, 5): dict(s=2.55, top=300),  # costume e copricostume
}

# Linguette attaccate a parti bianche o chiare, che il filtro automatico non riconosce:
# rettangoli (coordinate del foglio) dove la carta bianca/grigia viene tolta a mano.
MANUAL_TABS = {
    (2, 6): [(330, 564, 354, 586)],
    (3, 4): [(684, 150, 705, 172)],
    (3, 7): [(630, 474, 657, 494), (702, 474, 725, 494)],
    (4, 2): [(326, 46, 354, 72), (402, 46, 428, 72), (313, 159, 337, 183), (412, 159, 441, 183)],
    (4, 6): [(360, 462, 390, 492), (434, 462, 464, 492), (354, 565, 377, 591), (457, 565, 481, 591)],
    (4, 10): [(677, 873, 711, 898), (753, 873, 786, 898)],
}

# Nomi dei capi: (nome completo, nome di scarpe/calze se disegnate a parte)
SHEETS = {
    1: {
        1: ("Abito a fiori blu", None), 2: ("Righe e jeans", None), 3: ("Abito da sera viola", None),
        4: ("Parka e jeans", None), 5: ("Felpa e leggings", None), 6: ("Divisa scolastica", "Calzettoni blu"),
        7: ("Abito da principessa", None), 8: ("Salopette", "Sneakers bianche"), 9: ("Tailleur blu", None),
        10: ("Pigiama", None),
    },
    2: {
        1: ("Abito giallo a pois", None), 2: ("Maglietta verde e shorts", "Sandali"),
        3: ("Abito da sera verde", None), 4: ("Trench e leggings", None),
        5: ("Felpa rosa e pantaloni tuta", "Sneakers rosa"), 6: ("Divisa bordeaux", "Calzettoni neri"),
        7: ("Abito da principessa azzurro", None), 8: ("Salopette e righe", "Scarpe da ginnastica rosa"),
        9: ("Tailleur bordeaux", None), 10: ("Pigiama a cuori", None),
    },
    3: {
        1: ("Abito corallo a fiori", None), 2: ("Maglietta e shorts neri", "Sandali neri"),
        3: ("Abito da sera blu", None), 4: ("Giacca scozzese e jeans", None),
        5: ("Maglione e jeans strappati", "Sneakers alte bianche"), 6: ("Cardigan e gonna a quadri", "Calze grigie"),
        7: ("Abito da principessa lilla", None), 8: ("Tuta beige", "Sandali con zeppa"),
        9: ("Tailleur beige", None), 10: ("Pigiama con la luna", None),
    },
    4: {
        1: ("Abito turchese a fiori", None), 2: ("Top limoni e shorts corallo", "Sandali gialli"),
        3: ("Abito lungo verde menta", None), 4: ("Tuta azzurra a fiori", None),
        5: ("Costume e copricostume", "Infradito rosa"), 6: ("Camicetta ricamata e gonna jeans", None),
        7: ("Abito giallo a balze", None), 8: ("Maglietta gialla e shorts", "Sneakers di tela bianche"),
        9: ("Tutina tropicale", None), 10: ("Completo a righe", "Scarpe di tela"),
    },
}


# ------------------------------------------------------------------ ritaglio
def grow(mask):
    g = mask.copy()
    g[1:, :] |= mask[:-1, :]
    g[:-1, :] |= mask[1:, :]
    g[:, 1:] |= mask[:, :-1]
    g[:, :-1] |= mask[:, 1:]
    return g


def flood(seed, allowed):
    cur = seed & allowed
    while True:
        nxt = grow(cur) & allowed
        if (nxt == cur).all():
            return cur
        cur = nxt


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


def cut_alpha(panel_img, manual=()):
    a = np.asarray(panel_img.convert("RGB")).astype(np.int16)
    mn, mx = a.min(axis=2), a.max(axis=2)
    h, w = mn.shape
    border = np.zeros((h, w), bool)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    bg = flood(border, mn >= 228)  # sfondo bianco collegato ai bordi
    paper = (mx - mn <= 22) & (mn >= 168)  # carta: bianco/grigio chiaro poco saturo
    removed = flood(grow(grow(bg)), paper | bg)
    final = bg.copy()
    light = (mx - mn <= 30) & (mn >= 175)
    # tra la "carta" tolta, vanno via solo le linguette (piccoli rettangoli);
    # camicie bianche, scarpe bianche e tulle restano
    for size, (ya, xa, yb, xb), pts in components(removed & ~bg):
        if not (200 <= size <= 520 and (xb - xa) <= 36 and (yb - ya) <= 40):
            continue
        for y, x in pts:
            final[y, x] = True
        y0, y1, x0, x1 = max(ya - 3, 0), min(yb + 4, h), max(xa - 3, 0), min(xb + 4, w)
        final[y0:y1, x0:x1] |= light[y0:y1, x0:x1]
    for x0, y0, x1, y1 in manual:
        y0, y1, x0, x1 = max(y0, 0), min(y1, h), max(x0, 0), min(x1, w)
        final[y0:y1, x0:x1] |= ((mx - mn <= 35) & (mn >= 110))[y0:y1, x0:x1]
    return np.where(final, 0, 255).astype(np.uint8)


def split_row(alpha_small):
    """Riga dove separare scarpe/calze disegnate staccate (None se sono attaccate)."""
    rows = (alpha_small > 128).sum(axis=1) > 0
    filled = np.nonzero(rows)[0]
    if len(filled) == 0:
        return None
    top, bottom = filled[0], filled[-1]
    y = bottom
    while y > top and rows[y]:
        y -= 1
    gap_end = y
    while y > top and not rows[y]:
        y -= 1
    gap = gap_end - y
    lower = bottom - gap_end
    if gap >= 4 and lower < 0.45 * (bottom - top):
        return (y + gap_end) // 2
    return None


def save_piece(rgba, rows, name, pid, cat, fit, kind, items):
    part = rgba.crop((0, rows[0] * UPSCALE, rgba.width, rows[1] * UPSCALE))
    a = part.getchannel("A").point(lambda v: 0 if v < 40 else v)  # via i residui sbiaditi
    part.putalpha(a)
    bb = a.point(lambda v: 255 if v > 20 else 0).getbbox()
    if not bb:
        return
    part = part.crop(bb)
    s = fit["s"]
    w, h = part.width / UPSCALE * s, part.height / UPSCALE * s
    if kind == "shoes":
        y = SHOES_BOTTOM - h
    elif kind == "whole_bottom":
        y = fit.get("bottom", fit.get("bottom_if_whole")) - h
    else:
        y = fit["top"]
    x = MX - w / 2
    path = f"{OUT_DIR}/{pid}.webp"
    part.save(path, "WEBP", quality=90, method=6)
    items.append({"id": f"{cat}-{pid}", "cat": cat, "name": name,
                  "src": os.path.relpath(path, ROOT).replace(os.sep, "/"),
                  "box": [round(x, 1), round(y, 1), round(w, 1), round(h, 1)]})
    return part


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for old in os.listdir(OUT_DIR):
        os.remove(os.path.join(OUT_DIR, old))
    items, debug_parts = [], []
    for sheet_no, names in SHEETS.items():
        sheet = Image.open(f"{ROOT}/tools/fogli/foglio{sheet_no}.jpg").convert("RGB")
        for k, (x0, y0, x1, y1) in PANELS.items():
            ox, oy = x0 + INSET, y0 + INSET
            crop = sheet.crop((ox, oy, x1 - INSET, y1 - INSET))
            manual = [(a - ox, b - oy, c - ox, d - oy) for a, b, c, d in MANUAL_TABS.get((sheet_no, k), [])]
            alpha_small = cut_alpha(crop, manual)
            big = crop.resize((crop.width * UPSCALE, crop.height * UPSCALE), Image.LANCZOS).convert("RGBA")
            a = Image.fromarray(alpha_small).resize(big.size, Image.LANCZOS)
            big.putalpha(a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2)))
            outfit_name, shoes_name = names[k]
            fit = SHEET_FIT.get((sheet_no, k), FIT[k])
            cut = split_row(alpha_small) if shoes_name else None
            base = f"f{sheet_no}-{k:02d}"
            if cut is None:
                kind = "whole_bottom" if "bottom" in fit or "bottom_if_whole" in fit else "top"
                if shoes_name:
                    print(f"  attenzione: foglio {sheet_no} riquadro {k}: scarpe attaccate, restano nel completo")
                p = save_piece(big, (0, crop.height), outfit_name, base, "abito", fit, kind, items)
                debug_parts.append(p)
            else:
                debug_parts.append(save_piece(big, (0, cut), outfit_name, base, "abito", fit, "top", items))
                debug_parts.append(save_piece(big, (cut, crop.height), shoes_name, base + "-scarpe", "scarpe", fit, "shoes", items))
            # i completi con stivali/scarpe attaccati sostituiscono le scarpe
            if cut is None and ("bottom" in fit or shoes_name):
                items[-1]["covers"] = ["scarpe"]
    with open(f"{OUT_DIR}/fogli.json", "w") as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    print(len(items), "capi ritagliati")
    if DEBUG:
        parts = [p for p in debug_parts if p is not None]
        H = 300
        thumbs = []
        for p in parts:
            bgc = Image.new("RGBA", p.size, (255, 150, 200, 255))
            bgc.alpha_composite(p)
            thumbs.append(bgc.convert("RGB").resize((max(1, int(p.width * H / p.height)), H)) if p.height > p.width * 0.6
                          else bgc.convert("RGB").resize((150, max(1, int(p.height * 150 / p.width)))))
        cols = 12
        rows = (len(thumbs) + cols - 1) // cols
        sheet_img = Image.new("RGB", (cols * 230, rows * (H + 10)), "white")
        for i, t in enumerate(thumbs):
            sheet_img.paste(t, ((i % cols) * 230, (i // cols) * (H + 10)))
        sheet_img.save(f"{DEBUG}/fogli-contact.jpg", quality=80)


main()
