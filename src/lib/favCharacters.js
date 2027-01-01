// Personagens favoritas do perfil (até MAX_CHARS). Guardadas na linha especial do Hall of Fame (campo "chars").
export const MAX_CHARS = 3;

// { id, name, img, from, mediaId?, mediaType? } — só texto e URLs (nunca base64). mediaId/mediaType: obra de onde vem (abre ao clicar)
export function normalizeChars(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const c of list) {
    if (!c || typeof c !== "object") continue;
    const name = String(c.name || "").trim().slice(0, 80);
    if (!name) continue;
    const img = typeof c.img === "string" && !c.img.startsWith("data:") ? c.img : "";
    const id = String(c.id || `${name}|${img}`);
    if (seen.has(id)) continue;
    seen.add(id);
    const ch = { id, name, img, from: String(c.from || "").trim().slice(0, 80) };
    const mediaId = typeof c.mediaId === "string" || typeof c.mediaId === "number" ? String(c.mediaId).slice(0, 80) : "";
    if (mediaId) {
      ch.mediaId = mediaId; ch.mediaType = String(c.mediaType || "").slice(0, 20) || "anime";
      const mc = typeof c.mediaCover === "string" && !c.mediaCover.startsWith("data:") ? c.mediaCover : "";
      if (mc) ch.mediaCover = mc;
    }
    const medias = (Array.isArray(c.medias) ? c.medias : []).filter((m) => m && m.id).slice(0, 4)
      .map((m) => ({ id: String(m.id).slice(0, 80), type: String(m.type || "anime").slice(0, 20), title: String(m.title || "").slice(0, 80), cover: typeof m.cover === "string" && !m.cover.startsWith("data:") ? m.cover : "" }));
    if (medias.length > 1) ch.medias = medias;
    const fit = cleanFit(c.fit);
    if (fit) ch.fit = fit;
    out.push(ch);
    if (out.length >= MAX_CHARS) break;
  }
  return out;
}

// Item a abrir quando se clica numa personagem: o da tua biblioteca, se lá estiver; senão a ficha da obra pelo id.
export function charMediaItem(c, library, findEntry) {
  if (!c || !c.mediaId) return null;
  // uma personagem pode estar em várias obras (anime e mangá): abre a que tens na biblioteca, senão a principal
  const cands = c.medias?.length ? c.medias : [{ id: c.mediaId, type: c.mediaType, title: c.from, cover: c.mediaCover }];
  if (library && findEntry) {
    for (const m of cands) { const hit = findEntry(library, m.id, m.type)?.item; if (hit) return hit; }
  }
  const m = cands[0];
  return { id: m.id, title: m.title || c.from || c.name, type: m.type || "anime", cover: m.cover || c.mediaCover || "" };
}

// Enquadramento da imagem: zoom 1–3 e posição 0–100 (%). Sem ajuste (1, 50, 50) não se guarda nada.
export function cleanFit(f) {
  if (!f || typeof f !== "object") return null;
  const n = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const z = Math.round(n(f.z, 1, 3, 1) * 100) / 100, x = Math.round(n(f.x, 0, 100, 50)), y = Math.round(n(f.y, 0, 100, 50));
  return z === 1 && x === 50 && y === 50 ? null : { z, x, y };
}
export const setCharFit = (list, id, fit) => normalizeChars((list || []).map((c) => (c.id === id ? { ...c, fit } : c)));
export const fitStyle = (fit) => (fit ? { objectPosition: `${fit.x}% ${fit.y}%`, transform: `scale(${fit.z})`, transformOrigin: `${fit.x}% ${fit.y}%` } : null);

export const addChar = (list, ch) => normalizeChars([...(list || []), ch]);
export const removeChar = (list, id) => normalizeChars((list || []).filter((c) => c.id !== id));
export function moveChar(list, from, to) {
  const a = [...(list || [])];
  if (from === to || from < 0 || to < 0 || from >= a.length || to >= a.length) return a;
  const [x] = a.splice(from, 1);
  a.splice(to, 0, x);
  return a;
}
