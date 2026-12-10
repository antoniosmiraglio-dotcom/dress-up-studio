import { CATALOG } from './catalog.js';
import { db, askPersistentStorage } from './db.js';
import { prepareUpload, prepareModel, loadImage, STAGE_W, STAGE_H } from './imageproc.js';

// ------------------------------------------------------------------ dati
const SLOTS = CATALOG.slots;

const TABS = [
  { id: 'modella', label: '👩 Modelle', upload: 'una modella' },
  { id: 'abito', label: '👗 Abiti e completi', upload: 'un abito' },
  { id: 'top', label: '👚 Top', upload: 'un top' },
  { id: 'sotto', label: '👖 Gonne e pantaloni', upload: 'gonne o pantaloni' },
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

const items = new Map(); // id -> { id, cat, name, src, box?, user? }
for (const m of CATALOG.models) items.set(m.id, { ...m, cat: 'modella' });
for (const it of CATALOG.items) items.set(it.id, { ...it });
for (const b of BACKGROUNDS) items.set(b.id, { ...b, cat: 'sfondo' });

const STATE_KEY = 'dressup-state-v2';
const OPTS_KEY = 'dressup-options-v1';
// layers: vestiti appoggiati sulla modella, dal basso verso l'alto: { uid, id, x, y, w, h }
const state = loadJSON(STATE_KEY, { model: CATALOG.models[0].id, bg: BACKGROUNDS[0].id, layers: [] });
const options = loadJSON(OPTS_KEY, { cutModel: true, cutClothes: true });
let currentTab = 'abito';
let selectedUid = null;

// ------------------------------------------------------------------ elementi
const $ = sel => document.querySelector(sel);
const stage = $('#stage');
const tabsEl = $('#tabs');
const toolsEl = $('#tools');
const grid = $('#grid');
const fileInput = $('#file-input');
const toastEl = $('#toast');
const layerTools = $('#layer-tools');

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
const cssGradient = colors => `linear-gradient(180deg, ${colors.join(', ')})`;
const newUid = () => Math.random().toString(36).slice(2, 10);
const layerOf = uid => state.layers.find(l => l.uid === uid);

// misure naturali delle immagini (servono per dimensioni e proporzioni)
const sizeCache = new Map();
async function naturalSize(src) {
  if (!sizeCache.has(src)) {
    const img = await loadImage(src);
    sizeCache.set(src, { w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
  }
  return sizeCache.get(src);
}

// dimensione e posizione di partenza: quella tarata per i vestiti nativi,
// altrimenti l'immagine viene adattata alla zona della sua categoria
async function defaultBox(it) {
  if (it.box) return [...it.box];
  const [x, y, w, h] = SLOTS[it.cat] || SLOTS.abito;
  const n = await naturalSize(it.src);
  const s = Math.min(w / n.w, h / n.h);
  const dw = n.w * s, dh = n.h * s;
  return [x + (w - dw) / 2, y + (h - dh) / 2, dw, dh];
}

// ------------------------------------------------------------------ palco
function stageScale() {
  return stage.getBoundingClientRect().width / STAGE_W;
}

function toStage(clientX, clientY) {
  const r = stage.getBoundingClientRect();
  const s = r.width / STAGE_W;
  return { x: (clientX - r.left) / s, y: (clientY - r.top) / s, inside: clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom };
}

function placeImg(img, l) {
  Object.assign(img.style, { left: pct(l.x, STAGE_W), top: pct(l.y, STAGE_H), width: pct(l.w, STAGE_W), height: pct(l.h, STAGE_H) });
}

function renderStage(popUid) {
  const bg = items.get(state.bg) || items.get(BACKGROUNDS[0].id);
  stage.style.backgroundImage = bg.src ? `url("${bg.src}")` : cssGradient(bg.colors);
  stage.replaceChildren();

  const model = items.get(state.model) || items.get(CATALOG.models[0].id);
  const mImg = document.createElement('img');
  mImg.src = model.src;
  mImg.alt = model.name;
  mImg.className = 'model';
  Object.assign(mImg.style, { left: 0, top: 0, width: '100%', height: '100%' });
  stage.append(mImg);

  for (const l of state.layers) {
    const it = items.get(l.id);
    const img = document.createElement('img');
    img.src = it.src;
    img.alt = it.name;
    img.dataset.uid = l.uid;
    img.className = 'layer' + (l.uid === selectedUid ? ' sel' : '') + (l.uid === popUid ? ' pop' : '');
    placeImg(img, l);
    stage.append(img);
  }
  layerTools.hidden = !layerOf(selectedUid);
}

const imgOf = uid => stage.querySelector(`img[data-uid="${uid}"]`);

function select(uid) {
  selectedUid = uid;
  stage.querySelectorAll('img.layer').forEach(i => i.classList.toggle('sel', i.dataset.uid === uid));
  layerTools.hidden = !layerOf(uid);
}

// --- tocco sui vestiti: conta solo la parte disegnata, non lo spazio trasparente intorno
const alphaCache = new Map();
function alphaAt(img, fx, fy) {
  let entry = alphaCache.get(img.src);
  if (!entry) {
    const max = 160;
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * s));
    c.height = Math.max(1, Math.round(img.naturalHeight * s));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, c.width, c.height);
    try { entry = { w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data }; } catch { entry = null; }
    if (!entry) return 255;
    alphaCache.set(img.src, entry);
  }
  const x = Math.min(entry.w - 1, Math.max(0, Math.floor(fx * entry.w)));
  const y = Math.min(entry.h - 1, Math.max(0, Math.floor(fy * entry.h)));
  // piccolo margine: basta toccare vicino al vestito
  let best = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < entry.w && yy < entry.h) best = Math.max(best, entry.data[(yy * entry.w + xx) * 4 + 3]);
    }
  }
  return best;
}

function hitLayer(p) {
  for (let i = state.layers.length - 1; i >= 0; i--) {
    const l = state.layers[i];
    if (p.x < l.x || p.y < l.y || p.x > l.x + l.w || p.y > l.y + l.h) continue;
    const img = imgOf(l.uid);
    if (!img || !img.complete) continue;
    if (alphaAt(img, (p.x - l.x) / l.w, (p.y - l.y) / l.h) > 30) return l;
  }
  return null;
}

// --- spostare e ridimensionare (anche con due dita) i vestiti sul palco
const pointers = new Map();
let gesture = null;

stage.addEventListener('pointerdown', e => {
  const p = toStage(e.clientX, e.clientY);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  stage.setPointerCapture(e.pointerId);
  if (pointers.size === 2 && layerOf(selectedUid)) {
    const l = layerOf(selectedUid);
    const [a, b] = [...pointers.values()];
    gesture = { type: 'pinch', uid: l.uid, d0: Math.hypot(a.x - b.x, a.y - b.y), start: { ...l } };
    return;
  }
  if (pointers.size > 1) return;
  const l = hitLayer(p);
  if (!l) { select(null); gesture = null; return; }
  select(l.uid);
  gesture = { type: 'move', uid: l.uid, px: p.x, py: p.y, start: { ...l }, moved: false };
});

stage.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId) || !gesture) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const l = layerOf(gesture.uid);
  if (!l) return;
  if (gesture.type === 'move' && pointers.size === 1) {
    const p = toStage(e.clientX, e.clientY);
    l.x = gesture.start.x + (p.x - gesture.px);
    l.y = gesture.start.y + (p.y - gesture.py);
    gesture.moved = true;
    stage.classList.toggle('drop-out', !p.inside);
  } else if (gesture.type === 'pinch' && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const k = Math.max(0.2, Math.min(5, Math.hypot(a.x - b.x, a.y - b.y) / gesture.d0));
    resizeFrom(l, gesture.start, k);
  }
  placeImg(imgOf(l.uid), l);
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  stage.classList.remove('drop-out');
  if (!gesture) return;
  const l = layerOf(gesture.uid);
  if (gesture.type === 'move' && l && gesture.moved) {
    // trascinato fuori dal palco: il vestito viene tolto
    const p = toStage(e.clientX, e.clientY);
    if (!p.inside) { removeLayer(l.uid); gesture = null; return; }
  }
  if (pointers.size === 0) { gesture = null; saveState(); renderTabs(); }
  else if (gesture.type === 'pinch' && l) {
    // resta un dito: si torna a spostare
    const [rest] = [...pointers.values()];
    const p = toStage(rest.x, rest.y);
    gesture = { type: 'move', uid: l.uid, px: p.x, py: p.y, start: { ...l }, moved: false };
  }
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);

function resizeFrom(l, start, k) {
  const cx = start.x + start.w / 2, cy = start.y + start.h / 2;
  l.w = start.w * k;
  l.h = start.h * k;
  l.x = cx - l.w / 2;
  l.y = cy - l.h / 2;
}

function removeLayer(uid) {
  state.layers = state.layers.filter(l => l.uid !== uid);
  if (selectedUid === uid) selectedUid = null;
  saveState();
  renderStage();
  renderTabs();
  renderPanel();
}

// --- pulsanti del vestito selezionato
function setupLayerTools() {
  const act = {
    smaller: l => resizeFrom(l, { ...l }, 1 / 1.08),
    bigger: l => resizeFrom(l, { ...l }, 1.08),
    front: l => { const i = state.layers.indexOf(l); if (i < state.layers.length - 1) { state.layers.splice(i, 1); state.layers.splice(i + 1, 0, l); } },
    back: l => { const i = state.layers.indexOf(l); if (i > 0) { state.layers.splice(i, 1); state.layers.splice(i - 1, 0, l); } },
    reset: async l => { const b = await defaultBox(items.get(l.id)); const c = { x: l.x + l.w / 2, y: l.y + l.h / 2 }; l.w = b[2]; l.h = b[3]; l.x = c.x - l.w / 2; l.y = c.y - l.h / 2; },
    remove: l => removeLayer(l.uid),
  };
  layerTools.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    const l = layerOf(selectedUid);
    if (!btn || !l) return;
    await act[btn.dataset.act](l);
    if (btn.dataset.act === 'remove') return;
    saveState();
    renderStage();
  });
}

// ------------------------------------------------------------------ trascinare dalla lista alla modella
let drag = null;

function startTileDrag(e, it, tile) {
  if (e.button > 0) return;
  drag = { it, tile, id: e.pointerId, sx: e.clientX, sy: e.clientY, ghost: null, box: null };
  defaultBox(it).then(b => { if (drag && drag.it === it) drag.box = b; });
}

window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 10 || !drag.box) return;
    const g = document.createElement('img');
    g.src = drag.it.src;
    g.className = 'drag-ghost';
    const s = stageScale();
    g.style.width = `${drag.box[2] * s}px`;
    g.style.height = `${drag.box[3] * s}px`;
    document.body.append(g);
    drag.ghost = g;
    document.body.classList.add('dragging');
    select(null);
  }
  drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
  stage.classList.toggle('drop-here', toStage(e.clientX, e.clientY).inside);
  e.preventDefault();
}, { passive: false });

function endTileDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  stage.classList.remove('drop-here');
  document.body.classList.remove('dragging');
  if (!d.ghost) {
    if (e.type === 'pointerup') toast('Trascina il vestito sulla modella 👆');
    return;
  }
  d.ghost.remove();
  if (e.type !== 'pointerup') return;
  const p = toStage(e.clientX, e.clientY);
  if (!p.inside) return;
  const [, , w, h] = d.box;
  const l = { uid: newUid(), id: d.it.id, x: p.x - w / 2, y: p.y - h / 2, w, h };
  const replaced = replaceSameKind(d.it);
  state.layers.push(l);
  if (replaced) toast('Vestito sostituito ✨', 1400);
  selectedUid = l.uid;
  saveState();
  renderStage(l.uid);
  renderTabs();
  renderPanel();
}
window.addEventListener('pointerup', endTileDrag);
window.addEventListener('pointercancel', endTileDrag);

// Un vestito nuovo prende il posto di quello dello stesso tipo:
// abito/completo sostituisce abito, top e gonna/pantaloni (e le scarpe se le ha gia' disegnate);
// top o gonna/pantaloni sostituiscono quello uguale e l'abito; scarpe, cappelli e borse quelli uguali.
function replaceSameKind(it) {
  const remove = new Set([it.cat]);
  if (it.cat === 'abito') { remove.add('top'); remove.add('sotto'); }
  if (it.cat === 'top' || it.cat === 'sotto') remove.add('abito');
  for (const c of it.covers || []) remove.add(c);
  const before = state.layers.length;
  state.layers = state.layers.filter(l => !remove.has(items.get(l.id)?.cat));
  return state.layers.length < before;
}

// ------------------------------------------------------------------ schede e griglia
function renderTabs() {
  const used = new Set(state.layers.map(l => items.get(l.id)?.cat));
  tabsEl.replaceChildren(...TABS.map(t => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.role = 'tab';
    b.setAttribute('aria-selected', String(t.id === currentTab));
    b.textContent = t.label;
    if (used.has(t.id)) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      b.append(dot);
    }
    b.onclick = () => { currentTab = t.id; renderTabs(); renderPanel(); grid.scrollTo(0, 0); };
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

const isClothing = it => !['modella', 'sfondo'].includes(it.cat);

function tileFor(it) {
  const tile = document.createElement('button');
  const on = it.cat === 'modella' ? state.model === it.id : it.cat === 'sfondo' ? state.bg === it.id : state.layers.some(l => l.id === it.id);
  tile.className = 'tile' + (it.cat === 'modella' ? ' model' : '') + (on ? ' selected' : '');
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
    img.draggable = false;
    tile.append(img);
  }
  if (isClothing(it)) {
    tile.classList.add('draggable');
    tile.addEventListener('pointerdown', e => startTileDrag(e, it, tile));
    tile.addEventListener('contextmenu', e => e.preventDefault());
  } else {
    tile.onclick = () => choose(it);
  }
  if (it.user) {
    const del = document.createElement('span');
    del.className = 'del';
    del.textContent = '🗑️';
    del.role = 'button';
    del.title = 'Elimina';
    del.addEventListener('pointerdown', e => e.stopPropagation());
    del.onclick = e => { e.stopPropagation(); removeUserItem(it); };
    tile.append(del);
  }
  return tile;
}

function renderPanel() {
  renderTools();
  const tab = TABS.find(t => t.id === currentTab);
  const list = [...items.values()].filter(it => it.cat === currentTab);
  list.sort((a, b) => (b.user ? b.created : 0) - (a.user ? a.created : 0));

  const add = document.createElement('button');
  add.className = 'tile add' + (currentTab === 'modella' ? ' model' : '');
  add.innerHTML = '<span class="plus">＋</span>';
  add.append(`Aggiungi ${tab.upload}`);
  add.onclick = () => fileInput.click();
  grid.replaceChildren(add, ...list.map(tileFor));
}

function update() {
  saveState();
  renderStage();
  renderTabs();
  renderPanel();
}

function choose(it) {
  if (it.cat === 'modella') state.model = it.id;
  else if (it.cat === 'sfondo') state.bg = it.id;
  update();
}

// ------------------------------------------------------------------ look casuale
async function randomLook() {
  const pick = cat => {
    const list = [...items.values()].filter(it => it.cat === cat);
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  };
  const chosen = [];
  const outfit = pick('abito');
  const covers = outfit?.covers || [];
  if (outfit && (Math.random() < 0.75 || !pick('top'))) chosen.push(outfit);
  else { chosen.push(pick('sotto'), pick('top')); }
  if (!covers.includes('scarpe') || !chosen.includes(outfit)) chosen.unshift(pick('scarpe'));
  if (Math.random() < 0.5) chosen.push(pick('testa'));
  if (Math.random() < 0.5) chosen.push(pick('borsa'));
  const layers = [];
  for (const it of chosen.filter(Boolean)) {
    const [x, y, w, h] = await defaultBox(it);
    layers.push({ uid: newUid(), id: it.id, x, y, w, h });
  }
  state.layers = layers;
  selectedUid = null;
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
    for (const rec of await db.all()) addUserItem(rec);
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
  if (!added) return;
  askPersistentStorage();
  if (isClothing(last)) {
    toast(added > 1 ? `${added} immagini aggiunte! Trascinale sulla modella` : 'Aggiunta! Trascinala sulla modella');
    renderPanel();
  } else {
    toast(added > 1 ? `${added} immagini aggiunte!` : 'Immagine aggiunta!');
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
  state.layers = state.layers.filter(l => l.id !== it.id);
  update();
  toast('Eliminata');
}

// ------------------------------------------------------------------ salvataggio JPG
const EXPORT_SCALE = 2; // 1696 x 2528 pixel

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
  ctx.drawImage(await loadImage(items.get(state.model).src), 0, 0, STAGE_W, STAGE_H);
  for (const l of state.layers) {
    ctx.drawImage(await loadImage(items.get(l.id).src), l.x, l.y, l.w, l.h);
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

// ------------------------------------------------------------------ intro
function setupIntro() {
  const intro = $('#intro');
  if (!intro) return;
  const enter = () => {
    if (intro.classList.contains('hide')) return;
    intro.classList.add('hide');
    setTimeout(() => intro.remove(), 500);
  };
  intro.addEventListener('click', enter);
  intro.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); } });
  intro.focus();
}

// ------------------------------------------------------------------ avvio
async function init() {
  setupIntro();
  $('#btn-save').onclick = () => { select(null); saveLook(); };
  $('#btn-random').onclick = randomLook;
  $('#btn-clear').onclick = () => { state.layers = []; selectedUid = null; update(); };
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
  setupLayerTools();

  await loadUserItems();
  if (!items.has(state.model)) state.model = CATALOG.models[0].id;
  if (!items.has(state.bg)) state.bg = BACKGROUNDS[0].id;
  state.layers = (state.layers || []).filter(l => items.has(l.id));
  update();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Service worker non registrato', e));
  }
}

init();
