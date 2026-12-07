# Dress Up Studio

Web app installabile (PWA) per telefono e tablet Android: si sceglie una modella, si toccano i vestiti
che si agganciano in posizioni fisse, e si salva il look come foto JPG sul dispositivo.

## Cosa c'è dentro

- **8 modelle native** (`assets/models/`), con lo sfondo bianco già tolto e tutte allineate alla stessa scala
  (testa a y=72, piedi a y=1140 in un riquadro 848×1264).
- **38 vestiti nativi**: 26 disegnati (top, gonne e pantaloni, abiti, scarpe, cappelli, borse) e 12 ritagliati dal
  foglio dei vestiti (10 completi più calzettoni e sneakers).
- **Slot fissi**: ogni categoria ha il suo riquadro sulla modella (`js/catalog.js` → `slots`). I capi presi dal
  foglio hanno una posizione tarata singolarmente (`box`). Un abito o un completo toglie top e gonna/pantaloni,
  e i completi con le scarpe già incluse tolgono le scarpe.
- **Caricamento immagini**: in ogni scheda c'è “＋ Aggiungi”. Le immagini restano salvate sul dispositivo
  (IndexedDB) e si possono eliminare con 🗑️. Con l'opzione “Togli lo sfondo chiaro” lo sfondo bianco della foto
  diventa trasparente. Le modelle caricate vengono allineate come quelle native.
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

Gli script sono in `tools/` e servono solo Python 3 e Pillow (più numpy per il foglio vestiti).

- Nuove modelle: metti i PNG su sfondo bianco in una cartella e lancia
  `python3 tools/prepare_models.py <cartella_png> assets/models`, poi aggiorna `MODELS` in `tools/gen_assets.py`.
- Vestiti dal foglio: `tools/cut_outfits.py` (riquadri e taratura in `PANELS` e `OUTFITS`).
- Catalogo: `python3 tools/gen_assets.py .` rigenera i vestiti disegnati e `js/catalog.js`.
- Ogni volta che cambi file, rigenera la cache offline con `python3 tools/build_sw.py .`
