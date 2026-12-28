// Imagem para partilhar (1080×1920), desenhada em canvas. Se uma capa não deixar ser lida (CORS) ou falhar,
// fica um bloco de cor no lugar dela em vez de deixar a imagem inutilizável.
import { TYPE_COLORS, MONTH_PT, MONTH_EN } from "../config/constants.js";

export const W = 1080, H = 1920;
const TYPE_PT = { anime: "Anime", manga: "Manga", series: "Séries", filmes: "Filmes", jogos: "Jogos", livros: "Livros", visualnovels: "Visual Novels", manhwa: "Manhwa", lightnovels: "Light Novels", comics: "Comics" };
const TYPE_EN = { ...TYPE_PT, series: "Series", filmes: "Movies", jogos: "Games", livros: "Books" };
const FONT = "Outfit, system-ui, -apple-system, 'Segoe UI', sans-serif";
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
const num = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

function loadImg(src, ms = 9000) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const im = new Image();
    if (!String(src).startsWith("data:")) im.crossOrigin = "anonymous";
    const t = setTimeout(() => resolve(null), ms);
    im.onload = () => { clearTimeout(t); resolve(im); };
    im.onerror = () => { clearTimeout(t); resolve(null); };
    im.src = src;
  });
}

const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

function cover(c, im, x, y, w, h, { r = 14, rot = 0, hue = 235, rank = 0 } = {}) {
  c.save();
  c.translate(x + w / 2, y + h / 2); c.rotate(rot * Math.PI / 180); c.translate(-w / 2, -h / 2);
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

function text(c, t, x, y, { size = 40, weight = 700, color = "#f1f5f9", align = "left", base = "alphabetic", max, spacing } = {}) {
  c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = base;
  if (spacing !== undefined) c.letterSpacing = `${spacing}px`;
  let s = String(t);
  if (max) { while (c.measureText(s).width > max && s.length > 1) s = s.slice(0, -1); if (s !== String(t)) s = s.trimEnd() + "…"; }
  c.fillText(s, x, y);
  if (spacing !== undefined) c.letterSpacing = "0px";
}

function background(c, hue) {
  const g = c.createLinearGradient(0, 0, W * 0.3, H);
  g.addColorStop(0, hsl(hue, 48, 16)); g.addColorStop(1, hsl(hue, 42, 7));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const r = c.createRadialGradient(W / 2, -120, 0, W / 2, -120, 1100);
  r.addColorStop(0, hsl(hue, 75, 36, 0.95)); r.addColorStop(1, hsl(hue, 75, 36, 0));
  c.fillStyle = r; c.fillRect(0, 0, W, H);
}

function chrome(c, { hue, year, name }) {
  const accent = hsl(hue, 90, 80);
  rr(c, 72, 78, 56, 56, 14); c.fillStyle = accent; c.fill();
  text(c, "T", 100, 108, { size: 34, weight: 900, color: "#0b0f1a", align: "center", base: "middle" });
  text(c, `TRACKALL · WRAPPED ${year}`, 148, 116, { size: 28, weight: 800, color: accent, spacing: 5 });
  if (name) text(c, `@${name}`, W - 72, 116, { size: 28, weight: 700, color: "rgba(241,245,249,0.7)", align: "right" });
  text(c, `TRACKALL · ${year}`, W / 2, H - 70, { size: 24, weight: 800, color: "rgba(241,245,249,0.38)", align: "center", spacing: 5 });
}

async function loadAll(list) { return Promise.all(list.map(x => loadImg(x.cover))); }

async function resumo(c, d) {
  const { w, hue, en, types, name } = d;
  const accent = hsl(hue, 95, 78), T = en ? TYPE_EN : TYPE_PT, M = en ? MONTH_EN : MONTH_PT;
  text(c, w.total, 72, 440, { size: 330, weight: 900, spacing: -10 });
  text(c, en ? "titles completed" : "títulos completados", 80, 520, { size: 48, weight: 600, color: "rgba(241,245,249,0.75)" });
  if (w.avgRating > 0) {
    text(c, w.avgRating.toFixed(1), W - 72, 400, { size: 110, weight: 900, color: accent, align: "right" });
    text(c, en ? "average" : "média", W - 72, 450, { size: 34, weight: 600, color: "rgba(241,245,249,0.6)", align: "right" });
  }
  const tops = w.best.slice(0, 5), imgs = await loadAll(tops);
  const cw = 250, ch = 375, step = 170, x0 = W / 2 - cw / 2 - step * (tops.length - 1) / 2;
  const order = tops.map((_, i) => i).sort((a, b) => Math.abs(b - (tops.length - 1) / 2) - Math.abs(a - (tops.length - 1) / 2));
  order.forEach(i => { const o = i - (tops.length - 1) / 2; cover(c, imgs[i], x0 + i * step, 620 + Math.abs(o) * 22, cw, ch, { rot: o * 5, hue }); });
  c.fillStyle = "rgba(255,255,255,0.16)"; c.fillRect(72, 1085, W - 144, 2);
  const cols = 3, cellW = (W - 144 - 2 * 40) / cols;
  types.slice(0, 6).forEach(([t, n], i) => {
    const x = 72 + (i % cols) * (cellW + 40), y = 1140 + Math.floor(i / cols) * 190;
    c.fillStyle = TYPE_COLORS[t] || accent; c.fillRect(x, y, cellW, 8);
    text(c, n, x, y + 100, { size: 92, weight: 900 });
    text(c, T[t] || t, x, y + 146, { size: 34, weight: 600, color: "rgba(241,245,249,0.68)" });
  });
  const facts = [
    w.busiestMonth && [en ? "Top month" : "Mês top", M[w.busiestMonth.month]],
    w.streak?.days > 1 && [en ? "Streak" : "Sequência", `${w.streak.days} ${en ? "days" : "dias"}`],
    w.genres[0] && [en ? "Genre" : "Género", w.genres[0].name],
  ].filter(Boolean);
  const fw = (W - 144 - (facts.length - 1) * 24) / Math.max(1, facts.length);
  facts.forEach(([k, v], i) => {
    const x = 72 + i * (fw + 24);
    rr(c, x, 1560, fw, 150, 18); c.fillStyle = "rgba(255,255,255,0.08)"; c.fill();
    text(c, k.toUpperCase(), x + 28, 1614, { size: 24, weight: 800, color: "rgba(241,245,249,0.55)", spacing: 3 });
    text(c, v, x + 28, 1674, { size: 44, weight: 800, max: fw - 56 });
  });
}

async function top9(c, d) {
  const { w, hue, en } = d;
  const list = w.best.slice(0, 9), imgs = await loadAll(list);
  text(c, en ? "The best of the year" : "Os melhores do ano", 72, 270, { size: 84, weight: 900, spacing: -2 });
  const cw = 264, ch = 396, gx = 48, x0 = (W - (3 * cw + 2 * gx)) / 2, pitch = 470;
  list.forEach((it, i) => {
    const x = x0 + (i % 3) * (cw + gx), y = 340 + Math.floor(i / 3) * pitch;
    cover(c, imgs[i], x, y, cw, ch, { hue, rank: i + 1 });
    text(c, it.title, x, y + ch + 44, { size: 28, weight: 700, max: cw });
  });
}

async function categoria(c, d) {
  const { w, hue, en, cat } = d;
  const T = en ? TYPE_EN : TYPE_PT, accent = hsl(hue, 95, 78);
  const list = (w.topByType[cat] || []).slice(0, 5), imgs = await loadAll(list);
  text(c, T[cat] || cat, 72, 360, { size: 190, weight: 900, spacing: -6, max: W - 144 });
  text(c, en ? `${w.byType[cat]} completed` : `${w.byType[cat]} completados`, 80, 440, { size: 48, weight: 600, color: "rgba(241,245,249,0.75)" });
  list.forEach((it, i) => {
    const y = 520 + i * 250, h = i === 0 ? 232 : 232, wd = Math.round(h * 2 / 3);
    cover(c, imgs[i], 72, y, wd, h, { hue, rank: i + 1 });
    text(c, it.title, 72 + wd + 40, y + h / 2 + 12, { size: i === 0 ? 54 : 46, weight: 800, max: W - 72 - wd - 40 - 220 });
    text(c, num(it.rating), W - 72, y + h / 2 + 30, { size: 96, weight: 900, color: accent, align: "right" });
  });
}

// d: { variant: "resumo" | "top9" | "cat", w, en, hue, name, types, cat }
export async function renderWrappedImage(d) {
  try { await document.fonts?.load?.(`900 100px Outfit`); } catch { /* usa a fonte de reserva */ }
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  background(c, d.hue);
  chrome(c, { hue: d.hue, year: d.w.year, name: d.name });
  if (d.variant === "top9") await top9(c, d); else if (d.variant === "cat") await categoria(c, d); else await resumo(c, d);
  return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}
