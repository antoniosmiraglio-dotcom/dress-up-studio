"""Genera i vestiti nativi (SVG) e il catalogo per Dress Up Studio.

Tutto e' disegnato nel sistema di coordinate dello stage (848x1264),
lo stesso delle modelle preparate da prepare_models.py.
Ogni vestito usa come viewBox il rettangolo del proprio slot, cosi'
appoggiandolo nello slot combacia esattamente con la modella.
"""
import json
import os
import sys

ROOT = sys.argv[1]

STAGE = (848, 1264)
SLOTS = {
    "testa":  (276, 10, 314, 190),
    "top":    (264, 280, 338, 430),
    "sotto":  (282, 536, 302, 630),
    "abito":  (254, 280, 358, 680),
    "scarpe": (330, 940, 210, 220),
    "borsa":  (520, 600, 180, 260),
}
MODELS = [(f"modella-{i}", f"Modella {i}") for i in range(1, 9)]


def svg(box, body, defs=""):
    x, y, w, h = box
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="{x} {y} {w} {h}">'
            f'<defs>{defs}</defs>{body}</svg>\n')


# ---------------------------------------------------------------- vestiti
# Coordinate prese sulle modelle allineate: centro x=433, spalle y~335,
# vita y~520, fianchi y~600, cavallo y~670, caviglie y~1050, piedi y~1145.
MX = 433
OUT = 'stroke="#00000045" stroke-width="3" stroke-linejoin="round"'


def mx(x):
    return 2 * MX - x


def sym(left):
    """Poligono simmetrico: punti del lato sinistro dall'alto (centro) al basso (centro)."""
    right = [(mx(x), y) for x, y in reversed(left) if x != MX]
    pts = left + right
    return "M" + " L".join(f"{x},{y}" for x, y in pts) + " Z"


def both(fn):
    """Disegna un elemento a sinistra e la sua copia speculare a destra."""
    return f'{fn(1)}<g transform="translate({2 * MX},0) scale(-1,1)">{fn(1)}</g>'


def tshirt(color, accent):
    shape = sym([(433, 346), (414, 330), (410, 298), (360, 294), (332, 310), (316, 350), (296, 436), (334, 452), (356, 424), (362, 470), (350, 520), (334, 562), (324, 604), (433, 612)])
    return svg(SLOTS["top"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
<path d="M410,298 Q433,354 456,298" stroke="{accent}" stroke-width="9" fill="none"/>
<path d="M433,470 c-16,-22 -50,-4 -18,28 l18,15 l18,-15 c32,-32 -2,-50 -18,-28 z" fill="{accent}"/>""")


def blouse(color, dot):
    shape = sym([(433, 354), (416, 326), (410, 298), (360, 294), (334, 308), (318, 344), (304, 440), (292, 500), (278, 616), (316, 622), (330, 530), (344, 480), (356, 436), (360, 470), (348, 520), (334, 562), (324, 608), (433, 616)])
    dots = "".join(f'<circle cx="{x}" cy="{y}" r="7" fill="{dot}"/>'
                   for y in range(380, 600, 44) for x in range(300, 580, 42))
    return svg(SLOTS["top"], f"""
<clipPath id="c"><path d="{shape}"/></clipPath>
<path d="{shape}" fill="{color}" {OUT}/>
<g clip-path="url(#c)">{dots}</g>
<path d="M410,298 L433,370 L456,298" fill="none" stroke="#ffffff" stroke-width="7"/>
<path d="M279,604 L317,610 M587,604 L549,610" stroke="#ffffff" stroke-width="8"/>""")


def hoodie(color, accent):
    shape = sym([(433, 346), (408, 300), (360, 294), (332, 308), (316, 344), (302, 440), (290, 500), (274, 616), (318, 624), (330, 530), (344, 480), (356, 436), (360, 470), (348, 520), (332, 562), (322, 616), (433, 622)])
    return svg(SLOTS["top"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
<rect x="320" y="600" width="226" height="30" rx="12" fill="{accent}"/>
{both(lambda d: f'<rect x="270" y="604" width="52" height="26" rx="10" fill="{accent}"/>')}
<path d="M404,302 Q433,368 462,302 Q456,288 433,288 Q410,288 404,302 Z" fill="{accent}"/>
<line x1="422" y1="360" x2="418" y2="430" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
<line x1="444" y1="360" x2="448" y2="430" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
<path d="M372,524 L494,524 L510,598 L356,598 Z" fill="#00000022"/>
<path d="M433,446 l12,26 l28,3 l-21,19 l7,28 l-26,-15 l-26,15 l7,-28 l-21,-19 l28,-3 z" fill="#fff4a8"/>""")


def croptop(color, accent):
    shape = sym([(433, 376), (406, 360), (380, 298), (364, 300), (358, 372), (356, 430), (360, 482), (433, 488)])
    return svg(SLOTS["top"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
<path d="M360,474 Q433,490 506,474 L506,492 Q433,506 360,492 Z" fill="{accent}"/>
<path d="M398,428 q35,-32 70,0 q-35,32 -70,0 z" fill="{accent}" opacity=".85"/>""")


def jeans(color, seam):
    shape = sym([(433, 546), (340, 546), (326, 600), (322, 660), (340, 760), (346, 840), (342, 920), (354, 1000), (358, 1078), (414, 1078), (418, 1000), (424, 920), (422, 840), (428, 760), (430, 704), (433, 700)])
    return svg(SLOTS["sotto"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
<rect x="340" y="546" width="186" height="22" fill="{seam}" opacity=".6"/>
<path d="M433,574 L433,660 M358,586 Q384,620 418,598 M508,586 Q482,620 448,598" stroke="{seam}" stroke-width="3" fill="none"/>
{both(lambda d: f'<path d="M384,720 L386,1070" stroke="{seam}" stroke-width="2.5" stroke-dasharray="8 8" fill="none"/>')}""")


def skirt(color, accent):
    shape = sym([(433, 546), (340, 546), (322, 610), (286, 786), (433, 800)])
    pleats = "".join(f'<line x1="{MX + i * 18}" y1="578" x2="{MX + i * 30}" y2="784" stroke="#00000024" stroke-width="3"/>'
                     for i in range(-4, 5))
    return svg(SLOTS["sotto"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
{pleats}
<rect x="338" y="540" width="190" height="30" rx="8" fill="{accent}"/>""")


def shorts(color, accent):
    shape = sym([(433, 546), (340, 546), (324, 600), (320, 722), (420, 730), (428, 708), (433, 704)])
    return svg(SLOTS["sotto"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
<rect x="340" y="546" width="186" height="20" fill="{accent}"/>
{both(lambda d: f'<path d="M321,712 L422,720" stroke="{accent}" stroke-width="9"/>')}""")


def tutu(color, accent):
    def layer(dy, c):
        pts = [(433, 548 + dy), (340, 548 + dy), (296, 640 + dy)]
        # bordo a punte
        for k in range(5):
            pts.append((312 + k * 26, 712 + dy + (14 if k % 2 == 0 else 0)))
        pts.append((433, 722 + dy))
        return f'<path d="{sym(pts)}" fill="{c}" opacity=".88"/>'
    return svg(SLOTS["sotto"], layer(14, accent) + layer(0, color) + layer(-14, accent) +
               f'<rect x="338" y="540" width="190" height="30" rx="10" fill="{color}" {OUT}/>')


def dress_princess(color, accent):
    shape = sym([(433, 362), (404, 352), (394, 300), (358, 300), (354, 400), (356, 470), (348, 522), (326, 580), (314, 640), (290, 760), (260, 920), (433, 944)])
    sparkles = "".join(f'<circle cx="{x}" cy="{y}" r="5"/>' for x, y in
                       [(380, 640), (470, 680), (410, 760), (500, 800), (340, 820), (433, 870), (520, 900), (360, 905)])
    return svg(SLOTS["abito"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
{both(lambda d: f'<ellipse cx="358" cy="318" rx="30" ry="24" fill="{accent}" {OUT}/>')}
<path d="M360,512 Q433,534 506,512 L508,544 Q433,566 358,544 Z" fill="{accent}"/>
<circle cx="433" cy="532" r="16" fill="#fff" opacity=".9"/>
<path d="M282,880 Q433,920 584,880" stroke="{accent}" stroke-width="12" fill="none" opacity=".7"/>
<g fill="#ffffff" opacity=".85">{sparkles}</g>""")


def dress_summer(color, flower):
    shape = sym([(433, 372), (402, 354), (380, 298), (366, 300), (360, 360), (352, 410), (358, 470), (346, 526), (324, 590), (316, 650), (302, 870), (433, 884)])
    flowers = "".join(
        f'<g transform="translate({x},{y})"><circle r="8" cy="-9" fill="{flower}"/><circle r="8" cx="9" fill="{flower}"/>'
        f'<circle r="8" cy="9" fill="{flower}"/><circle r="8" cx="-9" fill="{flower}"/><circle r="6" fill="#ffe066"/></g>'
        for x, y in [(400, 420), (470, 470), (410, 540), (480, 600), (370, 650), (450, 690), (520, 740), (350, 770),
                     (430, 800), (510, 840), (360, 850)])
    return svg(SLOTS["abito"], f"""
<clipPath id="d"><path d="{shape}"/></clipPath>
<path d="{shape}" fill="{color}" {OUT}/>
<g clip-path="url(#d)">{flowers}</g>""")


def dress_gala(color, shine):
    shape = sym([(433, 362), (400, 346), (390, 300), (362, 298), (356, 380), (354, 440), (356, 480), (346, 526), (324, 600), (320, 660), (300, 800), (284, 936), (433, 950)])
    stars = "".join(f'<path transform="translate({x},{y})" d="M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z"/>'
                    for x, y in [(400, 440), (470, 500), (420, 590), (380, 700), (490, 760), (433, 860)])
    return svg(SLOTS["abito"], f"""
<path d="{shape}" fill="{color}" {OUT}/>
<path d="M392,302 Q410,340 433,362 Q456,340 474,302 L478,312 Q458,350 433,376 Q408,350 388,312 Z" fill="{shine}"/>
<path d="M433,600 Q450,760 433,944 M390,620 Q370,780 320,930 M476,620 Q496,780 546,930" stroke="{shine}" stroke-width="3" fill="none" opacity=".6"/>
<g fill="#ffffff">{stars}</g>""")


def sneakers(color, sole):
    one = (f'<path d="M360,1062 L418,1062 Q426,1100 428,1132 Q428,1150 390,1152 Q350,1150 348,1132 Q352,1100 360,1062 Z" fill="{color}" {OUT}/>'
           f'<path d="M348,1136 Q388,1146 428,1136 L428,1150 Q388,1162 348,1150 Z" fill="{sole}" {OUT}/>'
           f'<path d="M372,1084 L396,1084 M370,1098 L398,1098 M368,1112 L400,1112" stroke="{sole}" stroke-width="4" stroke-linecap="round"/>')
    return svg(SLOTS["scarpe"], both(lambda d: one))


def heels(color, accent):
    one = (f'<path d="M356,1098 L422,1098 Q428,1124 428,1140 Q426,1154 390,1154 Q352,1154 350,1140 Q350,1124 356,1098 Z" fill="{color}" {OUT}/>'
           f'<path d="M364,1064 Q390,1076 416,1064" stroke="{color}" stroke-width="7" fill="none"/>'
           f'<circle cx="390" cy="1112" r="7" fill="{accent}"/>')
    return svg(SLOTS["scarpe"], both(lambda d: one))


def boots(color, accent):
    one = (f'<path d="M346,962 L424,962 L420,1076 Q428,1106 428,1134 Q428,1156 390,1156 Q348,1156 348,1134 Q350,1104 356,1076 Z" fill="{color}" {OUT}/>'
           f'<rect x="342" y="954" width="86" height="24" rx="8" fill="{accent}"/>'
           f'<path d="M348,1146 Q388,1160 428,1146 L428,1156 Q388,1168 348,1156 Z" fill="#3a2a22"/>')
    return svg(SLOTS["scarpe"], both(lambda d: one))


def sunhat(color, band):
    return svg(SLOTS["testa"], f"""
<ellipse cx="433" cy="130" rx="148" ry="34" fill="{color}" {OUT}/>
<path d="M366,128 Q366,46 433,44 Q500,46 500,128 Z" fill="{color}" {OUT}/>
<path d="M367,104 Q433,116 499,104 L500,124 Q433,136 366,124 Z" fill="{band}"/>
<circle cx="482" cy="112" r="13" fill="#fff"/><circle cx="482" cy="112" r="5" fill="#ffd43b"/>""")


def tiara(color, gem):
    return svg(SLOTS["testa"], f"""
<path d="M376,112 L390,64 L410,96 L433,44 L456,96 L476,64 L490,112 Q433,100 376,112 Z" fill="{color}" {OUT}/>
<circle cx="433" cy="80" r="10" fill="{gem}"/><circle cx="394" cy="90" r="7" fill="{gem}"/><circle cx="472" cy="90" r="7" fill="{gem}"/>""")


def beret(color, accent):
    return svg(SLOTS["testa"], f"""
<path d="M340,124 Q324,58 433,50 Q548,46 540,104 Q510,132 433,128 Q378,128 340,124 Z" fill="{color}" {OUT}/>
<rect x="428" y="34" width="10" height="18" rx="4" fill="{color}"/>
<path d="M352,118 Q433,138 530,112" stroke="{accent}" stroke-width="7" fill="none"/>""")


def headband(color, bow):
    return svg(SLOTS["testa"], f"""
<path d="M352,146 Q354,74 433,72 Q512,74 514,146" stroke="{color}" stroke-width="13" fill="none" stroke-linecap="round"/>
<path d="M486,86 L528,58 L532,110 Z M486,86 L448,56 L444,108 Z" fill="{bow}" {OUT}/>
<circle cx="487" cy="84" r="11" fill="{bow}" {OUT}/>""")


def handbag(color, accent):
    return svg(SLOTS["borsa"], f"""
<path d="M548,724 Q556,652 598,652 Q640,652 652,724" stroke="{accent}" stroke-width="10" fill="none"/>
<rect x="532" y="714" width="134" height="96" rx="18" fill="{color}" {OUT}/>
<path d="M532,742 L666,742" stroke="{accent}" stroke-width="5"/>
<rect x="586" y="732" width="26" height="20" rx="5" fill="{accent}"/>""")


def heartbag(color, strap):
    return svg(SLOTS["borsa"], f"""
<path d="M570,664 Q596,690 614,748" stroke="{strap}" stroke-width="7" fill="none"/>
<path d="M614,770 c-22,-34 -80,-12 -46,46 l46,44 l46,-44 c34,-58 -24,-80 -46,-46 z" fill="{color}" {OUT}/>
<circle cx="592" cy="782" r="9" fill="#fff" opacity=".6"/>""")


def backpack(color, accent):
    return svg(SLOTS["borsa"], f"""
<path d="M556,716 Q560,664 600,664 Q640,664 644,716" stroke="{accent}" stroke-width="10" fill="none"/>
<rect x="540" y="706" width="120" height="140" rx="30" fill="{color}" {OUT}/>
<rect x="558" y="770" width="84" height="56" rx="14" fill="{accent}" {OUT}/>
<circle cx="600" cy="740" r="7" fill="#fff"/>""")


CLOTHES = {
    "top": [
        ("tshirt-rosa", "T-shirt rosa", tshirt("#ff8fb8", "#ffffff")),
        ("tshirt-menta", "T-shirt menta", tshirt("#7ed9c3", "#ff6b9a")),
        ("camicetta", "Camicetta a pois", blouse("#b79cf2", "#ffffff")),
        ("felpa", "Felpa stella", hoodie("#5b8def", "#ffcf4d")),
        ("crop-top", "Top corto", croptop("#ffd166", "#ef476f")),
    ],
    "sotto": [
        ("jeans", "Jeans", jeans("#4a6fa5", "#c9d7ee")),
        ("pantaloni-bianchi", "Pantaloni bianchi", jeans("#f4f1ea", "#c0b8a8")),
        ("gonna-plisse", "Gonna plissé", skirt("#e85d75", "#7a1f3d")),
        ("gonna-blu", "Gonna blu", skirt("#3d5a98", "#ffd166")),
        ("shorts", "Shorts", shorts("#7fb3d5", "#ffffff")),
        ("tutu", "Tutù", tutu("#ffb3d1", "#ffe0ef")),
    ],
    "abito": [
        ("principessa", "Abito principessa", dress_princess("#ffa8d0", "#c86bfa")),
        ("estivo", "Abito a fiori", dress_summer("#a8e6cf", "#ff8fab")),
        ("gala", "Abito da gala", dress_gala("#6a3fb5", "#d4b8ff")),
        ("gala-rosso", "Abito rosso", dress_gala("#d62839", "#ffb3b3")),
    ],
    "scarpe": [
        ("sneakers", "Sneakers", sneakers("#ffffff", "#ff6b9a")),
        ("tacchi", "Sandali rossi", heels("#d62839", "#ffd166")),
        ("ballerine", "Ballerine", heels("#ff9ec4", "#ffffff")),
        ("stivali", "Stivali", boots("#8b5a3c", "#d9a066")),
    ],
    "testa": [
        ("cappello", "Cappello estivo", sunhat("#f2d49b", "#ff6b9a")),
        ("coroncina", "Coroncina", tiara("#ffd43b", "#ff4d8d")),
        ("basco", "Basco", beret("#2b2d42", "#ef476f")),
        ("cerchietto", "Cerchietto", headband("#ff6b9a", "#ff6b9a")),
    ],
    "borsa": [
        ("borsetta", "Borsetta", handbag("#c86bfa", "#ffd43b")),
        ("borsa-cuore", "Borsa cuore", heartbag("#ff4d8d", "#ffd43b")),
        ("zainetto", "Zainetto", backpack("#7ed9c3", "#ff8fb8")),
    ],
}

def main():
    catalog = {"slots": SLOTS, "models": [], "items": []}
    os.makedirs(f"{ROOT}/assets/models", exist_ok=True)
    catalog["stage"] = STAGE
    for mid, name in MODELS:
        path = f"assets/models/{mid}.webp"
        assert os.path.exists(f"{ROOT}/{path}"), path
        catalog["models"].append({"id": f"m-{mid}", "name": name, "src": path})
    for cat, items in CLOTHES.items():
        os.makedirs(f"{ROOT}/assets/clothes/{cat}", exist_ok=True)
        for old in os.listdir(f"{ROOT}/assets/clothes/{cat}"):
            os.remove(f"{ROOT}/assets/clothes/{cat}/{old}")
        for cid, name, data in items:
            path = f"assets/clothes/{cat}/{cid}.svg"
            open(f"{ROOT}/{path}", "w").write(data)
            catalog["items"].append({"id": f"{cat}-{cid}", "cat": cat, "name": name, "src": path})
    # vestiti ritagliati dal foglio (vedi cut_outfits.py): posizione tarata per ognuno
    sheet = f"{ROOT}/assets/clothes/foglio/foglio.json"
    if os.path.exists(sheet):
        catalog["items"].extend(json.load(open(sheet)))
    with open(f"{ROOT}/js/catalog.js", "w") as f:
        f.write("// File generato da tools/gen_assets.py\n")
        f.write("export const CATALOG = " + json.dumps(catalog, indent=1, ensure_ascii=False) + ";\n")
    print(len(catalog["models"]), "modelle,", len(catalog["items"]), "vestiti")


main()
