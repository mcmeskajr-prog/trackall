// ─── Track automático — núcleo do Worker (sem Cloudflare; `fetchFn` é injetável para testes) ───
import { mapAniListLists, ANILIST_QUERY } from "../../src/lib/anilistMap.js";
import { planAniListSync, applyChanges } from "../../src/lib/autoTrack.js";
import { planPlayniteSync, playniteItemId } from "../../src/lib/playniteSync.js";

export const STATE_ID = "__autotrack__";
const LOG_MAX = 200;
const UA = "TrackAll/1.0 (+https://trackall-green.vercel.app)"; // o AniList recusa (403) pedidos sem User-Agent vindos de servidores

const sbFetch = (env, fetchFn, path, init = {}) => fetchFn(`${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${path}`, {
  ...init,
  // As chaves novas (sb_secret_…) não são JWT: vão só no "apikey". As antigas (service_role, JWT) também precisam do Authorization.
  headers: { apikey: env.SUPABASE_SERVICE_KEY, ...(String(env.SUPABASE_SERVICE_KEY).startsWith("sb_") ? {} : { Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` }), "Content-Type": "application/json", ...(init.headers || {}) },
});

// Lê TODAS as linhas do utilizador (a API devolve no máximo 1000 por pedido).
async function loadRows(env, fetchFn, userId) {
  const rows = [];
  for (let from = 0; from < 20000; from += 1000) {
    const r = await sbFetch(env, fetchFn, `library?user_id=eq.${userId}&select=media_id,data`, { headers: { Range: `${from}-${from + 999}`, "Range-Unit": "items" } });
    if (!r.ok) throw new Error(`Supabase leitura falhou (${r.status})`);
    const page = await r.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

async function fetchAniList(user, types, fetchFn) {
  const all = [];
  for (const t of types) {
    for (let chunk = 1; chunk <= 12; chunk++) {
      const r = await fetchFn("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA }, body: JSON.stringify({ query: ANILIST_QUERY, variables: { u: user, t, c: chunk } }) });
      if (!r.ok) throw new Error(`AniList respondeu ${r.status}: ${(await r.text().catch(() => "")).slice(0, 160)}`);
      const col = (await r.json())?.data?.MediaListCollection;
      if (!col) throw new Error("AniList não devolveu a lista");
      all.push(...mapAniListLists(col.lists, { kinds: true }));
      if (!col.hasNextChunk) break;
    }
  }
  return all;
}

// Corre uma sincronização. Só escreve se apply === true. O utilizador vem SEMPRE da configuração, nunca do pedido.
export async function runSync(env, { apply = false, now = Date.now() } = {}, fetchFn = fetch) {
  const userId = env.AUTOTRACK_USER_ID, aniUser = env.ANILIST_USER;
  if (!userId || !aniUser || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) throw new Error("Configuração em falta (AUTOTRACK_USER_ID, ANILIST_USER, SUPABASE_URL, SUPABASE_SERVICE_KEY)");
  const types = (env.AUTOTRACK_TYPES || "manga,manhwa,lightnovels").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const rows = await loadRows(env, fetchFn, userId);
  const library = {}; let state = {};
  for (const r of rows) {
    if (r.media_id === STATE_ID) state = r.data || {};
    else if (!r.media_id.startsWith("__") && r.data) library[r.media_id] = { ...r.data, id: r.media_id };
  }
  if (state.enabled === false) return { applied: false, skipped: "desligado", remoteCount: 0, adds: 0, statusChanges: 0, queue: (state.queue || []).length, preview: [], queuePreview: [] };
  // tipos da app → tipos do AniList (manhwa e light novels vêm da lista MANGA)
  const aniTypes = [...new Set(types.map(t => (t === "anime" ? "ANIME" : "MANGA")))];
  const remote = await fetchAniList(aniUser, aniTypes, fetchFn);
  const { changes, queue, nextState } = planAniListSync(remote, library, state, { now, types, maxAdds: Number(env.AUTOTRACK_MAX_ADDS) || 50 });
  const after = applyChanges(library, changes);
  const title = (id) => (after[id]?.title || library[id]?.title || id);
  const logNew = changes.filter(c => c.kind !== "meta").map(c => ({ at: now, kind: c.kind, id: c.id, title: title(c.id), from: c.from ?? null, to: c.kind === "add" ? c.item.userStatus : c.to, ...(c.completedAt ? { completedAt: c.completedAt } : {}) }));
  const summary = { applied: false, remoteCount: remote.length, adds: changes.filter(c => c.kind === "add").length, statusChanges: changes.filter(c => c.kind === "status").length, queue: queue.length, preview: logNew.slice(0, 30), queuePreview: queue.slice(0, 10) };
  if (!apply) return summary;

  const stamp = new Date(now).toISOString();
  const rowsOut = [...new Set(changes.map(c => c.id))].map(id => ({ user_id: userId, media_id: id, data: after[id], updated_at: stamp })); // uma linha por obra (o upsert recusa repetidas)
  rowsOut.push({ user_id: userId, media_id: STATE_ID, updated_at: stamp, data: { ...nextState, lastRun: now, queue: [...(state.queue || []).filter(q => String(q.remoteId).startsWith("pn:")), ...queue], log: [...(state.log || []), ...logNew].slice(-LOG_MAX) } });
  const r = await sbFetch(env, fetchFn, "library?on_conflict=user_id,media_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rowsOut) });
  if (!r.ok) throw new Error(`Supabase escrita falhou (${r.status}): ${(await r.text()).slice(0, 200)}`);
  return { ...summary, applied: true };
}

const sha1Hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", bytes))].map(b => b.toString(16).padStart(2, "0")).join("");
const b64ToBytes = (b64) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

// Envia a capa (JPEG pequeno, em base64) para o Storage e devolve o URL curto. Nunca guardamos base64 na base de dados.
async function uploadCover(env, fetchFn, userId, b64) {
  const bytes = b64ToBytes(b64);
  if (bytes.length > 400 * 1024) throw new Error("capa demasiado grande");
  const path = `${userId}/img-${await sha1Hex(bytes)}.jpg`;
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const r = await fetchFn(`${base}/storage/v1/object/profile-images/${path}`, { method: "POST", body: bytes, headers: { apikey: env.SUPABASE_SERVICE_KEY, ...(String(env.SUPABASE_SERVICE_KEY).startsWith("sb_") ? {} : { Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` }), "Content-Type": "image/jpeg", "x-upsert": "true" } });
  if (!r.ok) throw new Error(`upload da capa falhou (${r.status})`);
  return `${base}/storage/v1/object/public/profile-images/${path}`;
}

// Recebe eventos da extensão do Playnite e aplica-os (só escreve se apply === true).
export async function runPlaynite(env, events, { apply = false, now = Date.now() } = {}, fetchFn = fetch) {
  const userId = env.AUTOTRACK_USER_ID;
  if (!userId || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) throw new Error("Configuração em falta (AUTOTRACK_USER_ID, SUPABASE_URL, SUPABASE_SERVICE_KEY)");
  if (!Array.isArray(events) || events.length === 0 || events.length > 200) throw new Error("eventos inválidos (1 a 200)");
  const rows = await loadRows(env, fetchFn, userId);
  const library = {}; let state = {};
  for (const r of rows) {
    if (r.media_id === STATE_ID) state = r.data || {};
    else if (!r.media_id.startsWith("__") && r.data) library[r.media_id] = { ...r.data, id: r.media_id };
  }
  if (state.enabled === false) return { applied: false, skipped: "desligado", adds: 0, statusChanges: 0, queue: 0, preview: [] };
  const { changes, queue, nextState } = planPlayniteSync(events, library, state, { now });
  // capas só para jogos novos
  if (apply) {
    for (const c of changes) {
      if (c.kind !== "add") continue;
      const ev = events.find(e => playniteItemId(e) === c.id && e.coverB64);
      if (ev) { try { c.item.cover = await uploadCover(env, fetchFn, userId, ev.coverB64); } catch (e) { console.error("capa:", e.message); } }
    }
  }
  const after = applyChanges(library, changes);
  const logNew = changes.filter(c => c.kind !== "meta").map(c => ({ at: now, kind: c.kind, id: c.id, title: after[c.id]?.title || c.id, from: c.from ?? null, to: c.kind === "add" ? c.item.userStatus : c.to }));
  const batchKeys = new Set(events.map(e => `pn:${e.playniteId}`));
  const newQueue = [...(state.queue || []).filter(q => !String(q.remoteId).startsWith("pn:") || !batchKeys.has(q.remoteId)), ...queue];
  const summary = { applied: false, adds: changes.filter(c => c.kind === "add").length, statusChanges: changes.filter(c => c.kind === "status").length, queue: queue.length, preview: logNew.slice(0, 30) };
  if (!apply) return summary;
  const stamp = new Date(now).toISOString();
  const rowsOut = [...new Set(changes.map(c => c.id))].map(id => ({ user_id: userId, media_id: id, data: after[id], updated_at: stamp })); // uma linha por obra (o upsert recusa repetidas)
  rowsOut.push({ user_id: userId, media_id: STATE_ID, updated_at: stamp, data: { ...nextState, queue: newQueue, log: [...(state.log || []), ...logNew].slice(-LOG_MAX) } });
  const r = await sbFetch(env, fetchFn, "library?on_conflict=user_id,media_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rowsOut) });
  if (!r.ok) throw new Error(`Supabase escrita falhou (${r.status}): ${(await r.text()).slice(0, 200)}`);
  return { ...summary, applied: true };
}
