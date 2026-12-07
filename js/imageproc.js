// Preparazione delle immagini caricate: ridimensiona e (opzionale) toglie lo sfondo chiaro.

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Immagine non leggibile'));
    img.src = src;
  });
}

async function fileToImage(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* fallback */ }
  }
  const url = URL.createObjectURL(file);
  try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
}

// Rende trasparente lo sfondo partendo dai bordi (flood fill), cosi' un vestito
// fotografato su fondo bianco/uniforme si appoggia bene sulla modella.
function removeBackground(ctx, w, h, tolerance = 40) {
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  // colore di riferimento: media dei quattro angoli
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  let r = 0, g = 0, b = 0;
  for (const c of corners) { r += px[c * 4]; g += px[c * 4 + 1]; b += px[c * 4 + 2]; }
  r /= 4; g /= 4; b /= 4;
  const tol2 = tolerance * tolerance * 3;
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  const push = i => { if (!seen[i]) { seen[i] = 1; stack[sp++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  let cleared = 0;
  while (sp > 0) {
    const i = stack[--sp];
    const o = i * 4;
    const dr = px[o] - r, dg = px[o + 1] - g, db = px[o + 2] - b;
    if (px[o + 3] === 0 || dr * dr + dg * dg + db * db <= tol2) {
      px[o + 3] = 0;
      cleared++;
      const x = i % w;
      if (x > 0) push(i - 1);
      if (x < w - 1) push(i + 1);
      if (i >= w) push(i - w);
      if (i < w * (h - 1)) push(i + w);
    }
  }
  // ammorbidisce il bordo: pixel opachi vicini a pixel trasparenti diventano semi-trasparenti
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (px[o + 3] === 0) continue;
    const x = i % w;
    const nearClear = (x > 0 && px[o - 1] === 0) || (x < w - 1 && px[o + 7] === 0) ||
      (i >= w && px[o - w * 4 + 3] === 0) || (i < w * (h - 1) && px[o + w * 4 + 3] === 0);
    if (nearClear) px[o + 3] = 160;
  }
  ctx.putImageData(data, 0, 0);
  return cleared / (w * h);
}

// Ritaglia i bordi trasparenti, cosi' il vestito riempie tutto lo slot.
function trimTransparent(canvas) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const px = ctx.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 10) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0 || (minX === 0 && minY === 0 && maxX === w - 1 && maxY === h - 1)) return canvas;
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

export async function prepareUpload(file, { maxSize = 1200, cutBackground = false } = {}) {
  const img = await fileToImage(file);
  const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
  const scale = Math.min(1, maxSize / Math.max(iw, ih));
  let canvas = document.createElement('canvas');
  canvas.width = Math.round(iw * scale);
  canvas.height = Math.round(ih * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (img.close) img.close();
  if (cutBackground) {
    const ratio = removeBackground(ctx, canvas.width, canvas.height);
    // se quasi tutta l'immagine e' sparita lo sfondo non era uniforme: si rinuncia
    if (ratio > 0.97) ctx.drawImage(await fileToImage(file), 0, 0, canvas.width, canvas.height);
  }
  canvas = trimTransparent(canvas);
  const type = cutBackground ? 'image/png' : 'image/jpeg';
  return new Promise(resolve => canvas.toBlob(resolve, type, 0.9));
}

// Le modelle caricate vengono messe nello stesso riquadro delle modelle native
// (testa a y=72, piedi a y=1140, centro x=433), cosi' i vestiti si agganciano bene.
export const STAGE_W = 848, STAGE_H = 1264;
const HEAD_Y = 72, FEET_Y = 1140, CENTER_X = 433;

export async function prepareModel(file, { cutBackground = true } = {}) {
  const blob = await prepareUpload(file, { maxSize: 1600, cutBackground });
  const url = URL.createObjectURL(blob);
  const img = await loadImage(url).finally(() => URL.revokeObjectURL(url));
  const out = document.createElement('canvas');
  out.width = STAGE_W;
  out.height = STAGE_H;
  const ctx = out.getContext('2d');
  const w = img.naturalWidth, h = img.naturalHeight;
  let s, dx, dy;
  if (cutBackground) {
    // l'immagine e' gia' ritagliata sulla figura: altezza testa-piedi fissa
    s = Math.min((FEET_Y - HEAD_Y) / h, STAGE_W / w);
    dx = CENTER_X - (w * s) / 2;
    dy = HEAD_Y;
  } else {
    s = Math.min(STAGE_W / w, STAGE_H / h);
    dx = (STAGE_W - w * s) / 2;
    dy = (STAGE_H - h * s) / 2;
  }
  ctx.drawImage(img, dx, dy, w * s, h * s);
  return new Promise(resolve => out.toBlob(resolve, cutBackground ? 'image/png' : 'image/jpeg', 0.9));
}
