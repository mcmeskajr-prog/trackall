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
function mapAniListEntry(entry, { kinds = false } = {}) {
  const m = entry?.media;
  if (!m || !m.id)
    return null;
  const type = m.type === "ANIME" ? "anime" : kinds && m.format === "NOVEL" ? "lightnovels" : kinds && m.countryOfOrigin === "KR" ? "manhwa" : "manga";
  const idKind = m.type === "ANIME" ? "anime" : "manga";
  const userStatus = STATUS[entry.status] || "planejado";
  const doneAt = userStatus === "completo" ? fuzzyDateToMs(entry.completedAt) : null;
  return {
    id: normalizeMediaId(`al-${idKind}-${m.id}`, type),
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
    ...entry.progress > 0 ? { chaptersRead: entry.progress, totalChapters: m.chapters || m.episodes || null, lastChapter: `${m.type === "ANIME" ? "Ep." : "Ch."} ${entry.progress}` } : {},
    ...doneAt ? { addedAt: doneAt } : {}
  };
}
function mapAniListLists(lists, opts) {
  const seen = /* @__PURE__ */ new Set(), out = [];
  for (const l of lists || []) {
    if (l?.isCustomList)
      continue;
    for (const e of l?.entries || []) {
      const it = mapAniListEntry(e, opts);
      if (it && !seen.has(it.id)) {
        seen.add(it.id);
        out.push(it);
      }
    }
  }
  return out;
}
var ANILIST_QUERY = `query($u:String,$t:MediaType,$c:Int){MediaListCollection(userName:$u,type:$t,chunk:$c,perChunk:500){hasNextChunk lists{isCustomList entries{status progress score(format:POINT_10_DECIMAL) completedAt{year month day} media{id type format countryOfOrigin title{romaji english native} coverImage{large medium} startDate{year} genres episodes chapters description(asHtml:false) averageScore}}}}}`;

// src/lib/progress.js
function chapterNumber(txt) {
  const t = String(txt ?? "");
  const m = t.match(/(?:ch(?:apter)?|cap(?:[ií]tulo)?|ep(?:isode|is[óo]dio)?)\.?\s*(\d+(?:[.,]\d+)?)/i) || t.match(/(\d+(?:[.,]\d+)?)/);
  return m ? parseFloat(m[1].replace(",", ".")) : 0;
}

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
  const { now = Date.now(), importRatings = false, types = ["manga", "manhwa", "lightnovels"], maxAdds = Infinity } = opts;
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
    const rp = Number(r.chaptersRead) || 0;
    if (rp > 0) {
      const have = Math.max(Number(hit.item?.chaptersRead) || 0, chapterNumber(hit.item?.lastChapter));
      const total = r.totalChapters || hit.item?.totalChapters || null;
      if (rp > have)
        changes.push({ kind: "meta", id: hit.key, patch: { chaptersRead: rp, ...total ? { totalChapters: total } : {}, lastChapter: r.lastChapter } });
      else if (total && !hit.item?.totalChapters)
        changes.push({ kind: "meta", id: hit.key, patch: { totalChapters: total } });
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
    else if (c.kind === "meta" && next[c.id])
      next[c.id] = { ...next[c.id], ...c.patch };
    else if (c.kind === "status" && next[c.id])
      next[c.id] = { ...next[c.id], userStatus: c.to, ...c.completedAt ? { completedAt: next[c.id].completedAt || c.completedAt } : {} };
  }
  return next;
}

// src/lib/playniteSync.js
var MIN_PLAY_SECONDS = 20 * 60;
var TYPE = { game: "jogos", vn: "visualnovels" };
var normTitle2 = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function playniteItemId(ev) {
  if (ev.kind === "vn" && ev.vndbId)
    return `vndb-${String(ev.vndbId).replace(/^v/i, "v")}`.toLowerCase();
  if (ev.steamAppId)
    return `steam-${ev.steamAppId}`;
  return `pn-${ev.playniteId}`;
}
function planPlayniteSync(events, library, state = {}, opts = {}) {
  const { now = Date.now(), minSeconds = MIN_PLAY_SECONDS } = opts;
  const seen = { ...state.pnSeen || {} }, links = state.links || {}, ignored = state.ignored || {};
  const changes = [], queue = [];
  const idx = /* @__PURE__ */ new Map();
  for (const [key, it] of Object.entries(library || {})) {
    if (key.startsWith("__") || !it)
      continue;
    for (const t of [it.title, it.titleEn]) {
      const n = normTitle2(t);
      if (!n)
        continue;
      const k = `${it.type || ""}|${n}`;
      if (!idx.has(k))
        idx.set(k, /* @__PURE__ */ new Set());
      idx.get(k).add(key);
    }
  }
  const planned = /* @__PURE__ */ new Set();
  for (const ev of events || []) {
    if (!ev || !ev.playniteId || !ev.name)
      continue;
    const type = TYPE[ev.kind] || "jogos";
    const pk = `pn:${ev.playniteId}`;
    if (ignored[pk])
      continue;
    const id = playniteItemId(ev);
    const want = (ev.totalSeconds || 0) >= minSeconds ? "assistindo" : "planejado";
    let hit = library[links[pk]] ? { key: links[pk], item: library[links[pk]] } : findLibraryEntry(library, id, type);
    if (!hit) {
      const cands = /* @__PURE__ */ new Set();
      for (const t of [ev.name, ev.folderName]) {
        const n = normTitle2(t);
        if (n)
          (idx.get(`${type}|${n}`) || []).forEach((k) => cands.add(k));
      }
      if (cands.size > 1) {
        queue.push({ reason: "ambiguous", remoteId: pk, title: ev.name, candidates: [...cands] });
        continue;
      }
      if (cands.size === 1) {
        const key = [...cands][0];
        hit = { key, item: library[key] };
      }
    }
    if (!hit) {
      if (seen[pk] !== void 0 || planned.has(id))
        continue;
      planned.add(id);
      seen[pk] = want;
      changes.push({ kind: "add", id, item: {
        id,
        type,
        title: ev.name,
        cover: ev.coverUrl || "",
        year: ev.year ? String(ev.year) : "",
        synopsis: String(ev.description || "").slice(0, 400),
        genres: (ev.genres || []).slice(0, 4),
        platforms: ev.platform || "",
        source: "Playnite",
        ...ev.steamAppId ? { steamAppId: String(ev.steamAppId) } : {},
        userStatus: want,
        userRating: 0,
        addedAt: now,
        playSeconds: ev.totalSeconds || 0
      } });
      continue;
    }
    seen[pk] = want;
    const cur = hit.item?.userStatus;
    const upgrade = (STATUS_RANK[want] ?? -1) > (STATUS_RANK[cur] ?? -1);
    if (upgrade)
      changes.push({ kind: "status", id: hit.key, from: cur || null, to: want });
    const patch = {};
    if (!upgrade && (ev.totalSeconds || 0) > (hit.item?.playSeconds || 0))
      patch.playSeconds = ev.totalSeconds;
    if (ev.steamAppId && !hit.item?.steamAppId)
      patch.steamAppId = String(ev.steamAppId);
    if (Object.keys(patch).length)
      changes.push({ kind: "meta", id: hit.key, patch });
  }
  return { changes, queue, nextState: { ...state, pnSeen: seen } };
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
      all.push(...mapAniListLists(col.lists, { kinds: true }));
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
  const types = (env.AUTOTRACK_TYPES || "manga,manhwa,lightnovels").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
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
  const aniTypes = [...new Set(types.map((t) => t === "anime" ? "ANIME" : "MANGA"))];
  const remote = await fetchAniList(aniUser, aniTypes, fetchFn);
  const { changes, queue, nextState } = planAniListSync(remote, library, state, { now, types, maxAdds: Number(env.AUTOTRACK_MAX_ADDS) || 50 });
  const after = applyChanges(library, changes);
  const title = (id) => after[id]?.title || library[id]?.title || id;
  const logNew = changes.filter((c) => c.kind !== "meta").map((c) => ({ at: now, kind: c.kind, id: c.id, title: title(c.id), from: c.from ?? null, to: c.kind === "add" ? c.item.userStatus : c.to, ...c.completedAt ? { completedAt: c.completedAt } : {} }));
  const summary = { applied: false, remoteCount: remote.length, adds: changes.filter((c) => c.kind === "add").length, statusChanges: changes.filter((c) => c.kind === "status").length, queue: queue.length, preview: logNew.slice(0, 30), queuePreview: queue.slice(0, 10) };
  if (!apply)
    return summary;
  const stamp = new Date(now).toISOString();
  const rowsOut = [...new Set(changes.map((c) => c.id))].map((id) => ({ user_id: userId, media_id: id, data: after[id], updated_at: stamp }));
  rowsOut.push({ user_id: userId, media_id: STATE_ID, updated_at: stamp, data: { ...nextState, lastRun: now, queue: [...(state.queue || []).filter((q) => String(q.remoteId).startsWith("pn:")), ...queue], log: [...state.log || [], ...logNew].slice(-LOG_MAX) } });
  const r = await sbFetch(env, fetchFn, "library?on_conflict=user_id,media_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rowsOut) });
  if (!r.ok)
    throw new Error(`Supabase escrita falhou (${r.status}): ${(await r.text()).slice(0, 200)}`);
  return { ...summary, applied: true };
}
var sha1Hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
var b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
async function uploadCover(env, fetchFn, userId, b64) {
  const bytes = b64ToBytes(b64);
  if (bytes.length > 400 * 1024)
    throw new Error("capa demasiado grande");
  const path = `${userId}/img-${await sha1Hex(bytes)}.jpg`;
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const r = await fetchFn(`${base}/storage/v1/object/profile-images/${path}`, { method: "POST", body: bytes, headers: { apikey: env.SUPABASE_SERVICE_KEY, ...String(env.SUPABASE_SERVICE_KEY).startsWith("sb_") ? {} : { Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` }, "Content-Type": "image/jpeg", "x-upsert": "true" } });
  if (!r.ok)
    throw new Error(`upload da capa falhou (${r.status})`);
  return `${base}/storage/v1/object/public/profile-images/${path}`;
}
async function runPlaynite(env, events, { apply = false, now = Date.now() } = {}, fetchFn = fetch) {
  const userId = env.AUTOTRACK_USER_ID;
  if (!userId || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY)
    throw new Error("Configura\xE7\xE3o em falta (AUTOTRACK_USER_ID, SUPABASE_URL, SUPABASE_SERVICE_KEY)");
  if (!Array.isArray(events) || events.length === 0 || events.length > 200)
    throw new Error("eventos inv\xE1lidos (1 a 200)");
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
    return { applied: false, skipped: "desligado", adds: 0, statusChanges: 0, queue: 0, preview: [] };
  const { changes, queue, nextState } = planPlayniteSync(events, library, state, { now });
  if (apply) {
    for (const c of changes) {
      if (c.kind !== "add")
        continue;
      const ev = events.find((e) => playniteItemId(e) === c.id && e.coverB64);
      if (ev) {
        try {
          c.item.cover = await uploadCover(env, fetchFn, userId, ev.coverB64);
        } catch (e) {
          console.error("capa:", e.message);
        }
      }
    }
  }
  const after = applyChanges(library, changes);
  const logNew = changes.filter((c) => c.kind !== "meta").map((c) => ({ at: now, kind: c.kind, id: c.id, title: after[c.id]?.title || c.id, from: c.from ?? null, to: c.kind === "add" ? c.item.userStatus : c.to }));
  const batchKeys = new Set(events.map((e) => `pn:${e.playniteId}`));
  const newQueue = [...(state.queue || []).filter((q) => !String(q.remoteId).startsWith("pn:") || !batchKeys.has(q.remoteId)), ...queue];
  const summary = { applied: false, adds: changes.filter((c) => c.kind === "add").length, statusChanges: changes.filter((c) => c.kind === "status").length, queue: queue.length, preview: logNew.slice(0, 30) };
  if (!apply)
    return summary;
  const stamp = new Date(now).toISOString();
  const rowsOut = [...new Set(changes.map((c) => c.id))].map((id) => ({ user_id: userId, media_id: id, data: after[id], updated_at: stamp }));
  rowsOut.push({ user_id: userId, media_id: STATE_ID, updated_at: stamp, data: { ...nextState, queue: newQueue, log: [...state.log || [], ...logNew].slice(-LOG_MAX) } });
  const r = await sbFetch(env, fetchFn, "library?on_conflict=user_id,media_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rowsOut) });
  if (!r.ok)
    throw new Error(`Supabase escrita falhou (${r.status}): ${(await r.text()).slice(0, 200)}`);
  return { ...summary, applied: true };
}

// worker/autotrack/dispatch.js
async function dispatchWorkflow(env, fetchFn = fetch) {
  if (!env.GITHUB_TOKEN)
    return { ok: false, status: 0, error: "GITHUB_TOKEN em falta" };
  const repo = env.GITHUB_REPO || "mcmeskajr-prog/trackall";
  const wf = env.GITHUB_WORKFLOW || "autotrack.yml";
  const ref = env.GITHUB_REF || "main";
  try {
    const r = await fetchFn(`https://api.github.com/repos/${repo}/actions/workflows/${wf}/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "TrackAll-autotrack",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ref, inputs: { apply: env.AUTOTRACK_APPLY === "1" ? "1" : "0" } })
    });
    if (r.status === 204)
      return { ok: true, status: 204 };
    return { ok: false, status: r.status, error: (await r.text().catch(() => "")).slice(0, 200) };
  } catch (e) {
    return { ok: false, status: 0, error: String(e.message || e).slice(0, 200) };
  }
}

// worker/autotrack/index.js
var json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
var autotrack_default = {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(dispatchWorkflow(env).then((r) => console.log("autotrack dispatch", JSON.stringify(r))));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health")
      return json({ ok: true, apply: env.AUTOTRACK_APPLY === "1" });
    if (url.pathname === "/dispatch" && req.method === "POST") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`)
        return json({ error: "unauthorized" }, 401);
      const r = await dispatchWorkflow(env);
      return json(r, r.ok ? 200 : 502);
    }
    if (url.pathname === "/run") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`)
        return json({ error: "unauthorized" }, 401);
      try {
        return json(await runSync(env, { apply: env.AUTOTRACK_APPLY === "1" && url.searchParams.get("dry") !== "1" }));
      } catch (e) {
        return json({ error: e.message }, 500);
      }
    }
    if (url.pathname === "/playnite" && req.method === "POST") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`)
        return json({ error: "unauthorized" }, 401);
      let body;
      try {
        body = await req.json();
      } catch {
        return json({ error: "JSON inv\xE1lido" }, 400);
      }
      try {
        return json(await runPlaynite(env, body.events, { apply: env.AUTOTRACK_APPLY === "1" && url.searchParams.get("dry") !== "1" }));
      } catch (e) {
        return json({ error: e.message }, 400);
      }
    }
    return json({ error: "not found" }, 404);
  }
};
export {
  autotrack_default as default
};
