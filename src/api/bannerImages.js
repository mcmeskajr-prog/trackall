// ─── Imagens largas dos itens (para escolher o banner do perfil) ────────────
// Junta o que a app já sabe de cada item: fundo/backdrop (TMDB), banner (AniList), artworks e capturas (IGDB, Steam).
// Cada imagem tem uma miniatura pequena (para a grelha) e o endereço grande (o que fica no banner).
import { fetchMediaDetails } from "./details";
import { smartSearch } from "./smartSearch";

const DEFAULT_WORKER = "https://trackall-proxy.mcmeskajr.workers.dev";

// «Esta imagem» em dois tamanhos. TMDB e IGDB aceitam o tamanho no endereço; os outros usam o mesmo endereço nos dois.
export function toBannerImg(url) {
  const u = String(url || "");
  if (!/^https?:\/\//.test(u)) return null;
  if (/image\.tmdb\.org\/t\/p\//.test(u)) return { src: u.replace(/\/t\/p\/(?:w\d+|original)\//, "/t/p/w1280/"), thumb: u.replace(/\/t\/p\/(?:w\d+|original)\//, "/t/p/w300/") };
  if (/images\.igdb\.com\/igdb\/image\/upload\/t_/.test(u)) return { src: u.replace(/\/upload\/t_[a-z0-9_]+\//, "/upload/t_1080p/"), thumb: u.replace(/\/upload\/t_[a-z0-9_]+\//, "/upload/t_screenshot_med/") };
  return { src: u, thumb: u };
}

const cache = new Map(); // id → Promise<[{src, thumb}]>
export function fetchItemImages(item, keys = {}) {
  const id = item?.id;
  if (!id) return Promise.resolve([]);
  if (cache.has(id)) return cache.get(id);
  const p = loadImages(item, keys).then((list) => { if (!list.length) cache.delete(id); return list; }, () => { cache.delete(id); return []; });
  cache.set(id, p);
  if (cache.size > 120) cache.delete(cache.keys().next().value);
  return p;
}

async function loadImages(item, keys) {
  const wUrl = (keys.workerUrl || DEFAULT_WORKER).replace(/\/$/, "");
  const id = String(item.id);
  const urls = [];
  const push = (x) => { if (x) urls.push(x); };
  push(item.backdrop);
  const tasks = [];
  // Detalhes já em cache quando o item foi aberto: dá o banner (AniList, IGDB, Steam) e artworks
  tasks.push(fetchMediaDetails(item, keys.tmdb, keys.workerUrl).then((d) => { push(d?.bannerImage); (d?.artworks || []).forEach(push); }).catch(() => {}));
  const mTmdb = id.match(/^tmdb-(?:filmes|movie)-(\d+)/), tTmdb = id.match(/^tmdb-(?:series|tv)-(\d+)/);
  if (mTmdb || tTmdb) {
    const kind = mTmdb ? "movie" : "tv", n = (mTmdb || tTmdb)[1];
    tasks.push(fetch(`${wUrl}/tmdb?endpoint=/${kind}/${n}/images`).then((r) => r.json()).then((j) => { (j?.backdrops || []).slice(0, 10).forEach((b) => push(b.file_path && `https://image.tmdb.org/t/p/w780${b.file_path}`)); }).catch(() => {}));
  }
  if (id.startsWith("igdb-")) {
    const gid = id.slice(5);
    tasks.push(fetch(`${wUrl}/igdb-query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: "screenshots", body: `fields image_id; where game = ${gid}; limit 10;` }) })
      .then((r) => r.json()).then((j) => { if (Array.isArray(j)) j.forEach((s) => push(s.image_id && `https://images.igdb.com/igdb/image/upload/t_screenshot_big/${s.image_id}.jpg`)); }).catch(() => {}));
  }
  await Promise.all(tasks);
  const seen = new Set(), out = [];
  for (const u of urls) {
    const img = toBannerImg(u);
    if (!img) continue;
    const key = img.src.replace(/^https?:\/\//, "");
    if (seen.has(key)) continue;
    seen.add(key); out.push(img);
    if (out.length >= 14) break;
  }
  return out;
}

// «Procurar»: pesquisa o título nos tipos que costumam ter imagens largas e devolve os melhores de cada
const SEARCH_TYPES = ["anime", "filmes", "series", "jogos", "manga"];
export async function searchTitlesForBanner(query, keys = {}) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const lists = await Promise.all(SEARCH_TYPES.map((t) => smartSearch(q, t, { tmdb: keys.tmdb, workerUrl: keys.workerUrl }).then((r) => (r || []).slice(0, 3).map((x) => ({ ...x, type: x.type || t }))).catch(() => [])));
  const seen = new Set(), out = [];
  for (const it of lists.flat()) { if (!it?.id || seen.has(it.id)) continue; seen.add(it.id); out.push(it); }
  return out;
}
