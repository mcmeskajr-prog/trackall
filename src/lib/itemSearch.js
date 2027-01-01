// ─── Pesquisa partilhada das Listas e das Tier Lists ───
// Uma só forma de procurar e de descrever um item, para o seletor "Adicionar" servir os dois editores.
// Cada resultado tem sempre: id, title, cover, subtitle, type, itemType ("media" | "character" | "person" | "comicchar" | "manual").
// Os ids mantêm o formato que as listas antigas já usam (alchar-…, tmdbperson-…, cvchar-…), por isso nada do que está guardado muda.
import { searchAniList, fetchAniListSafe } from "../api/anilist";
import { searchTMDB } from "../api/tmdb";
import { searchIGDB } from "../api/igdb";
import { searchGoogleBooks } from "../api/books";
import { searchComicVine } from "../api/comicvine";

export const PICKER_TABS = [
  { id: "biblioteca", pt: "Biblioteca", en: "Library" },
  { id: "anime", pt: "Anime", en: "Anime" },
  { id: "manga", pt: "Manga", en: "Manga" },
  { id: "filmes", pt: "Filmes", en: "Movies" },
  { id: "series", pt: "Séries", en: "Series" },
  { id: "jogos", pt: "Jogos", en: "Games" },
  { id: "livros", pt: "Livros", en: "Books" },
  { id: "comics", pt: "Comics", en: "Comics" },
  { id: "personagens", pt: "Personagens", en: "Characters" },
  { id: "pessoas", pt: "Pessoas", en: "People" },
];

const MEDIA_TABS = new Set(["anime", "manga", "filmes", "series", "jogos", "livros", "comics"]);

export const normText = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

// ── Biblioteca ──
// Sem texto: o que acabaste de ver ou acabar. Com texto: começa-por primeiro, depois contém.
export function searchLibraryItems(library, q, { type = "all", limit = 60 } = {}) {
  const items = (Array.isArray(library) ? library : Object.values(library || {})).filter((i) => i && i.id && !String(i.id).startsWith("__"));
  const pool = type === "all" ? items : items.filter((i) => i.type === type);
  const query = normText(q);
  const toItem = (i) => ({ id: i.id, title: i.title || "", cover: i.customCover || i.cover || "", subtitle: [i.year, i.type].filter(Boolean).join(" · "), type: i.type, itemType: "media" });
  if (!query) {
    const when = (i) => i.completedAt || i.updatedAt || i.addedAt || 0;
    return [...pool].sort((a, b) => when(b) - when(a)).slice(0, limit).map(toItem);
  }
  const scored = [];
  for (const i of pool) {
    const t = normText(i.title);
    if (!t) continue;
    const alt = normText(i.titleEn);
    const rank = t.startsWith(query) ? 0 : t.split(" ").some((w) => w.startsWith(query)) ? 1 : t.includes(query) ? 2 : alt.includes(query) ? 3 : -1;
    if (rank >= 0) scored.push([rank, t.length, i]);
  }
  scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return scored.slice(0, limit).map(([, , i]) => toItem(i));
}

// ── Mapeamentos ──
export function mapMedia(m) {
  return { id: m.id, title: m.title || "", cover: m.cover || "", subtitle: [m.year, m.extra].filter(Boolean).join(" · "), type: m.type, itemType: "media" };
}

export function mapAniChar(c) {
  const nodes = c?.media?.nodes || [];
  const media = nodes[0];
  const isManga = media?.type === "MANGA";
  // Uma personagem aparece em várias obras (anime + mangá…): guardamos até 4 para abrir a que tens na biblioteca.
  const medias = nodes.map((n) => { const m = n.type === "MANGA"; return { id: `al-${m ? "manga" : "anime"}-${n.id}`, type: m ? "manga" : "anime", title: n.title?.romaji || "", cover: n.coverImage?.large || "" }; });
  return {
    id: `alchar-${c.id}`,
    title: c.name?.full || "",
    cover: c.image?.large || "",
    subtitle: media?.title?.romaji || "",
    type: "personagem",
    itemType: "character",
    mediaId: media ? `al-${isManga ? "manga" : "anime"}-${media.id}` : null,
    mediaType: media ? (isManga ? "manga" : "anime") : null,
    mediaCover: medias[0]?.cover || "",
    medias,
  };
}

export function mapPerson(p) {
  return {
    id: `tmdbperson-${p.id}`,
    title: p.name || "",
    cover: p.profile_path ? `https://image.tmdb.org/t/p/w185${p.profile_path}` : "",
    subtitle: p.known_for_department === "Acting" ? "Ator/Atriz" : p.known_for_department === "Directing" ? "Realizador" : p.known_for_department || "",
    type: "pessoa",
    itemType: "person",
  };
}

export function mapComicChar(c) {
  return { id: `cvchar-${c.id}`, title: c.name || "", cover: c.image?.medium_url || "", subtitle: c.publisher?.name || "", type: "personagem", itemType: "comicchar" };
}

// ── Item feito à mão (personagem ou outra coisa) ──
// `link` é um item da biblioteca ou dos resultados ({id,title}) — fica guardado como mediaId para abrir a obra de onde vem.
export function makeManualItem({ title, cover = "", kind = "character", link = null, fit = null } = {}) {
  const t = String(title || "").trim().slice(0, 80);
  if (!t) return null;
  const isChar = kind === "character";
  return {
    id: `manual-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title: t,
    cover: cover || "",
    subtitle: link?.title || "",
    type: isChar ? "personagem" : "manual",
    itemType: isChar ? "character" : "manual",
    mediaId: link?.id || null,
    mediaType: link?.type || null,
    mediaCover: link?.cover || "",
    medias: link ? [{ id: link.id, type: link.type || "anime", title: link.title || "", cover: link.cover || "" }] : [],
    manual: true,
    ...(fit ? { fit } : {}),
  };
}

// ── Pesquisas de rede (todas "melhor esforço": devolvem [] se falhar) ──
const aniUrls = (workerUrl) => ["https://graphql.anilist.co", ...(workerUrl ? [workerUrl.replace(/\/$/, "") + "/anilist"] : [])];

export async function searchCharacters(q, workerUrl, deps = {}) {
  const run = deps.fetchAniList || fetchAniListSafe;
  // O texto vai como variável, nunca colado dentro da pergunta.
  const query = `query($q:String){Page(perPage:24){characters(search:$q){id name{full} image{large} media(perPage:4,sort:POPULARITY_DESC){nodes{id type title{romaji} coverImage{large}}}}}}`;
  const data = await run(aniUrls(workerUrl), JSON.stringify({ query, variables: { q } }));
  return (data?.data?.Page?.characters || []).map(mapAniChar);
}

export async function searchPeople(q, workerUrl) {
  const base = (workerUrl || "https://trackall-proxy.mcmeskajr.workers.dev").replace(/\/$/, "");
  try {
    const r = await fetch(`${base}/tmdb?endpoint=/search/person&query=${encodeURIComponent(q)}&language=pt-PT`);
    if (!r.ok) return [];
    const d = await r.json();
    return (d?.results || []).slice(0, 24).map(mapPerson);
  } catch { return []; }
}

export async function searchComicChars(q, workerUrl) {
  const base = (workerUrl || "https://trackall-proxy.mcmeskajr.workers.dev").replace(/\/$/, "");
  try {
    const r = await fetch(`${base}/comicvine-char?q=${encodeURIComponent(q)}`);
    if (!r.ok) return [];
    const d = await r.json();
    return (d?.results || []).slice(0, 24).map(mapComicChar);
  } catch { return []; }
}

// Dispatcher: devolve sempre uma lista (vazia se não houver nada ou se a rede falhar).
export async function searchPicker(tab, q, { library, workerUrl, tmdbKey, libraryType = "all" } = {}, deps = {}) {
  const query = String(q || "").trim();
  if (tab === "biblioteca") return searchLibraryItems(library, query, { type: libraryType });
  if (query.length < 2) return [];
  try {
    if (tab === "personagens") {
      const [ani, comic] = await Promise.all([searchCharacters(query, workerUrl, deps), (deps.comicChars || searchComicChars)(query, workerUrl)]);
      return [...ani, ...comic];
    }
    if (tab === "pessoas") return await (deps.people || searchPeople)(query, workerUrl);
    if (!MEDIA_TABS.has(tab)) return [];
    const api = deps.media || {};
    let res = null;
    if (tab === "anime" || tab === "manga") res = await (api.aniList || searchAniList)(query, tab, workerUrl);
    else if (tab === "filmes" || tab === "series") res = await (api.tmdb || searchTMDB)(query, tab, tmdbKey, workerUrl);
    else if (tab === "jogos") res = await (api.igdb || searchIGDB)(query, workerUrl);
    else if (tab === "livros") res = await (api.books || searchGoogleBooks)(query, workerUrl);
    else if (tab === "comics") res = await (api.comics || searchComicVine)(query, workerUrl);
    return (res || []).map((m) => mapMedia({ ...m, type: m.type || tab }));
  } catch (e) {
    console.warn("[itemSearch]", tab, e?.message || e);
    return [];
  }
}
