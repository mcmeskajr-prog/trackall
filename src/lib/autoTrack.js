// ─── Track automático: lógica pura (sem rede, sem React) ───
// Recebe o que vem de fora (hoje: a lista do AniList já mapeada por mapAniListLists) e a biblioteca atual,
// e devolve o que mudar. Quem escreve na base de dados (o Worker) só aplica o resultado.
//
// Regras (não negociáveis):
//  • nunca baixa um estado (planejado < pausado/dropado < assistindo < completo);
//  • nunca mexe em nota, favoritos, Hall of Fame nem na frase do destaque;
//  • só reage quando o estado NO AniList mudou desde a última sincronização (state.seen) —
//    assim as tuas alterações manuais não são desfeitas;
//  • o que apagaste da biblioteca não volta a ser adicionado;
//  • correspondência duvidosa (mais de um candidato com o mesmo título) vai para a fila, não é adicionada;
//  • state.links {idRemoto: chaveNaBiblioteca} e state.ignored {idRemoto: true} vêm das tuas decisões na fila;
//  • o progresso (capítulos/episódios) só sobe: nunca apaga um valor mais alto que tenhas escrito à mão.
import { findLibraryEntry } from "./mediaIds";
import { chapterNumber } from "./progress";

export const STATUS_RANK = { planejado: 0, pausado: 1, dropado: 1, assistindo: 2, completo: 3 };

const normTitle = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function titleIndex(library) {
  const idx = new Map();
  for (const [key, it] of Object.entries(library || {})) {
    if (key.startsWith("__") || !it) continue;
    for (const t of [it.title, it.titleEn]) {
      const n = normTitle(t);
      if (!n) continue;
      const k = `${it.type || ""}|${n}`;
      if (!idx.has(k)) idx.set(k, new Set());
      idx.get(k).add(key);
    }
  }
  return idx;
}

// remote: itens do AniList (formato de mapAniListLists). state: { seen: { [id]: estadoVisto } }.
// Devolve { changes, queue, nextState }.
export function planAniListSync(remote, library, state = {}, opts = {}) {
  const { now = Date.now(), importRatings = false, types = ["manga", "manhwa", "lightnovels"], maxAdds = Infinity } = opts;
  let adds = 0;
  const seen = state.seen || {}, links = state.links || {}, ignored = state.ignored || {};
  const nextSeen = { ...seen };
  const changes = [], queue = [];
  const idx = titleIndex(library);

  for (const r of remote || []) {
    if (!r || !r.id || !types.includes(r.type)) continue;
    if (ignored[r.id]) continue; // «Ignorar esta» na fila
    const prev = seen[r.id];
    let hit = library[links[r.id]] ? { key: links[r.id], item: library[links[r.id]] } : findLibraryEntry(library, r.id, r.type); // «É esta» na fila
    if (!hit) {
      const cands = new Set();
      for (const t of [r.title, r.titleEn]) {
        const n = normTitle(t);
        if (n) (idx.get(`${r.type}|${n}`) || []).forEach(k => cands.add(k));
      }
      if (cands.size > 1) { queue.push({ reason: "ambiguous", remoteId: r.id, title: r.title, candidates: [...cands] }); continue; }
      if (cands.size === 1) { const key = [...cands][0]; hit = { key, item: library[key] }; }
    }

    if (!hit) {
      if (prev === undefined && adds >= maxAdds) continue; // limite por corrida: fica para a próxima (não marca como visto)
      nextSeen[r.id] = r.userStatus;
      if (prev !== undefined) continue; // já o tínhamos visto e deixou de estar na biblioteca → foi apagado, respeita
      adds++;
      const at = r.addedAt || now;
      changes.push({ kind: "add", id: r.id, item: { ...r, userRating: importRatings ? r.userRating : 0, addedAt: at, ...(r.userStatus === "completo" ? { completedAt: at } : {}) } });
      continue;
    }

    // Progresso (Ch. 27 / 63): só sobe. Compara com o que existe, incluindo o que escreveste à mão em «lastChapter».
    const rp = Number(r.chaptersRead) || 0;
    if (rp > 0) {
      const have = Math.max(Number(hit.item?.chaptersRead) || 0, chapterNumber(hit.item?.lastChapter));
      const total = r.totalChapters || hit.item?.totalChapters || null;
      if (rp > have) changes.push({ kind: "meta", id: hit.key, patch: { chaptersRead: rp, ...(total ? { totalChapters: total } : {}), lastChapter: r.lastChapter } });
      else if (total && !hit.item?.totalChapters) changes.push({ kind: "meta", id: hit.key, patch: { totalChapters: total } });
    }

    if (prev === r.userStatus) continue; // o AniList não mudou desde a última vez
    nextSeen[r.id] = r.userStatus;
    const cur = hit.item?.userStatus;
    if ((STATUS_RANK[r.userStatus] ?? -1) > (STATUS_RANK[cur] ?? -1)) {
      changes.push({ kind: "status", id: hit.key, from: cur || null, to: r.userStatus, ...(r.userStatus === "completo" ? { completedAt: r.addedAt || now } : {}) });
    }
  }
  return { changes, queue, nextState: { ...state, seen: nextSeen } };
}

// Aplica as mudanças a uma cópia da biblioteca (não altera a original).
export function applyChanges(library, changes) {
  const next = { ...(library || {}) };
  for (const c of changes || []) {
    if (c.kind === "add") next[c.id] = c.item;
    else if (c.kind === "meta" && next[c.id]) next[c.id] = { ...next[c.id], ...c.patch };
    else if (c.kind === "status" && next[c.id]) next[c.id] = { ...next[c.id], userStatus: c.to, ...(c.completedAt ? { completedAt: next[c.id].completedAt || c.completedAt } : {}) };
  }
  return next;
}
