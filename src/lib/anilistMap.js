// ─── Conversão da lista do AniList para itens da biblioteca ───
// Funções puras, sem dependências de interface (usadas também pelo Worker do track automático).
import { normalizeMediaId } from "./mediaIds";

export const STATUS = {
  CURRENT: "assistindo", REPEATING: "assistindo", COMPLETED: "completo",
  PAUSED: "pausado", DROPPED: "dropado", PLANNING: "planejado",
};

// Nota do AniList (0–10, com decimais) → escala da app (meias estrelas, 0–10)
export const toAppRating = (score) => {
  const n = Number(score);
  if (!n || n <= 0) return 0;
  return Math.min(10, Math.round(n * 2) / 2);
};

// { year, month, day } → timestamp (meio-dia local). Só aceita datas completas: parciais contam como "sem data".
export const fuzzyDateToMs = (d) => {
  if (!d || !d.year || !d.month || !d.day) return null;
  const t = new Date(d.year, d.month - 1, d.day, 12).getTime();
  return Number.isFinite(t) ? t : null;
};

// Uma entrada da lista do AniList → item da biblioteca (mesma forma dos itens vindos da pesquisa)
// kinds: true → distingue manhwa (origem KR) e light novels (formato NOVEL), como a pesquisa da app.
// Por defeito (importador) tudo o que é MANGA fica "manga", como sempre foi. O id mantém-se al-manga-N.
export function mapAniListEntry(entry, { kinds = false } = {}) {
  const m = entry?.media;
  if (!m || !m.id) return null;
  const type = m.type === "ANIME" ? "anime"
    : kinds && m.format === "NOVEL" ? "lightnovels"
    : kinds && m.countryOfOrigin === "KR" ? "manhwa" : "manga";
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
    ...(entry.progress > 0 ? { chaptersRead: entry.progress, totalChapters: m.chapters || m.episodes || null, lastChapter: `${m.type === "ANIME" ? "Ep." : "Ch."} ${entry.progress}` } : {}),
    ...(doneAt ? { addedAt: doneAt } : {}),
  };
}

// Várias listas (a "Completed", "Watching"…, mais as personalizadas) → itens sem repetidos
export function mapAniListLists(lists, opts) {
  const seen = new Set(), out = [];
  for (const l of lists || []) {
    if (l?.isCustomList) continue; // as listas personalizadas repetem entradas das normais
    for (const e of l?.entries || []) {
      const it = mapAniListEntry(e, opts);
      if (it && !seen.has(it.id)) { seen.add(it.id); out.push(it); }
    }
  }
  return out;
}

export const ANILIST_QUERY = `query($u:String,$t:MediaType,$c:Int){MediaListCollection(userName:$u,type:$t,chunk:$c,perChunk:500){hasNextChunk lists{isCustomList entries{status progress score(format:POINT_10_DECIMAL) completedAt{year month day} media{id type format countryOfOrigin title{romaji english native} coverImage{large medium} startDate{year} genres episodes chapters description(asHtml:false) averageScore}}}}}`;
