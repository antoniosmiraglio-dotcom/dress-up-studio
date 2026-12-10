# Fashion Dolls (Dress Up Studio)

Web app installabile (PWA) per telefono e tablet Android: si sceglie una modella, si toccano i vestiti
che si agganciano in posizioni fisse, e si salva il look come foto JPG sul dispositivo.

## Cosa c'è dentro

- **Intro**: all'apertura compare la schermata “Fashion Dolls” (`assets/intro.webp`); toccandola si entra nel gioco.
- **8 modelle native** (`assets/models/`), con lo sfondo bianco già tolto e tutte allineate alla stessa scala
  (testa a y=72, piedi a y=1140 in un riquadro 848×1264).
- **39 vestiti nativi** ritagliati da 3 fogli (`tools/fogli/`): 30 abiti e completi, più scarpe e calze
  disegnate a parte. Sfondo bianco e linguette di carta sono tolti.
- **Vestiti da trascinare**: si prende un vestito dalla lista e lo si trascina sulla modella. Una volta appoggiato
  si può spostare col dito, ingrandire o rimpicciolire (pulsanti ➖ ➕ oppure con due dita), portare davanti o
  dietro agli altri, rimettere alla misura originale (↺) e togliere (🗑️ oppure trascinandolo fuori dal riquadro).
  Ogni vestito parte già nella misura giusta per le modelle.
- **Caricamento immagini**: in ogni scheda c'è “＋ Aggiungi”. Le immagini restano salvate sul dispositivo
  (IndexedDB) e si possono eliminare con 🗑️. Con l'opzione “Togli lo sfondo chiaro” lo sfondo bianco della foto
  diventa trasparente. Le modelle caricate vengono allineate come quelle native.
- **🎲 Look casuale** e **🧺 Togli tutto**.
- **Salva foto**: crea un JPG 1696×2528 con sfondo, modella e vestiti. “Salva sul telefono” lo mette in Download,
  e “Condividi” lo manda in Galleria, Google Foto, WhatsApp e così via.
- **Offline**: dopo la prima apertura l'app funziona anche senza internet (service worker `sw.js`).

## Provarla sul computer

```
cd dress-up-studio
python3 -m http.server 8000
```
Poi apri http://localhost:8000 (meglio con gli strumenti per sviluppatori in modalità telefono).

## Metterla online e installarla su Android

Per essere installabile, l'app deve stare su un indirizzo **https**. Va bene qualunque hosting statico
(GitHub Pages, Netlify, Cloudflare Pages…): basta caricare il contenuto di questa cartella così com'è.

Sul telefono si apre l'indirizzo con Chrome, poi si tocca **📲 Installa** in alto (oppure il menu ⋮ e
“Installa app” / “Aggiungi a schermata Home”). L'icona compare tra le app come un'app normale.

## Aggiungere immagini native (per chi sviluppa)

Gli script sono in `tools/` e servono solo Python 3, Pillow e numpy.

- Nuove modelle: metti i PNG su sfondo bianco in una cartella e lancia
  `python3 tools/prepare_models.py <cartella_png> assets/models`, poi aggiorna `MODELS` in `tools/gen_assets.py`.
- Nuovi fogli di vestiti (10 riquadri, stessa disposizione degli altri): salvali come `tools/fogli/foglioN.jpg`,
  aggiungi i nomi in `SHEETS` dentro `tools/cut_sheets.py` e lancia `python3 tools/cut_sheets.py .`.
  Se resta qualche linguetta attaccata a una parte bianca, aggiungi il rettangolo in `MANUAL_TABS`.
- Catalogo: `python3 tools/gen_assets.py .` rigenera `js/catalog.js`.
- Ogni volta che cambi file, rigenera la cache offline con `python3 tools/build_sw.py .`
