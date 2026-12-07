"""Genera il catalogo js/catalog.js di Dress Up Studio.

Contiene:
- le modelle native (assets/models, preparate da prepare_models.py);
- i vestiti nativi ritagliati dai fogli (assets/clothes/fogli, preparati da cut_sheets.py),
  ognuno con la sua dimensione e posizione di partenza ("box") tarata sulle modelle;
- gli slot: le zone di partenza per le immagini caricate dalla giocatrice.

Tutte le coordinate sono nel riquadro dello stage (848x1264).
Uso: python3 -I gen_assets.py <cartella_app>
"""
import json
import os
import sys

ROOT = sys.argv[1]

STAGE = (848, 1264)
# zone di partenza (x, y, larghezza, altezza) per le immagini caricate
SLOTS = {
    "testa":  (276, 10, 314, 190),
    "top":    (264, 280, 338, 430),
    "sotto":  (282, 536, 302, 630),
    "abito":  (254, 280, 358, 680),
    "scarpe": (330, 940, 210, 220),
    "borsa":  (520, 600, 180, 260),
}
MODELS = [(f"modella-{i}", f"Modella {i}") for i in range(1, 9)]


def main():
    catalog = {"stage": STAGE, "slots": SLOTS, "models": [], "items": []}
    for mid, name in MODELS:
        path = f"assets/models/{mid}.webp"
        assert os.path.exists(f"{ROOT}/{path}"), path
        catalog["models"].append({"id": f"m-{mid}", "name": name, "src": path})
    sheet = f"{ROOT}/assets/clothes/fogli/fogli.json"
    catalog["items"].extend(json.load(open(sheet)))
    with open(f"{ROOT}/js/catalog.js", "w") as f:
        f.write("// File generato da tools/gen_assets.py\n")
        f.write("export const CATALOG = " + json.dumps(catalog, indent=1, ensure_ascii=False) + ";\n")
    print(len(catalog["models"]), "modelle,", len(catalog["items"]), "vestiti")


main()
