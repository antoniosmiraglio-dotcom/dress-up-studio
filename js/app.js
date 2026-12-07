import { CATALOG } from './catalog.js';
import { db, askPersistentStorage } from './db.js';
import { prepareUpload, prepareModel, loadImage, STAGE_W, STAGE_H } from './imageproc.js';

// ------------------------------------------------------------------ dati
const SLOTS = CATALOG.slots;
// ordine dei livelli sulla modella (dal basso verso l'alto)
const LAYER_ORDER = ['scarpe', 'sotto', 'top', 'abito', 'borsa', 'testa'];

const TABS = [
  { id: 'modella', label: '👩 Modelle', upload: 'una modella' },
  { id: 'top', label: '👚 Top', upload: 'un top' },
  { id: 'sotto', label: '👖 Gonne e pantaloni', upload: 'gonne o pantaloni' },
  { id: 'abito', label: '👗 Abiti e completi', upload: 'un abito' },
  { id: 'scarpe', label: '👠 Scarpe', upload: 'delle scarpe' },
  { id: 'testa', label: '👒 Cappelli', upload: 'un cappello' },
  { id: 'borsa', label: '👜 Borse', upload: 'una borsa' },
  { id: 'sfondo', label: '🎨 Sfondi', upload: 'uno sfondo' },
];

const BACKGROUNDS = [
  { id: 'bg-cielo', name: 'Cielo', colors: ['#cfeaff', '#f3f9ff'] },
  { id: 'bg-rosa', name: 'Rosa', colors: ['#ffd1e3', '#fff4f8'] },
  { id: 'bg-lavanda', name: 'Lavanda', colors: ['#e3d4ff', '#f8f3ff'] },
  { id: 'bg-menta', name: 'Menta', colors: ['#c9f2e3', '#f2fffa'] },
  { id: 'bg-tramonto', name: 'Tramonto', colors: ['#ffc59e', '#ffd6e8', '#e3d4ff'] },
  { id: 'bg-passerella', name: 'Passerella', colors: ['#2b2d42', '#6a6d8f'] },
  { id: 'bg-bianco', name: 'Bianco', colors: ['#ffffff', '#ffffff'] },
];

const items = new Map(); // id -> { id, cat, name, src, user }
for (const m of CATALOG.models) items.set(m.id, { ...m, cat: 'modella' });
for (const it of CATALOG.items) items.set(it.id, { ...it });
for (const b of BACKGROUNDS) items.set(b.id, { ...b, cat: 'sfondo' });

const STATE_KEY = 'dressup-state-v1';
const OPTS_KEY = 'dressup-options-v1';
const state = loadJSON(STATE_KEY, { model: CATALOG.models[0].id, bg: BACKGROUNDS[0].id, worn: {} });
const options = loadJSON(OPTS_KEY, { cutModel: true, cutClothes: true });
let currentTab = 'modella';
let lastAdded = null;

// ------------------------------------------------------------------ elementi
const $ = sel => document.querySelector(sel);
const stage = $('#stage');
const tabsEl = $('#tabs');
const toolsEl = $('#tools');
const grid = $('#grid');
const fileInput = $('#file-input');
const toastEl = $('#toast');

function loadJSON(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key)) }; } catch { return fallback; }
}
function saveState() { localStorage.setItem(STATE_KEY, JSON.stringify(state)); }
function saveOptions() { localStorage.setItem(OPTS_KEY, JSON.stringify(options)); }

let toastTimer;
function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

const pct = (v, total) => `${(v / total) * 100}%`;
// posizione fissa di un vestito: quella tarata per il singolo capo, altrimenti lo slot della categoria
const boxOf = it => it.box || SLOTS[it.cat];
const cssGradient = colors => `linear-gradient(180deg, ${colors.join(', ')})`;

// ------------------------------------------------------------------ modella sul palco
function renderStage(popCat) {
  const bg = items.get(state.bg) || items.get(BACKGROUNDS[0].id);
  stage.style.backgroundImage = bg.src ? `url("${bg.src}")` : cssGradient(bg.colors);
  stage.replaceChildren();

  const model = items.get(state.model) || items.get(CATALOG.models[0].id);
  const mImg = document.createElement('img');
  mImg.src = model.src;
  mImg.alt = model.name;
  Object.assign(mImg.style, { left: 0, top: 0, width: '100%', height: '100%' });
  stage.append(mImg);

  for (const cat of LAYER_ORDER) {
    const it = items.get(state.worn[cat]);
    if (!it) continue;
    const [x, y, w, h] = boxOf(it);
    const img = document.createElement('img');
    img.src = it.src;
    img.alt = it.name;
    Object.assign(img.style, {
      left: pct(x, STAGE_W), top: pct(y, STAGE_H), width: pct(w, STAGE_W), height: pct(h, STAGE_H),
    });
    if (cat === popCat) img.classList.add('pop');
    stage.append(img);
  }
}

// ------------------------------------------------------------------ schede e griglia
function renderTabs() {
  tabsEl.replaceChildren(...TABS.map(t => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.role = 'tab';
    b.setAttribute('aria-selected', String(t.id === currentTab));
    b.textContent = t.label;
    if (state.worn[t.id]) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      b.append(dot);
    }
    b.onclick = () => { currentTab = t.id; renderTabs(); renderPanel(); grid.scrollTop = 0; };
    return b;
  }));
}

function renderTools() {
  toolsEl.replaceChildren();
  if (currentTab === 'sfondo') return;
  const key = currentTab === 'modella' ? 'cutModel' : 'cutClothes';
  const label = document.createElement('label');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = options[key];
  cb.onchange = () => { options[key] = cb.checked; saveOptions(); };
  label.append(cb, ' Togli lo sfondo chiaro dalle foto che carichi');
  toolsEl.append(label);
}

function isSelected(it) {
  if (it.cat === 'modella') return state.model === it.id;
  if (it.cat === 'sfondo') return state.bg === it.id;
  return state.worn[it.cat] === it.id;
}

function tileFor(it) {
  const tile = document.createElement('button');
  tile.className = 'tile' + (it.cat === 'modella' ? ' model' : '') + (isSelected(it) ? ' selected' : '');
  tile.title = it.name;
  tile.setAttribute('aria-label', it.name);
  if (it.cat === 'sfondo' && !it.src) {
    tile.classList.add('swatch');
    tile.style.background = cssGradient(it.colors);
    const s = document.createElement('span');
    s.textContent = it.name;
    if (it.id === 'bg-passerella') s.style.color = '#fffc';
    tile.append(s);
  } else {
    const img = document.createElement('img');
    img.src = it.src;
    img.alt = '';
    img.loading = 'lazy';
    tile.append(img);
  }
  tile.onclick = () => choose(it);
  if (it.user) {
    const del = document.createElement('span');
    del.className = 'del';
    del.textContent = '🗑️';
    del.role = 'button';
    del.title = 'Elimina';
    del.onclick = e => { e.stopPropagation(); removeUserItem(it); };
    tile.append(del);
  }
  return tile;
}

function renderPanel() {
  renderTools();
  const tab = TABS.find(t => t.id === currentTab);
  const list = [...items.values()].filter(it => it.cat === currentTab);
  // prima le immagini caricate (le piu' recenti), poi quelle native
  list.sort((a, b) => (b.user ? b.created : 0) - (a.user ? a.created : 0));

  const add = document.createElement('button');
  add.className = 'tile add' + (currentTab === 'modella' ? ' model' : '');
  add.innerHTML = '<span class="plus">＋</span>';
  add.append(`Aggiungi ${tab.upload}`);
  add.onclick = () => fileInput.click();

  const tiles = [add];
  if (!['modella', 'sfondo'].includes(currentTab) && state.worn[currentTab]) {
    const none = document.createElement('button');
    none.className = 'tile none';
    none.innerHTML = '<b>✖</b>Togli';
    none.onclick = () => { delete state.worn[currentTab]; update(); };
    tiles.push(none);
  }
  tiles.push(...list.map(tileFor));
  grid.replaceChildren(...tiles);
}

function update(popCat) {
  saveState();
  renderStage(popCat);
  renderTabs();
  renderPanel();
}

function choose(it) {
  if (it.cat === 'modella') {
    state.model = it.id;
  } else if (it.cat === 'sfondo') {
    state.bg = it.id;
  } else if (state.worn[it.cat] === it.id) {
    delete state.worn[it.cat]; // secondo tocco: lo toglie
  } else {
    state.worn[it.cat] = it.id;
    // l'abito sostituisce top e gonna/pantaloni, e viceversa
    if (it.cat === 'abito') { delete state.worn.top; delete state.worn.sotto; }
    if (it.cat === 'top' || it.cat === 'sotto') delete state.worn.abito;
    // completi che includono gia' le scarpe (o altro)
    for (const c of it.covers || []) delete state.worn[c];
    for (const [c, id] of Object.entries(state.worn)) {
      if (items.get(id)?.covers?.includes(it.cat)) delete state.worn[c];
    }
  }
  update(it.cat);
}

// ------------------------------------------------------------------ look casuale
function randomLook() {
  const pick = cat => {
    const list = [...items.values()].filter(it => it.cat === cat);
    return list.length ? list[Math.floor(Math.random() * list.length)].id : undefined;
  };
  const worn = {};
  if (Math.random() < 0.45) worn.abito = pick('abito');
  else { worn.top = pick('top'); worn.sotto = pick('sotto'); }
  if (!items.get(worn.abito)?.covers?.includes('scarpe')) worn.scarpe = pick('scarpe');
  if (Math.random() < 0.6) worn.testa = pick('testa');
  if (Math.random() < 0.5) worn.borsa = pick('borsa');
  for (const k of Object.keys(worn)) if (!worn[k]) delete worn[k];
  state.worn = worn;
  update();
}

// ------------------------------------------------------------------ immagini caricate
function addUserItem(rec) {
  const it = { id: rec.id, cat: rec.cat, name: rec.name, created: rec.created, user: true, src: URL.createObjectURL(rec.blob) };
  items.set(it.id, it);
  return it;
}

async function loadUserItems() {
  try {
    const recs = await db.all();
    for (const rec of recs) addUserItem(rec);
  } catch (e) {
    console.warn('Archivio locale non disponibile', e);
  }
}

async function handleFiles(files) {
  const cat = currentTab;
  if (!files.length) return;
  document.body.classList.add('busy');
  toast(files.length > 1 ? `Preparo ${files.length} immagini…` : 'Preparo l’immagine…', 10000);
  let added = 0, last = null;
  for (const file of files) {
    try {
      let blob;
      if (cat === 'modella') blob = await prepareModel(file, { cutBackground: options.cutModel });
      else if (cat === 'sfondo') blob = await prepareUpload(file, { maxSize: 1600 });
      else blob = await prepareUpload(file, { cutBackground: options.cutClothes });
      const rec = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        cat,
        name: file.name.replace(/\.[^.]+$/, '') || 'Immagine',
        created: Date.now(),
        blob,
      };
      await db.put(rec);
      last = addUserItem(rec);
      added++;
    } catch (e) {
      console.error(e);
      toast(`Non riesco ad aprire “${file.name}”`);
    }
  }
  document.body.classList.remove('busy');
  if (added) {
    askPersistentStorage();
    toast(added > 1 ? `${added} immagini aggiunte!` : 'Immagine aggiunta!');
    lastAdded = last;
    choose(last);
  }
}

async function removeUserItem(it) {
  if (!confirm(`Vuoi eliminare “${it.name}”?`)) return;
  await db.remove(it.id);
  URL.revokeObjectURL(it.src);
  items.delete(it.id);
  if (state.model === it.id) state.model = CATALOG.models[0].id;
  if (state.bg === it.id) state.bg = BACKGROUNDS[0].id;
  for (const k of Object.keys(state.worn)) if (state.worn[k] === it.id) delete state.worn[k];
  update();
  toast('Eliminata');
}

// ------------------------------------------------------------------ salvataggio JPG
const EXPORT_SCALE = 2; // 1696 x 2528 pixel

function drawContain(ctx, img, x, y, w, h) {
  const iw = img.naturalWidth || w, ih = img.naturalHeight || h;
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawCover(ctx, img, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

async function composeJpg() {
  const canvas = document.createElement('canvas');
  canvas.width = STAGE_W * EXPORT_SCALE;
  canvas.height = STAGE_H * EXPORT_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  ctx.imageSmoothingQuality = 'high';

  const bg = items.get(state.bg) || items.get(BACKGROUNDS[0].id);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  if (bg.src) {
    drawCover(ctx, await loadImage(bg.src), STAGE_W, STAGE_H);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    bg.colors.forEach((c, i) => g.addColorStop(i / (bg.colors.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }

  const model = items.get(state.model);
  drawContain(ctx, await loadImage(model.src), 0, 0, STAGE_W, STAGE_H);
  for (const cat of LAYER_ORDER) {
    const it = items.get(state.worn[cat]);
    if (!it) continue;
    const [x, y, w, h] = boxOf(it);
    drawContain(ctx, await loadImage(it.src), x, y, w, h);
  }
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
}

function fileName() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `look-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
}

let lastUrl = null;
async function saveLook() {
  const btn = $('#btn-save');
  btn.disabled = true;
  try {
    const blob = await composeJpg();
    const name = fileName();
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    lastUrl = URL.createObjectURL(blob);
    $('#save-preview').src = lastUrl;
    const dl = $('#save-download');
    dl.href = lastUrl;
    dl.download = name;
    const file = new File([blob], name, { type: 'image/jpeg' });
    const share = $('#save-share');
    share.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
    share.onclick = () => navigator.share({ files: [file], title: 'Il mio look' }).catch(() => {});
    $('#save-dialog').showModal();
  } catch (e) {
    console.error(e);
    toast('Ops, non sono riuscita a creare la foto');
  } finally {
    btn.disabled = false;
  }
}

// ------------------------------------------------------------------ installazione PWA
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e;
  $('#btn-install').hidden = false;
});
window.addEventListener('appinstalled', () => {
  $('#btn-install').hidden = true;
  toast('App installata! La trovi tra le app del telefono');
});

// ------------------------------------------------------------------ avvio
async function init() {
  $('#btn-save').onclick = saveLook;
  $('#btn-random').onclick = randomLook;
  $('#btn-clear').onclick = () => { state.worn = {}; update(); };
  $('#btn-install').onclick = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice.catch(() => {});
    installEvent = null;
    $('#btn-install').hidden = true;
  };
  $('#save-close').onclick = () => $('#save-dialog').close();
  $('#save-download').addEventListener('click', () => setTimeout(() => toast('Foto salvata in Download 📸'), 300));
  $('#save-dialog').addEventListener('click', e => { if (e.target.id === 'save-dialog') e.target.close(); });
  fileInput.onchange = () => { handleFiles([...fileInput.files]); fileInput.value = ''; };

  await loadUserItems();
  // se un oggetto salvato nello stato non esiste piu', lo si toglie
  if (!items.has(state.model)) state.model = CATALOG.models[0].id;
  if (!items.has(state.bg)) state.bg = BACKGROUNDS[0].id;
  for (const k of Object.keys(state.worn)) if (!items.has(state.worn[k])) delete state.worn[k];
  update();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Service worker non registrato', e));
  }
}

init();
