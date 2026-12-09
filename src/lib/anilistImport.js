// ─── Importar a lista de um utilizador do AniList ───
// Funções puras (mapeamento, testáveis) + o pedido GraphQL. Sem React.
import { tr } from "../translations";

export { toAppRating, fuzzyDateToMs, mapAniListEntry, mapAniListLists, ANILIST_QUERY } from "./anilistMap";
import { mapAniListLists, ANILIST_QUERY as QUERY } from "./anilistMap";


async function post(url, body) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body });
  let d = null; try { d = await r.json(); } catch { /* resposta sem JSON */ }
  return { ok: r.ok, status: r.status, d };
}

// Lê a lista completa (anime + manga) de um utilizador público. Lança Error com mensagem legível.
export async function fetchAniListUser(username, { workerUrl, types = ["ANIME", "MANGA"] } = {}) {
  const user = String(username || "").trim().replace(/^@/, "");
  if (!user) throw new Error("Escreve o teu nome de utilizador do AniList.");
  const urls = ["https://graphql.anilist.co", ...(workerUrl ? [workerUrl.replace(/\/$/, "") + "/anilist"] : [])];
  const all = [];
  for (const t of types) {
    for (let chunk = 1; chunk <= 12; chunk++) {
      const body = JSON.stringify({ query: QUERY, variables: { u: user, t, c: chunk } });
      let res = null;
      for (const url of urls) {
        try { res = await post(url, body); } catch { res = null; }
        if (res && (res.d?.data?.MediaListCollection || res.status === 404 || res.status === 429)) break;
      }
      if (!res) throw new Error(tr("Não consegui ligar ao AniList. Verifica a ligação e tenta outra vez.", "Could not reach AniList. Check your connection and try again."));
      if (res.status === 404 || res.d?.errors?.some(e => e.status === 404)) throw new Error(tr(`Não encontrei o utilizador "${user}" no AniList (ou a lista é privada).`, `User "${user}" not found on AniList (or the list is private).`));
      if (res.status === 429) throw new Error("O AniList pediu para abrandar. Espera um minuto e tenta outra vez.");
      const col = res.d?.data?.MediaListCollection;
      if (!col) throw new Error(tr("O AniList não devolveu a lista. Tenta outra vez dentro de instantes.", "AniList did not return the list. Try again in a moment."));
      all.push(...mapAniListLists(col.lists));
      if (!col.hasNextChunk) break;
    }
  }
  // o mesmo id nunca aparece duas vezes (anime e manga têm ids diferentes)
  const seen = new Set();
  return all.filter(i => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}
