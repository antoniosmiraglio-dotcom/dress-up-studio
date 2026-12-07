"""Prepara le modelle native: toglie lo sfondo bianco e le allinea tutte
nello stesso riquadro 848x1264 (testa in alto a y=72, piedi a y=1140,
centro orizzontale x=433), cosi' i vestiti si agganciano negli stessi slot.

Uso: python3 -I prepare_models.py <cartella_png_sorgente> <cartella_uscita>
"""
import glob
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

SRC, DST = sys.argv[1], sys.argv[2]
W, H = 848, 1264
TOP, BOTTOM, CX = 72, 1140, 433
WHITE = 244  # soglia "quasi bianco"


def cutout(im):
    rgb = im.convert("RGB")
    r, g, b = rgb.split()
    darkest = ImageChops.darker(ImageChops.darker(r, g), b)
    # 255 dove il pixel e' quasi bianco, 0 altrove
    mask = darkest.point(lambda v: 255 if v >= WHITE else 0)
    framed = Image.new("L", (mask.width + 2, mask.height + 2), 255)
    framed.paste(mask, (1, 1))
    # riempie solo il bianco collegato ai bordi: il bianco dentro la figura resta
    ImageDraw.floodfill(framed, (0, 0), 128)
    framed = framed.crop((1, 1, mask.width + 1, mask.height + 1))
    alpha = framed.point(lambda v: 0 if v == 128 else 255)
    # bordo morbido
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def landmarks(rgba):
    a = rgba.getchannel("A")
    top, bottom = a.getbbox()[1], a.getbbox()[3]
    # centro orizzontale misurato sui fianchi (circa meta' altezza)
    y = int(top + (bottom - top) * 0.5)
    row = a.crop((0, y, rgba.width, y + 1)).getbbox()
    return top, bottom, (row[0] + row[2]) / 2


def main():
    os.makedirs(DST, exist_ok=True)
    for i, f in enumerate(sorted(glob.glob(os.path.join(SRC, "*.png"))), 1):
        rgba = cutout(Image.open(f))
        top, bottom, cx = landmarks(rgba)
        s = (BOTTOM - TOP) / (bottom - top)
        scaled = rgba.resize((round(rgba.width * s), round(rgba.height * s)), Image.LANCZOS)
        canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        canvas.alpha_composite(scaled, (round(CX - cx * s), round(TOP - top * s)))
        out = os.path.join(DST, f"modella-{i}.webp")
        canvas.save(out, "WEBP", quality=88, method=6)
        print(os.path.basename(f), "->", os.path.basename(out),
              f"scala {s:.3f}", f"{os.path.getsize(out) // 1024} KB")


main()
