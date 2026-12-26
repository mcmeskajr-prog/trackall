// «Completar outra vez»: cada revisão fica em item.revisions = [{ at, rating? }] (timestamps em ms).
// A entrada original (addedAt) mantém-se; as revisões só aparecem como linhas extra no Diário.
// Os números do perfil contam TÍTULOS (revisões não os inflacionam); o Diário e a sequência contam as vezes.

export const dayStamp = (y, m, d) => new Date(y, m, d, 12, 0, 0, 0).getTime(); // meio-dia: evita saltos de fuso/horário de verão

export function revisionsOf(item) {
  const r = item && Array.isArray(item.revisions) ? item.revisions : [];
  return r.filter(x => x && Number.isFinite(Number(x.at)) && Number(x.at) > 0).map(x => ({ at: Number(x.at), rating: Number(x.rating) > 0 ? Number(x.rating) : 0 })).sort((a, b) => a.at - b.at);
}

// Devolve o item atualizado com mais uma revisão. rating > 0 passa a ser a nota atual do item.
export function addRevision(item, { at, rating } = {}) {
  const when = Number(at) > 0 ? Number(at) : Date.now();
  const next = [...revisionsOf(item), { at: when, ...(Number(rating) > 0 ? { rating: Number(rating) } : {}) }].sort((a, b) => a.at - b.at);
  const out = { ...item, revisions: next };
  if (Number(rating) > 0) out.userRating = Number(rating);
  return out;
}

// Remove só a revisão n.º `index` (posição em revisionsOf, ordenada por data). A entrada original e o item mantêm-se.
export function removeRevision(item, index) {
  const list = revisionsOf(item);
  if (!(index >= 0 && index < list.length)) return item;
  return { ...item, revisions: list.filter((_, i) => i !== index) };
}

// Para o Diário: lista de completados + uma linha extra por revisão (com _revision = 2, 3, …).
// Cada linha leva _k (chave única). Ordem: mais recente primeiro.
export function expandDiary(items) {
  const out = [];
  (items || []).forEach(it => {
    if (it.userStatus !== "completo") return;
    if (it.addedAt) out.push({ ...it, _k: `${it.id}`, _revision: 1 });
    revisionsOf(it).forEach((r, i) => out.push({ ...it, addedAt: r.at, userRating: r.rating || it.userRating, _k: `${it.id}#${i + 2}`, _revision: i + 2 }));
  });
  return out.sort((a, b) => b.addedAt - a.addedAt);
}

// Para o feed dos amigos: cada «completar outra vez» vira um evento próprio (again = 2, 3, …), no dia em que aconteceu.
// `row` é a linha leve do feed ({ id, userId, userStatus, addedAt, userRating, review, reviewAt, hasReview, revisions }).
// A review é do item (uma só): fica no evento mais recente que não seja posterior ao dia em que foi escrita; sem data de review, no original.
export function expandFriendRevisions(rows, dayMs = 86400000) {
  const out = [];
  (rows || []).forEach(row => {
    const revs = row.userStatus === "completo" ? revisionsOf({ revisions: row.revisions }) : [];
    const { revisions, ...base } = row;
    if (!revs.length) { out.push(base); return; }
    const events = [{ ...base, again: 0 }, ...revs.map((r, i) => ({ ...base, addedAt: r.at, userRating: r.rating || base.userRating, again: i + 2 }))];
    let owner = 0;
    if (base.review && base.reviewAt > 0) events.forEach((e, i) => { if (e.addedAt <= base.reviewAt + dayMs) owner = i; });
    events.forEach((e, i) => out.push(i === owner ? e : { ...e, review: "", hasReview: false, reviewAt: 0 }));
  });
  return out;
}
