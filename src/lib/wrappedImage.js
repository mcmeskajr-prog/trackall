// Imagem (PNG) e vídeo curto (MP4/WebM) para partilhar, desenhados em canvas 1080×1920.
// O mesmo desenho serve os dois: t = segundos desde o início (Infinity = estado final, a imagem parada).
// Capas que não deixem ser lidas (CORS) ou falhem ficam como bloco de cor, em vez de estragar a imagem.
import { TYPE_COLORS, MONTH_PT, MONTH_EN } from "../config/constants.js";

export const W = 1080, H = 1920;
export const VIDEO_SECONDS = 5.6;
const TYPE_PT = { anime: "Anime", manga: "Manga", series: "Séries", filmes: "Filmes", jogos: "Jogos", livros: "Livros", visualnovels: "Visual Novels", manhwa: "Manhwa", lightnovels: "Light Novels", comics: "Comics" };
const TYPE_EN = { ...TYPE_PT, series: "Series", filmes: "Movies", jogos: "Games", livros: "Books" };
const FONT = "Outfit, system-ui, -apple-system, 'Segoe UI', sans-serif";
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
const num = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const clamp = (x) => Math.max(0, Math.min(1, x));
const at = (t, start, dur = 0.8) => 1 - Math.pow(1 - clamp((t - start) / dur), 3);

function loadImg(src, ms = 9000) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const im = new Image();
    if (!String(src).startsWith("data:")) im.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), ms);
    im.onload = () => { clearTimeout(timer); resolve(im); };
    im.onerror = () => { clearTimeout(timer); resolve(null); };
    im.src = src;
  });
}

const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

function cover(c, im, x, y, w, h, { r = 14, rot = 0, hue = 235, rank = 0, alpha = 1, dy = 0, sc = 1 } = {}) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.translate(x + w / 2, y + h / 2 + dy); c.rotate(rot * Math.PI / 180); c.scale(sc, sc); c.translate(-w / 2, -h / 2);
  c.shadowColor = "rgba(0,0,0,0.55)"; c.shadowBlur = 36; c.shadowOffsetY = 14;
  rr(c, 0, 0, w, h, r); c.fillStyle = hsl(hue, 30, 22); c.fill();
  c.shadowColor = "transparent";
  c.save(); rr(c, 0, 0, w, h, r); c.clip();
  if (im) {
    const k = Math.max(w / im.width, h / im.height), dw = im.width * k, dh = im.height * k;
    c.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
  c.restore();
  rr(c, 1, 1, w - 2, h - 2, r); c.lineWidth = 2; c.strokeStyle = "rgba(255,255,255,0.16)"; c.stroke();
  if (rank) {
    const s = Math.round(w * 0.17);
    rr(c, 12, 12, s * 1.15, s, 10); c.fillStyle = "rgba(0,0,0,0.65)"; c.fill();
    c.fillStyle = "#fff"; c.font = `800 ${Math.round(s * 0.62)}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(String(rank), 12 + s * 0.575, 12 + s / 2 + 2);
  }
  c.restore();
}

function text(c, t, x, y, { size = 40, weight = 700, color = "#f1f5f9", align = "left", base = "alphabetic", max, spacing, alpha = 1 } = {}) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = base;
  if (spacing !== undefined) c.letterSpacing = `${spacing}px`;
  let s = String(t);
  if (max) { while (c.measureText(s).width > max && s.length > 1) s = s.slice(0, -1); if (s !== String(t)) s = s.trimEnd() + "…"; }
  c.fillText(s, x, y);
  c.restore();
}

function background(c, hue, t) {
  const g = c.createLinearGradient(0, 0, W * 0.3, H);
  g.addColorStop(0, hsl(hue, 48, 16)); g.addColorStop(1, hsl(hue, 42, 7));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const drift = Number.isFinite(t) ? Math.sin(t * 0.9) * 90 : 0;
  const r = c.createRadialGradient(W / 2 + drift, -120, 0, W / 2 + drift, -120, 1100);
  r.addColorStop(0, hsl(hue, 75, 36, 0.95)); r.addColorStop(1, hsl(hue, 75, 36, 0));
  c.fillStyle = r; c.fillRect(0, 0, W, H);
}

function chrome(c, { hue, year, name }, t) {
  const accent = hsl(hue, 90, 80), a = at(t, 0, 0.5);
  c.save(); c.globalAlpha = a;
  rr(c, 72, 78, 56, 56, 14); c.fillStyle = accent; c.fill();
  c.restore();
  text(c, "T", 100, 108, { size: 34, weight: 900, color: "#0b0f1a", align: "center", base: "middle", alpha: a });
  text(c, `TRACKALL · WRAPPED ${year}`, 148, 116, { size: 28, weight: 800, color: accent, spacing: 5, alpha: a });
  if (name) text(c, `@${name}`, W - 72, 116, { size: 28, weight: 700, color: "rgba(241,245,249,0.7)", align: "right", alpha: a });
  text(c, `TRACKALL · ${year}`, W / 2, H - 70, { size: 24, weight: 800, color: "rgba(241,245,249,0.38)", align: "center", spacing: 5 });
}

function shine(c, t, start = 3.5, dur = 1.3) {
  const s = (t - start) / dur;
  if (!Number.isFinite(s) || s < 0 || s > 1) return;
  c.save();
  c.translate(-500 + (W + 1000) * s, 0); c.rotate(0.35);
  const g = c.createLinearGradient(0, 0, 320, 0);
  g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,0.11)"); g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(0, -400, 320, H + 800);
  c.restore();
}

// ── desenhos por variante ──
function resumo(c, d, imgs, t) {
  const { w, hue, en, types } = d;
  const accent = hsl(hue, 95, 78), T = en ? TYPE_EN : TYPE_PT, M = en ? MONTH_EN : MONTH_PT;
  text(c, Math.round(w.total * at(t, 0.15, 1.4)), 72, 440, { size: 330, weight: 900, spacing: -10 });
  text(c, en ? "titles completed" : "títulos completados", 80, 520, { size: 48, weight: 600, color: "rgba(241,245,249,0.75)", alpha: at(t, 0.6, 0.6) });
  if (w.avgRating > 0) {
    const p = at(t, 0.9, 0.8);
    text(c, (w.avgRating * p).toFixed(1), W - 72, 400, { size: 110, weight: 900, color: accent, align: "right", alpha: p });
    text(c, en ? "average" : "média", W - 72, 450, { size: 34, weight: 600, color: "rgba(241,245,249,0.6)", align: "right", alpha: p });
  }
  const n = imgs.length, mid = (n - 1) / 2, cw = 250, ch = 375, step = 170, x0 = W / 2 - cw / 2 - step * mid;
  const order = imgs.map((_, i) => i).sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid));
  const seq = [...imgs.keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  order.forEach(i => {
    const o = i - mid, p = at(t, 0.55 + seq.indexOf(i) * 0.15, 0.9);
    cover(c, imgs[i], x0 + i * step, 620 + Math.abs(o) * 22, cw, ch, { rot: o * 5, hue, alpha: p, dy: (1 - p) * 110, sc: 0.86 + 0.14 * p });
  });
  c.fillStyle = "rgba(255,255,255,0.16)"; c.fillRect(72, 1085, (W - 144) * at(t, 1.8, 0.7), 2);
  const cols = 3, cellW = (W - 144 - 2 * 40) / cols;
  types.slice(0, 6).forEach(([ty, cnt], i) => {
    const x = 72 + (i % cols) * (cellW + 40), y = 1140 + Math.floor(i / cols) * 190, p = at(t, 2.0 + i * 0.13, 0.8);
    c.fillStyle = TYPE_COLORS[ty] || accent; c.fillRect(x, y, cellW * p, 8);
    text(c, Math.round(cnt * p), x, y + 100, { size: 92, weight: 900, alpha: clamp(p * 1.6) });
    text(c, T[ty] || ty, x, y + 146, { size: 34, weight: 600, color: "rgba(241,245,249,0.68)", alpha: p });
  });
  const facts = [
    w.busiestMonth && [en ? "Top month" : "Mês top", M[w.busiestMonth.month]],
    w.streak?.days > 1 && [en ? "Streak" : "Sequência", `${w.streak.days} ${en ? "days" : "dias"}`],
    w.genres[0] && [en ? "Genre" : "Género", w.genres[0].name],
  ].filter(Boolean);
  const fw = (W - 144 - (facts.length - 1) * 24) / Math.max(1, facts.length);
  facts.forEach(([k, v], i) => {
    const x = 72 + i * (fw + 24), p = at(t, 3.1 + i * 0.15, 0.7), y = 1560 + (1 - p) * 40;
    c.save(); c.globalAlpha = p; rr(c, x, y, fw, 150, 18); c.fillStyle = "rgba(255,255,255,0.08)"; c.fill(); c.restore();
    text(c, k.toUpperCase(), x + 28, y + 54, { size: 24, weight: 800, color: "rgba(241,245,249,0.55)", spacing: 3, alpha: p });
    text(c, v, x + 28, y + 114, { size: 44, weight: 800, max: fw - 56, alpha: p });
  });
}

function top9(c, d, imgs, t) {
  const { w, hue, en } = d;
  const list = w.best.slice(0, 9);
  text(c, en ? "The best of the year" : "Os melhores do ano", 72, 270, { size: 84, weight: 900, spacing: -2, alpha: at(t, 0.1, 0.7) });
  const cw = 264, ch = 396, gx = 48, x0 = (W - (3 * cw + 2 * gx)) / 2, pitch = 470;
  list.forEach((it, i) => {
    const x = x0 + (i % 3) * (cw + gx), y = 340 + Math.floor(i / 3) * pitch, p = at(t, 0.35 + i * 0.2, 0.8);
    cover(c, imgs[i], x, y, cw, ch, { hue, rank: i + 1, alpha: p, dy: (1 - p) * 70, sc: 0.9 + 0.1 * p });
    text(c, it.title, x, y + ch + 44, { size: 28, weight: 700, max: cw, alpha: p });
  });
}

function categoria(c, d, imgs, t) {
  const { w, hue, en, cat } = d;
  const T = en ? TYPE_EN : TYPE_PT, accent = hsl(hue, 95, 78);
  const list = (w.topByType[cat] || []).slice(0, 5);
  const p0 = at(t, 0.1, 0.8);
  text(c, T[cat] || cat, 72 - (1 - p0) * 60, 360, { size: 190, weight: 900, spacing: -6, max: W - 144, alpha: p0 });
  text(c, en ? `${Math.round(w.byType[cat] * at(t, 0.3, 1))} completed` : `${Math.round(w.byType[cat] * at(t, 0.3, 1))} completados`, 80, 440, { size: 48, weight: 600, color: "rgba(241,245,249,0.75)", alpha: at(t, 0.4, 0.6) });
  list.forEach((it, i) => {
    const p = at(t, 0.7 + i * 0.3, 0.8), y = 520 + i * 250, h = 232, wd = Math.round(h * 2 / 3), sx = (1 - p) * -90;
    cover(c, imgs[i], 72 + sx, y, wd, h, { hue, rank: i + 1, alpha: p });
    text(c, it.title, 72 + wd + 40 + sx, y + h / 2 + 12, { size: i === 0 ? 54 : 46, weight: 800, max: W - 72 - wd - 40 - 220, alpha: p });
    text(c, num(Math.round(it.rating * p * 10) / 10), W - 72, y + h / 2 + 30, { size: 96, weight: 900, color: accent, align: "right", alpha: p });
  });
}

async function prepare(d) {
  const list = d.variant === "top9" ? d.w.best.slice(0, 9) : d.variant === "cat" ? (d.w.topByType[d.cat] || []).slice(0, 5) : d.w.best.slice(0, 5);
  return Promise.all(list.map(x => loadImg(x.cover)));
}

function frame(c, d, imgs, t) {
  background(c, d.hue, t);
  chrome(c, { hue: d.hue, year: d.w.year, name: d.name }, t);
  (d.variant === "top9" ? top9 : d.variant === "cat" ? categoria : resumo)(c, d, imgs, t);
  if (d.variant === "resumo" || !d.variant) shine(c, t);
}

async function fonts() { try { await document.fonts?.load?.(`900 100px Outfit`); } catch { /* fonte de reserva */ } }

// d: { variant: "resumo" | "top9" | "cat", w, en, hue, name, types, cat }
export async function renderWrappedImage(d) {
  await fonts();
  const imgs = await prepare(d);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  frame(cv.getContext("2d"), d, imgs, Infinity);
  return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}

const VIDEO_TYPES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
export const videoType = () => {
  try {
    if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) return "";
    return VIDEO_TYPES.find(t => MediaRecorder.isTypeSupported(t)) || "";
  } catch { return ""; }
};
export const videoSupported = () => !!videoType();

// Grava o desenho animado (em tempo real, ~5,6 s). Devolve { blob, ext }.
export async function renderWrappedVideo(d, onProgress) {
  const mime = videoType();
  if (!mime) throw new Error("sem suporte para vídeo");
  await fonts();
  const imgs = await prepare(d);
  const k = 2 / 3;
  const cv = document.createElement("canvas"); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  const c = cv.getContext("2d");
  const draw = (t) => { c.setTransform(k, 0, 0, k, 0, 0); frame(c, d, imgs, t); };
  draw(0);
  const stream = cv.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const done = new Promise((res, rej) => { rec.onstop = () => res(); rec.onerror = (e) => rej(e.error || new Error("gravação")); });
  rec.start(250);
  const t0 = performance.now();
  await new Promise((resolve) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      draw(Math.min(t, VIDEO_SECONDS));
      onProgress?.(Math.min(1, t / VIDEO_SECONDS));
      if (t >= VIDEO_SECONDS) resolve(); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await done;
  stream.getTracks().forEach(tr => tr.stop());
  const type = mime.split(";")[0];
  return { blob: new Blob(chunks, { type }), ext: type === "video/mp4" ? "mp4" : "webm" };
}
