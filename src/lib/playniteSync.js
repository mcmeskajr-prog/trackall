// ─── Track automático: Playnite (lógica pura, sem rede) ───
// A extensão do Playnite (no PC) envia um evento por jogo quando o abres/fechas. Cada evento:
//   { playniteId, name, folderName?, kind: "game"|"vn", steamAppId?, vndbId?, platform?, year?, description?, genres?[],
//     coverUrl?, totalSeconds, lastPlayedAt? }
// Regras: o tempo serve só para decidir o estado (nunca é mostrado); nunca baixa estado; não toca em nota/favoritos/HoF;
// o que apagaste não volta; correspondência duvidosa vai para a fila.
import { findLibraryEntry } from "./mediaIds";
import { STATUS_RANK } from "./autoTrack";

export const MIN_PLAY_SECONDS = 20 * 60; // abaixo disto o jogo fica «Planejado»; a partir daqui, «Assistindo»
const TYPE = { game: "jogos", vn: "visualnovels" };

const normTitle = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Id do item na biblioteca: VNDB e Steam usam os esquemas da app; o resto fica com o id do Playnite.
export function playniteItemId(ev) {
  if (ev.kind === "vn" && ev.vndbId) return `vndb-${String(ev.vndbId).replace(/^v/i, "v")}`.toLowerCase();
  if (ev.steamAppId) return `steam-${ev.steamAppId}`;
  return `pn-${ev.playniteId}`;
}

export function planPlayniteSync(events, library, state = {}, opts = {}) {
  const { now = Date.now(), minSeconds = MIN_PLAY_SECONDS } = opts;
  const seen = { ...(state.pnSeen || {}) }, links = state.links || {}, ignored = state.ignored || {};
  const changes = [], queue = [];
  const idx = new Map();
  for (const [key, it] of Object.entries(library || {})) {
    if (key.startsWith("__") || !it) continue;
    for (const t of [it.title, it.titleEn]) {
      const n = normTitle(t); if (!n) continue;
      const k = `${it.type || ""}|${n}`;
      if (!idx.has(k)) idx.set(k, new Set());
      idx.get(k).add(key);
    }
  }
  const planned = new Set(); // evita duas entradas para o mesmo jogo no mesmo lote
  for (const ev of events || []) {
    if (!ev || !ev.playniteId || !ev.name) continue;
    const type = TYPE[ev.kind] || "jogos";
    const pk = `pn:${ev.playniteId}`;
    if (ignored[pk]) continue;
    const id = playniteItemId(ev);
    const want = (ev.totalSeconds || 0) >= minSeconds ? "assistindo" : "planejado";
    let hit = library[links[pk]] ? { key: links[pk], item: library[links[pk]] } : findLibraryEntry(library, id, type);
    if (!hit) {
      const cands = new Set();
      for (const t of [ev.name, ev.folderName]) { const n = normTitle(t); if (n) (idx.get(`${type}|${n}`) || []).forEach(k => cands.add(k)); }
      if (cands.size > 1) { queue.push({ reason: "ambiguous", remoteId: pk, title: ev.name, candidates: [...cands] }); continue; }
      if (cands.size === 1) { const key = [...cands][0]; hit = { key, item: library[key] }; }
    }
    if (!hit) {
      if (seen[pk] !== undefined || planned.has(id)) continue; // já foi adicionado antes e apagaste → respeita
      planned.add(id); seen[pk] = want;
      changes.push({ kind: "add", id, item: {
        id, type, title: ev.name, cover: ev.coverUrl || "", year: ev.year ? String(ev.year) : "", synopsis: String(ev.description || "").slice(0, 400),
        genres: (ev.genres || []).slice(0, 4), platforms: ev.platform || "", source: "Playnite", ...(ev.steamAppId ? { steamAppId: String(ev.steamAppId) } : {}),
        userStatus: want, userRating: 0, addedAt: now, playSeconds: ev.totalSeconds || 0,
      } });
      continue;
    }
    seen[pk] = want;
    const cur = hit.item?.userStatus;
    const upgrade = (STATUS_RANK[want] ?? -1) > (STATUS_RANK[cur] ?? -1);
    if (upgrade) changes.push({ kind: "status", id: hit.key, from: cur || null, to: want });
    // só dados escondidos: tempo jogado e, se faltar, o Steam App ID (para os detalhes da Steam)
    const patch = {};
    if (!upgrade && (ev.totalSeconds || 0) > (hit.item?.playSeconds || 0)) patch.playSeconds = ev.totalSeconds;
    if (ev.steamAppId && !hit.item?.steamAppId) patch.steamAppId = String(ev.steamAppId);
    if (Object.keys(patch).length) changes.push({ kind: "meta", id: hit.key, patch });
  }
  return { changes, queue, nextState: { ...state, pnSeen: seen } };
}
