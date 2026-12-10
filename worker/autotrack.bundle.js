// GERADO por `npm run build:autotrack` — não editar. Cola no Cloudflare → Workers → trackall-autotrack → Edit code.

// src/lib/mediaIds.js
function normalizeMediaId(id, type) {
  if (id === void 0 || id === null || id === "")
    return "";
  return String(id).toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}
function mediaIdCandidates(id, type) {
  const candidates = /* @__PURE__ */ new Set();
  const norm = normalizeMediaId(id, type);
  if (norm)
    candidates.add(norm);
  return Array.from(candidates);
}
function findLibraryEntry(library, id, type) {
  if (!library || id === void 0 || id === null || id === "")
    return null;
  const candidates = mediaIdCandidates(id, type);
  if (!candidates.length)
    return null;
  for (const libId of Object.keys(library)) {
    if (candidates.includes(normalizeMediaId(libId))) {
      return { key: libId, item: library[libId] };
    }
  }
  return null;
}

// src/lib/anilistMap.js
var STATUS = {
  CURRENT: "assistindo",
  REPEATING: "assistindo",
  COMPLETED: "completo",
  PAUSED: "pausado",
  DROPPED: "dropado",
  PLANNING: "planejado"
};
var toAppRating = (score) => {
  const n = Number(score);
  if (!n || n <= 0)
    return 0;
  return Math.min(10, Math.round(n * 2) / 2);
};
var fuzzyDateToMs = (d) => {
  if (!d || !d.year || !d.month || !d.day)
    return null;
  const t = new Date(d.year, d.month - 1, d.day, 12).getTime();
  return Number.isFinite(t) ? t : null;
};
function mapAniListEntry(entry) {
  const m = entry?.media;
  if (!m || !m.id)
    return null;
  const type = m.type === "ANIME" ? "anime" : "manga";
  const userStatus = STATUS[entry.status] || "planejado";
  const doneAt = userStatus === "completo" ? fuzzyDateToMs(entry.completedAt) : null;
  return {
    id: normalizeMediaId(`al-${type}-${m.id}`, type),
    title: m.title?.english || m.title?.romaji || m.title?.native || "",
    titleEn: m.title?.english || "",
    cover: m.coverImage?.large || m.coverImage?.medium || "",
    type,
    year: String(m.startDate?.year || ""),
    score: m.averageScore ? +(m.averageScore / 10).toFixed(1) : null,
    synopsis: (m.description || "").replace(/<[^>]*>/g, "").slice(0, 220),
    genres: (m.genres || []).slice(0, 4),
    source: "AniList",
    episodes: m.episodes || null,
    chapters: m.chapters || null,
    userStatus,
    userRating: toAppRating(entry.score),
    ...doneAt ? { addedAt: doneAt } : {}
  };
}
function mapAniListLists(lists) {
  const seen = /* @__PURE__ */ new Set(), out = [];
  for (const l of lists || []) {
    if (l?.isCustomList)
      continue;
    for (const e of l?.entries || []) {
      const it = mapAniListEntry(e);
      if (it && !seen.has(it.id)) {
        seen.add(it.id);
        out.push(it);
      }
    }
  }
  return out;
}
var ANILIST_QUERY = `query($u:String,$t:MediaType,$c:Int){MediaListCollection(userName:$u,type:$t,chunk:$c,perChunk:500){hasNextChunk lists{isCustomList entries{status score(format:POINT_10_DECIMAL) completedAt{year month day} media{id type title{romaji english native} coverImage{large medium} startDate{year} genres episodes chapters description(asHtml:false) averageScore}}}}}`;

// src/lib/autoTrack.js
var STATUS_RANK = { planejado: 0, pausado: 1, dropado: 1, assistindo: 2, completo: 3 };
var normTitle = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function titleIndex(library) {
  const idx = /* @__PURE__ */ new Map();
  for (const [key, it] of Object.entries(library || {})) {
    if (key.startsWith("__") || !it)
      continue;
    for (const t of [it.title, it.titleEn]) {
      const n = normTitle(t);
      if (!n)
        continue;
      const k = `${it.type || ""}|${n}`;
      if (!idx.has(k))
        idx.set(k, /* @__PURE__ */ new Set());
      idx.get(k).add(key);
    }
  }
  return idx;
}
function planAniListSync(remote, library, state = {}, opts = {}) {
  const { now = Date.now(), importRatings = false, types = ["manga"], maxAdds = Infinity } = opts;
  let adds = 0;
  const seen = state.seen || {}, links = state.links || {}, ignored = state.ignored || {};
  const nextSeen = { ...seen };
  const changes = [], queue = [];
  const idx = titleIndex(library);
  for (const r of remote || []) {
    if (!r || !r.id || !types.includes(r.type))
      continue;
    if (ignored[r.id])
      continue;
    const prev = seen[r.id];
    let hit = library[links[r.id]] ? { key: links[r.id], item: library[links[r.id]] } : findLibraryEntry(library, r.id, r.type);
    if (!hit) {
      const cands = /* @__PURE__ */ new Set();
      for (const t of [r.title, r.titleEn]) {
        const n = normTitle(t);
        if (n)
          (idx.get(`${r.type}|${n}`) || []).forEach((k) => cands.add(k));
      }
      if (cands.size > 1) {
        queue.push({ reason: "ambiguous", remoteId: r.id, title: r.title, candidates: [...cands] });
        continue;
      }
      if (cands.size === 1) {
        const key = [...cands][0];
        hit = { key, item: library[key] };
      }
    }
    if (!hit) {
      if (prev === void 0 && adds >= maxAdds)
        continue;
      nextSeen[r.id] = r.userStatus;
      if (prev !== void 0)
        continue;
      adds++;
      const at = r.addedAt || now;
      changes.push({ kind: "add", id: r.id, item: { ...r, userRating: importRatings ? r.userRating : 0, addedAt: at, ...r.userStatus === "completo" ? { completedAt: at } : {} } });
      continue;
    }
    if (prev === r.userStatus)
      continue;
    nextSeen[r.id] = r.userStatus;
    const cur = hit.item?.userStatus;
    if ((STATUS_RANK[r.userStatus] ?? -1) > (STATUS_RANK[cur] ?? -1)) {
      changes.push({ kind: "status", id: hit.key, from: cur || null, to: r.userStatus, ...r.userStatus === "completo" ? { completedAt: r.addedAt || now } : {} });
    }
  }
  return { changes, queue, nextState: { ...state, seen: nextSeen } };
}
function applyChanges(library, changes) {
  const next = { ...library || {} };
  for (const c of changes || []) {
    if (c.kind === "add")
      next[c.id] = c.item;
    else if (c.kind === "status" && next[c.id])
      next[c.id] = { ...next[c.id], userStatus: c.to, ...c.completedAt ? { completedAt: next[c.id].completedAt || c.completedAt } : {} };
  }
  return next;
}

// worker/autotrack/core.js
var STATE_ID = "__autotrack__";
var LOG_MAX = 200;
var UA = "TrackAll/1.0 (+https://trackall-green.vercel.app)";
var sbFetch = (env, fetchFn, path, init = {}) => fetchFn(`${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${path}`, {
  ...init,
  // As chaves novas (sb_secret_…) não são JWT: vão só no "apikey". As antigas (service_role, JWT) também precisam do Authorization.
  headers: { apikey: env.SUPABASE_SERVICE_KEY, ...String(env.SUPABASE_SERVICE_KEY).startsWith("sb_") ? {} : { Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` }, "Content-Type": "application/json", ...init.headers || {} }
});
async function loadRows(env, fetchFn, userId) {
  const rows = [];
  for (let from = 0; from < 2e4; from += 1e3) {
    const r = await sbFetch(env, fetchFn, `library?user_id=eq.${userId}&select=media_id,data`, { headers: { Range: `${from}-${from + 999}`, "Range-Unit": "items" } });
    if (!r.ok)
      throw new Error(`Supabase leitura falhou (${r.status})`);
    const page = await r.json();
    rows.push(...page);
    if (page.length < 1e3)
      break;
  }
  return rows;
}
async function fetchAniList(user, types, fetchFn) {
  const all = [];
  for (const t of types) {
    for (let chunk = 1; chunk <= 12; chunk++) {
      const r = await fetchFn("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA }, body: JSON.stringify({ query: ANILIST_QUERY, variables: { u: user, t, c: chunk } }) });
      if (!r.ok)
        throw new Error(`AniList respondeu ${r.status}: ${(await r.text().catch(() => "")).slice(0, 160)}`);
      const col = (await r.json())?.data?.MediaListCollection;
      if (!col)
        throw new Error("AniList n\xE3o devolveu a lista");
      all.push(...mapAniListLists(col.lists));
      if (!col.hasNextChunk)
        break;
    }
  }
  return all;
}
async function runSync(env, { apply = false, now = Date.now() } = {}, fetchFn = fetch) {
  const userId = env.AUTOTRACK_USER_ID, aniUser = env.ANILIST_USER;
  if (!userId || !aniUser || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY)
    throw new Error("Configura\xE7\xE3o em falta (AUTOTRACK_USER_ID, ANILIST_USER, SUPABASE_URL, SUPABASE_SERVICE_KEY)");
  const types = (env.AUTOTRACK_TYPES || "manga").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const rows = await loadRows(env, fetchFn, userId);
  const library = {};
  let state = {};
  for (const r2 of rows) {
    if (r2.media_id === STATE_ID)
      state = r2.data || {};
    else if (!r2.media_id.startsWith("__") && r2.data)
      library[r2.media_id] = { ...r2.data, id: r2.media_id };
  }
  if (state.enabled === false)
    return { applied: false, skipped: "desligado", remoteCount: 0, adds: 0, statusChanges: 0, queue: (state.queue || []).length, preview: [], queuePreview: [] };
  const remote = await fetchAniList(aniUser, types.map((t) => t.toUpperCase()), fetchFn);
  const { changes, queue, nextState } = planAniListSync(remote, library, state, { now, types, maxAdds: Number(env.AUTOTRACK_MAX_ADDS) || 50 });
  const after = applyChanges(library, changes);
  const title = (id) => after[id]?.title || library[id]?.title || id;
  const logNew = changes.map((c) => ({ at: now, kind: c.kind, id: c.id, title: title(c.id), from: c.from ?? null, to: c.kind === "add" ? c.item.userStatus : c.to, ...c.completedAt ? { completedAt: c.completedAt } : {} }));
  const summary = { applied: false, remoteCount: remote.length, adds: changes.filter((c) => c.kind === "add").length, statusChanges: changes.filter((c) => c.kind === "status").length, queue: queue.length, preview: logNew.slice(0, 30), queuePreview: queue.slice(0, 10) };
  if (!apply)
    return summary;
  const stamp = new Date(now).toISOString();
  const rowsOut = changes.map((c) => ({ user_id: userId, media_id: c.id, data: after[c.id], updated_at: stamp }));
  rowsOut.push({ user_id: userId, media_id: STATE_ID, updated_at: stamp, data: { ...nextState, lastRun: now, queue, log: [...state.log || [], ...logNew].slice(-LOG_MAX) } });
  const r = await sbFetch(env, fetchFn, "library?on_conflict=user_id,media_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rowsOut) });
  if (!r.ok)
    throw new Error(`Supabase escrita falhou (${r.status}): ${(await r.text()).slice(0, 200)}`);
  return { ...summary, applied: true };
}

// worker/autotrack/index.js
var json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
var autotrack_default = {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runSync(env, { apply: env.AUTOTRACK_APPLY === "1" }).then((r) => console.log("autotrack", JSON.stringify({ ...r, preview: void 0, queuePreview: void 0 }))).catch((e) => console.error("autotrack falhou:", e.message)));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health")
      return json({ ok: true, apply: env.AUTOTRACK_APPLY === "1" });
    if (url.pathname === "/run") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`)
        return json({ error: "unauthorized" }, 401);
      try {
        return json(await runSync(env, { apply: env.AUTOTRACK_APPLY === "1" && url.searchParams.get("dry") !== "1" }));
      } catch (e) {
        return json({ error: e.message }, 500);
      }
    }
    return json({ error: "not found" }, 404);
  }
};
export {
  autotrack_default as default
};
