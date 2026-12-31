// Personagens favoritas do perfil (até MAX_CHARS). Guardadas na linha especial do Hall of Fame (campo "chars").
export const MAX_CHARS = 3;

// { id, name, img, from } — só texto e URLs (nunca base64)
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
    out.push({ id, name, img, from: String(c.from || "").trim().slice(0, 80) });
    if (out.length >= MAX_CHARS) break;
  }
  return out;
}

export const addChar = (list, ch) => normalizeChars([...(list || []), ch]);
export const removeChar = (list, id) => normalizeChars((list || []).filter((c) => c.id !== id));
export function moveChar(list, from, to) {
  const a = [...(list || [])];
  if (from === to || from < 0 || to < 0 || from >= a.length || to >= a.length) return a;
  const [x] = a.splice(from, 1);
  a.splice(to, 0, x);
  return a;
}
