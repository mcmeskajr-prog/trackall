// ─── Ligar os filmes do Letterboxd ao TMDB ───
// O CSV do Letterboxd só traz título/ano/nota. Sem ligação ao TMDB o filme fica sem capa, sinopse, elenco, etc.
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();

// Escolhe o resultado certo da pesquisa: mesmo título e ano (±1); nunca um filme diferente só por ser o primeiro.
export function pickTmdbMatch(results, title, year) {
  const list = Array.isArray(results) ? results : [];
  const t = norm(title), y = parseInt(year) || 0;
  const sameTitle = list.filter(r => norm(r.title) === t);
  const dy = (r) => { const ry = parseInt(r.year) || 0; return y && ry ? Math.abs(ry - y) : 99; };
  return sameTitle.filter(r => dy(r) === 0)[0]
    || sameTitle.filter(r => dy(r) === 1)[0]
    || (y ? null : sameTitle[0])
    || (y ? list.find(r => dy(r) === 0 && (norm(r.title).includes(t) || t.includes(norm(r.title)))) : null)
    || null;
}

export const isLetterboxdStub = (item) => typeof item?.id === "string" && item.id.startsWith("lb-");

// Junta os dados do TMDB ao item do Letterboxd, mantendo estado, nota, data e tudo o que já era teu
export function mergeResolved(item, tm) {
  if (!tm) return item;
  return { ...item, id: tm.id, cover: tm.cover || item.cover || "", backdrop: tm.backdrop || item.backdrop || "", synopsis: tm.synopsis || item.synopsis || "", score: tm.score ?? item.score ?? null, year: parseInt(tm.year) || item.year, source: "TMDB", importedFrom: "letterboxd" };
}

// search(title) → resultados do TMDB. Devolve os itens (resolvidos ou não) e quantos ficaram por resolver.
export async function resolveLetterboxd(items, { search, concurrency = 3, onProgress, shouldStop } = {}) {
  const out = new Array(items.length);
  let next = 0, done = 0, missed = 0;
  const worker = async () => {
    while (next < items.length && !(shouldStop && shouldStop())) {
      const i = next++;
      const it = items[i];
      let tm = null;
      try { tm = pickTmdbMatch(await search(it.title, it.year), it.title, it.year); } catch { /* sem ligação: fica como está */ }
      if (!tm) missed++;
      out[i] = tm ? mergeResolved(it, tm) : it;
      onProgress && onProgress(++done, items.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) || 1 }, worker));
  for (let i = 0; i < items.length; i++) if (!out[i]) out[i] = items[i]; // interrompido
  return { items: out, missed };
}
