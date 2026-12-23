// ─── Notas privadas e reviews públicas ───
// Em memória cada item pode ter `userNote` (privada) OU `review` (partilhada com amigos), nunca as duas.
// No Supabase a nota privada NÃO vai dentro do item (os amigos leem os itens): vai para a linha especial "__notes__".
export const MAX_REVIEW = 500;
export const NOTES_ROW = "__notes__";

// Mapa { idDoItem: texto } com as notas privadas de uma biblioteca
export function notesMapOf(lib = {}) {
  const m = {};
  for (const [id, it] of Object.entries(lib)) {
    if (id.startsWith("__")) continue;
    const t = typeof it?.userNote === "string" ? it.userNote.trim() : "";
    if (t) m[id] = t;
  }
  return m;
}

// Junta as notas guardadas na linha "__notes__" aos itens (a linha tem prioridade sobre o texto antigo dentro do item)
export function mergeNotes(lib = {}, notes = {}) {
  const out = {};
  for (const [id, it] of Object.entries(lib)) {
    const n = notes && typeof notes[id] === "string" ? notes[id] : "";
    out[id] = n ? { ...it, userNote: n } : it;
  }
  return out;
}

// Ids de itens que ainda têm a nota dentro do item (formato antigo) e precisam de migração
export function legacyNoteIds(lib = {}) {
  return Object.keys(lib).filter(id => !id.startsWith("__") && typeof lib[id]?.userNote === "string" && lib[id].userNote.trim());
}

// O item tal como vai para o Supabase: sem nota privada
export function withoutPrivateNote(item) {
  if (!item || typeof item !== "object" || !("userNote" in item)) return item;
  const { userNote, ...rest } = item;
  return rest;
}

// Aplica o texto ao item: partilhado → `review`; privado → `userNote`. Nunca as duas.
export function applyNote(item, text, shared) {
  const t = String(text || "").trim().slice(0, shared ? MAX_REVIEW : 5000);
  const { userNote, review, ...rest } = item || {};
  if (!t) return rest;
  return shared ? { ...rest, review: t } : { ...rest, userNote: t };
}

export const reviewOf = (item) => (typeof item?.review === "string" ? item.review.trim() : "");

// Primeira frase/linha para citações curtas
export function reviewSnippet(text, max = 140) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[.,;:!?\s]+$/, "") + "…";
}
