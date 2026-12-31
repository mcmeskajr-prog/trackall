// Procurar personagens no AniList (nome, imagem e título de onde vêm).
import { fetchAniListSafe } from "./anilist";

const QUERY = `query($q:String){Page(perPage:12){characters(search:$q,sort:SEARCH_MATCH){id name{full} image{large medium} media(perPage:1,sort:POPULARITY_DESC){nodes{title{romaji english}}}}}}`;

export async function searchCharacters(query, workerUrl) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const urls = ["https://graphql.anilist.co", ...(workerUrl ? [workerUrl.replace(/\/$/, "") + "/anilist"] : [])];
  const d = await fetchAniListSafe(urls, JSON.stringify({ query: QUERY, variables: { q } }));
  const list = d?.data?.Page?.characters || [];
  return list.map((c) => {
    const t = c.media?.nodes?.[0]?.title;
    return {
      id: `al-${c.id}`, name: c.name?.full || "", img: c.image?.large || c.image?.medium || "",
      from: t?.english || t?.romaji || "",
    };
  }).filter((c) => c.name);
}
