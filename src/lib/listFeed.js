// ─── Listas e Tier Lists no feed (lógica pura) ───
// A cada gravação decide o que o feed dos amigos deve saber:
//   • published_at: quando a lista deixou de ser privada (é o "criou a lista" do feed);
//   • feed_at / feed_added: itens novos desde o último aviso, juntando o mesmo dia num só aviso.
// Uma lista privada nunca avisa nada.

const day = (iso) => String(iso || "").slice(0, 10);
const idsOf = (items) => new Set((items || []).map(i => i && i.id).filter(Boolean));

/** prev: linha anterior (ou null se for nova); next: { visibility, notify_feed, items }. */
export function feedPatch(prev, next, nowIso = new Date().toISOString()) {
  const vis = next.visibility || "private";
  if (vis === "private") return {};
  const patch = {};
  const wasPrivate = !prev || (prev.visibility || "private") === "private";
  if (wasPrivate) patch.published_at = nowIso;
  if (next.notify_feed === false || !prev || wasPrivate) return patch;
  const before = idsOf(prev.items);
  const added = [...idsOf(next.items)].filter(id => !before.has(id)).length;
  if (!added) return patch;
  patch.feed_added = (day(prev.feed_at) === day(nowIso) ? (prev.feed_added || 0) : 0) + added;
  patch.feed_at = nowIso;
  return patch;
}

/** Linha da Home/feed → evento, ou null se não deve aparecer. */
export function listEvent(row) {
  if (!row || (row.visibility || "private") === "private") return null;
  const kind = row.kind || (row.tiers ? "tier" : "list");
  const created = row.published_at || row.created_at;
  const items = kind === "tier"
    ? Object.values(row.tiers || {}).flat().length
    : (row.items || []).length;
  if (kind === "list" && row.feed_added > 0 && row.notify_feed !== false && row.feed_at) {
    return { type: "added", kind, at: row.feed_at, added: row.feed_added, total: items, row };
  }
  if (!created) return null;
  return { type: "created", kind, at: created, total: items, row };
}
