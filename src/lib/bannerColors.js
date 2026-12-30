// ─── Banner do perfil (telemóvel): estilo guardado no próprio URL + cores automáticas ───
// O estilo (cor, mistura, escurecer ao descer, brilho) vai como "fragmento" do URL do banner:
//   https://…/banner-123.jpg#tc=ff6a3d&mx=70&dk=55&br=100
// Assim não é preciso nenhuma coluna nova na BD e os amigos recebem tudo com o perfil.
import { useEffect, useState } from "react";

export const DEFAULT_BANNER_STYLE = { c: "", m: 70, d: 55, b: 100, a: 1, g: 1, fx: 50, fy: 50, z: 100 }; // c "" = automático; a 1 = a cor do banner passa a ser o destaque do perfil

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Altura do banner à escolha de cada pessoa (px): ph no PC, mh no telemóvel. Sem valor = a de sempre (156 no PC, 184 no telemóvel).
export const BANNER_H = {
  pc: { def: 156, min: 100, max: 400, marks: [["Baixo", "Low", 110], ["Médio", "Medium", 156], ["Alto", "High", 210], ["Muito alto", "Very high", 300], ["Máximo", "Max", 390]] },
  mobile: { def: 184, min: 100, max: 260, marks: [["Baixo", "Low", 120], ["Médio", "Medium", 184], ["Alto", "High", 230]] },
};
// Largura da parte nítida no modo Esbater (% do banner): a escolhida (ew) ou a de cada aparelho
export const esbaterWidth = (style, device = "pc") => { const v = Number(style?.ew); return Number.isFinite(v) && style?.ew != null ? clamp(Math.round(v), 30, 95) : device === "mobile" ? 72 : 62; };
export const bannerHeight = (style, device = "pc") => {
  const c = device === "mobile" ? BANNER_H.mobile : BANNER_H.pc;
  const v = device === "mobile" ? style?.mh : style?.ph;
  return v == null || !Number.isFinite(Number(v)) ? c.def : clamp(Math.round(Number(v)), c.min, c.max);
};
// A altura guardada (px) vale para esta largura de referência; o banner mantém essa proporção em qualquer ecrã/zoom (aspect-ratio),
// por isso o enquadramento da imagem é o mesmo em todo o lado. Limites para não ficar minúsculo nem enorme.
export const BANNER_REF_W = { pc: 1500, mobile: 390 };
export const bannerBox = (style, device = "pc") => {
  const h = bannerHeight(style, device), mob = device === "mobile";
  return { width: "100%", aspectRatio: `${BANNER_REF_W[mob ? "mobile" : "pc"]} / ${h}`, minHeight: Math.min(h, mob ? 120 : 110), maxHeight: Math.round(h * 1.5) };
};
const isHex = (s) => /^[0-9a-f]{6}$/i.test(s || "");

export function splitBanner(str) {
  if (!str || typeof str !== "string") return { url: "", style: { ...DEFAULT_BANNER_STYLE } };
  const i = [str.indexOf("#tc="), str.indexOf("#mx=")].filter((x) => x >= 0).sort((a, b) => a - b)[0] ?? -1;
  if (i < 0 || str.startsWith("data:")) return { url: str, style: { ...DEFAULT_BANNER_STYLE } };
  const url = str.slice(0, i);
  const q = new URLSearchParams(str.slice(i + 1));
  const num = (k, def, a, b) => { const v = Number(q.get(k)); return q.has(k) && Number.isFinite(v) ? clamp(v, a, b) : def; };
  const tc = (q.get("tc") || "").replace("#", "");
  return { url, style: { c: isHex(tc) ? tc.toLowerCase() : "", m: num("mx", 70, 0, 100), d: num("dk", 55, 0, 100), b: num("br", 100, 60, 140), a: q.get("ac") === "0" ? 0 : 1, g: q.get("bg") === "0" ? 0 : 1, fx: num("fx", 50, 0, 100), fy: num("fy", 50, 0, 100), z: num("zm", 100, 100, 250), ...(q.get("hp") === "1" ? { hpc: true } : {}), ...(q.get("es") === "1" ? { es: 1 } : {}), ...(q.has("ew") ? { ew: num("ew", 62, 30, 95) } : {}), ...(q.has("ph") ? { ph: num("ph", BANNER_H.pc.def, BANNER_H.pc.min, BANNER_H.pc.max) } : {}), ...(q.has("mh") ? { mh: num("mh", BANNER_H.mobile.def, BANNER_H.mobile.min, BANNER_H.mobile.max) } : {}), ...(q.has("mfx") || q.has("mfy") || q.has("mzm") ? { mfx: num("mfx", 50, 0, 100), mfy: num("mfy", 50, 0, 100), mz: num("mzm", 100, 100, 250) } : {}) } };
}

// Primeiro banner (ou banner depois de removido): o fundo só passa a seguir o banner («Automático») se já estava no automático
// (sem wallpaper e com o fundo igual ao tom da cor de destaque). Com «Cor» ou wallpaper escolhidos, o fundo fica como está (bg=0).
export function styleForNewBanner(style, { hadBanner, bgColor, bgImage, accent } = {}) {
  if (hadBanner) return style;
  const auto = !bgImage && String(bgColor || "").toLowerCase() === String(tintFromAccent(accent).bg).toLowerCase();
  return auto ? style : { ...style, g: 0 };
}

export function joinBanner(url, style) {
  if (!url) return "";
  if (url.startsWith("data:")) return url; // base64 não leva fragmento (o upload tenta sempre devolver URL)
  const s = { ...DEFAULT_BANNER_STYLE, ...(style || {}) };
  const isDefault = !s.c && s.m === 70 && s.d === 55 && s.b === 100 && s.a !== 0 && s.g !== 0 && s.fx === 50 && s.fy === 50 && s.z === 100 && s.mfx == null && !s.hpc && !s.es && s.ew == null && bannerHeight(s, "pc") === BANNER_H.pc.def && bannerHeight(s, "mobile") === BANNER_H.mobile.def;
  if (isDefault) return url;
  const p = [];
  if (s.c) p.push(`tc=${s.c.replace("#", "")}`);
  p.push(`mx=${Math.round(s.m)}`, `dk=${Math.round(s.d)}`, `br=${Math.round(s.b)}`);
  if (s.a === 0) p.push("ac=0");
  if (s.g === 0) p.push("bg=0");
  if (s.fx !== 50 || s.fy !== 50) p.push(`fx=${Math.round(s.fx)}`, `fy=${Math.round(s.fy)}`);
  if (s.z !== 100) p.push(`zm=${Math.round(s.z)}`);
  if (s.hpc) p.push("hp=1"); // banner escondido no PC
  if (s.ew != null) p.push(`ew=${Math.round(s.ew)}`); // largura da parte nítida no modo Esbater (%)
  if (s.es) p.push("es=1"); // modo «Esbater»: imagem nítida ao centro e o resto desfocado
  if (s.ph != null && bannerHeight(s, "pc") !== BANNER_H.pc.def) p.push(`ph=${bannerHeight(s, "pc")}`);
  if (s.mh != null && bannerHeight(s, "mobile") !== BANNER_H.mobile.def) p.push(`mh=${bannerHeight(s, "mobile")}`);
  if (s.mfx != null) p.push(`mfx=${Math.round(s.mfx)}`, `mfy=${Math.round(s.mfy ?? 50)}`, `mzm=${Math.round(s.mz ?? 100)}`); // enquadramento próprio do telemóvel
  return `${url}#${p.join("&")}`;
}

// ── Conversões de cor ──
// Fundo e painel escuros com o tom da cor de destaque (usado quando há wallpaper por baixo)
export function tintFromAccent(hex) { const [h, s0] = rgbToHsl(...(hexToRgb(hex) || [90, 90, 90])); return { bg: `#${hslToHex(h, Math.min(0.45, 0.2 + s0 * 0.3), 0.065)}`, panel: `#${hslToHex(h, Math.min(0.4, 0.15 + s0 * 0.25), 0.095)}` }; }
// Painel a partir da cor de FUNDO escolhida (mesmo tom, só um pouco mais claro/escuro): a cor de destaque não entra
export function panelFromBg(hex) { const [h, s, l] = rgbToHsl(...(hexToRgb(hex) || [13, 17, 23])); return `#${hslToHex(h, Math.min(0.5, s * 0.85), l > 0.5 ? Math.max(0, l - 0.04) : Math.min(0.9, l + 0.04))}`; }
export function hexToRgb(hex) { const h = hex.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  }
  return [h, s, l];
}
export function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return [f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const hexHsl = (hex) => rgbToHsl(...hexToRgb(hex));

// ── Extração de cores (canvas pequeno, cache por URL) ──
const _cache = new Map();
export function extractPalette(url) {
  if (!url) return Promise.resolve(null);
  if (_cache.has(url)) return _cache.get(url);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const W = 48, H = Math.max(8, Math.round(48 * img.height / img.width));
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, W, H);
        const px = ctx.getImageData(0, 0, W, H).data;
        const buckets = new Map();
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 200) continue;
          const [h, s, l] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
          const key = (Math.round(h / 15) % 24) + (s < 0.15 ? 100 : 0);
          const b = buckets.get(key) || { n: 0, h: 0, s: 0, l: 0, sx: 0, sy: 0 };
          b.n++; b.s += s; b.l += l; b.sx += Math.cos(h * Math.PI / 180); b.sy += Math.sin(h * Math.PI / 180);
          buckets.set(key, b);
        }
        const total = [...buckets.values()].reduce((a, b) => a + b.n, 0);
        const list = [...buckets.values()].map((b) => ({ n: b.n, s: b.s / b.n, l: b.l / b.n, h: (Math.atan2(b.sy, b.sx) * 180 / Math.PI + 360) % 360 }));
        if (!list.length) return resolve(null);
        // Preto/branco (ou quase): poucos pixéis com cor a sério → não inventar uma cor
        const colourful = list.filter((b) => b.s > 0.28 && b.l > 0.12 && b.l < 0.9).reduce((a, b) => a + b.n, 0) / total;
        const neutral = colourful < 0.08;
        const score = (b) => b.n * (0.4 + b.s) * (b.l > 0.08 && b.l < 0.92 ? 1 : 0.3);
        const dom = [...list].sort((a, b) => score(b) - score(a))[0];
        const vib = [...list].sort((a, b) => (b.s * Math.min(b.l, 1 - b.l) * Math.sqrt(b.n)) - (a.s * Math.min(a.l, 1 - a.l) * Math.sqrt(a.n)))[0];
        const sat = (b) => neutral ? Math.min(0.08, b.s) : Math.max(0.25, Math.min(0.9, b.s));
        const pal = neutral ? [
          { id: "dom", hex: hslToHex(dom.h, sat(dom), 0.55) },
          { id: "vib", hex: hslToHex(dom.h, sat(dom), 0.75) },
          { id: "mut", hex: hslToHex(dom.h, sat(dom), 0.38) },
          { id: "drk", hex: hslToHex(dom.h, sat(dom), 0.2) },
          { id: "dkk", hex: hslToHex(dom.h, sat(dom), 0.1) },
        ] : [
          { id: "dom", hex: hslToHex(dom.h, sat(dom), clamp(dom.l, 0.3, 0.55)) },
          { id: "vib", hex: hslToHex(vib.h, Math.max(0.55, sat(vib)), 0.5) },
          { id: "mut", hex: hslToHex(dom.h, Math.min(0.3, dom.s), 0.38) },
          { id: "drk", hex: hslToHex(dom.h, sat(dom) * 0.8, 0.2) },
          { id: "dkk", hex: hslToHex(dom.h, sat(dom) * 0.6, 0.1) },
        ];
        pal.neutral = neutral;
        resolve(pal);
      } catch { resolve(null); } // canvas "tainted" (sem CORS) → sem cores automáticas
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  _cache.set(url, p);
  return p;
}

export function useBannerPalette(url) {
  const [pal, setPal] = useState(null);
  useEffect(() => {
    let alive = true;
    setPal(null);
    if (url) extractPalette(url).then((p) => { if (alive) setPal(p); });
    return () => { alive = false; };
  }, [url]);
  return pal;
}

// Cor base escolhida: a do estilo, senão a dominante, senão o acento
export function baseColor(style, palette, accent) {
  if (style?.c && isHex(style.c)) return style.c;
  if (palette?.[0]) return palette[0].hex;
  const a = (accent || "#f97316").replace("#", "");
  return isHex(a) ? a : "f97316";
}

// Fundo em gradiente que se dissolve no fundo real da página (sem bordas).
// m = intensidade (0-100), d = escurecer ao descer (0-100). Tons escuros e pouco saturados para casar com a UI.
export function backdropCss(baseHex, style, darkMode) {
  const [h, s, l] = hexHsl(baseHex);
  const m = clamp(style?.m ?? 70, 0, 100) / 100, d = clamp(style?.d ?? 55, 0, 100) / 100;
  const sat = s < 0.12 ? s : clamp(s, 0.18, 0.5);
  const top = darkMode ? clamp(l * 0.62, 0.15, 0.27) : clamp(0.9 - (0.5 - l) * 0.3, 0.8, 0.9);
  const low = darkMode ? top + (0.06 - top) * d : top + (0.98 - top) * d;
  const c1 = hslToHex(h, sat, top), c2 = hslToHex(h, sat * 0.8, low);
  const al = (x, k) => `#${x}${Math.round(clamp(k, 0, 1) * 255).toString(16).padStart(2, "0")}`;
  return `linear-gradient(180deg, ${al(c1, m)} 0%, ${al(c1, m * 0.92)} 22%, ${al(c2, m * 0.7)} 50%, ${al(c2, m * 0.3)} 78%, ${al(c2, 0)} 100%)`;
}

// Fundo OPACO da página inteira (substitui o fundo do tema enquanto o perfil com banner está aberto)
export function pageTintCss(baseHex, style, darkMode) {
  const [h, s] = hexHsl(baseHex);
  const m = clamp(style?.m ?? 70, 0, 100) / 100, d = clamp(style?.d ?? 55, 0, 100) / 100;
  const sat = (s < 0.12 ? s : clamp(s, 0.25, 0.65)) * (0.45 + 0.55 * m);
  const top = darkMode ? 0.05 + 0.17 * m : 0.97 - 0.1 * m;
  const low = darkMode ? top + (0.03 - top) * d : top + (0.995 - top) * d;
  return `linear-gradient(180deg, #${hslToHex(h, sat, top)} 0px, #${hslToHex(h, sat * 0.85, low)} 900px, #${hslToHex(h, sat * 0.85, low)} 100%)`;
}

// Enquadramento do banner: o ponto focal (fx, fy em %) e o zoom (z em %). O telemóvel pode ter o seu (mfx, mfy, mz); sem eles usa o do PC.
export const bannerFit = (style, device = "pc") => {
  const own = device === "mobile" && style?.mfx != null;
  const fx = clamp((own ? style.mfx : style?.fx) ?? 50, 0, 100), fy = clamp((own ? style.mfy : style?.fy) ?? 50, 0, 100), z = clamp((own ? style.mz : style?.z) ?? 100, 100, 250);
  return { objectPosition: `${fx}% ${fy}%`, ...(z > 100 ? { transform: `scale(${z / 100})`, transformOrigin: `${fx}% ${fy}%` } : {}) };
};
export const bannerFilter = (style) => { const b = clamp(style?.b ?? 100, 60, 140); return b === 100 ? undefined : `brightness(${b / 100})`; };

// Cor de destaque tirada do banner (viva e legível sobre fundo escuro); null = usar a do tema
export function bannerAccentHex(style, palette) {
  if (style?.a === 0) return null;
  const hex = style?.c && isHex(style.c) ? style.c : palette?.[0]?.hex;
  if (!hex) return null;
  const [h, s, l] = hexHsl(hex);
  if (s < 0.12) {
    // Cinzento: só conta se foi escolhido de propósito; em automático mantém a cor do tema
    if (!(style?.c && isHex(style.c))) return null;
    return `#${hslToHex(h, s, clamp(l, 0.6, 0.72))}`;
  }
  return `#${hslToHex(h, clamp(s, 0.5, 0.85), clamp(l, 0.58, 0.68))}`;
}
export function useBannerAccent(banner, enabled = true) {
  const { url, style } = splitBanner(banner);
  const pal = useBannerPalette(enabled ? url : "");
  return enabled && url ? bannerAccentHex(style, pal) : null;
}

// Fundo vivo da app: do tom da cor de destaque (em cima) até ao fundo base (cerca de 700 px abaixo).
// Fica um degradê curto e suave, por isso o resto da app respira com a mesma cor do perfil.
export function appBgPaint(bgHex, accentHex, darkMode) {
  const a = String(accentHex || "").replace("#", "");
  if (!isHex(a)) return "none";
  const [h, s] = hexHsl(a);
  const sat = s < 0.1 ? s : clamp(s * 0.8, 0.3, 0.6);
  const top = darkMode ? hslToHex(h, sat, 0.17) : hslToHex(h, clamp(sat, 0.3, 0.7), 0.9);
  return `linear-gradient(180deg, #${top} 0px, ${bgHex} 720px)`;
}
