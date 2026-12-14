import { describe, it, expect } from "vitest";
import { planAniListSync, applyChanges } from "./autoTrack";

const R = (n, status, extra = {}) => ({ id: `al-manga-${n}`, type: "manga", title: `Obra ${n}`, titleEn: "", userStatus: status, userRating: 9, ...extra });
const NOW = 1_700_000_000_000;
const plan = (remote, lib = {}, state = {}, o = {}) => planAniListSync(remote, lib, state, { now: NOW, ...o });

describe("planAniListSync", () => {
  it("adiciona itens novos, sem importar a nota", () => {
    const { changes, nextState } = plan([R(1, "assistindo")]);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ kind: "add", id: "al-manga-1", item: { userStatus: "assistindo", userRating: 0, addedAt: NOW } });
    expect(nextState.seen["al-manga-1"]).toBe("assistindo");
  });
  it("importa a nota só se pedido", () => {
    expect(plan([R(1, "completo")], {}, {}, { importRatings: true }).changes[0].item.userRating).toBe(9);
  });
  it("respeita o limite de adições por corrida e deixa o resto para a seguinte", () => {
    const first = plan([R(1, "completo"), R(2, "completo"), R(3, "completo")], {}, {}, { maxAdds: 2 });
    expect(first.changes.map(c => c.id)).toEqual(["al-manga-1", "al-manga-2"]);
    expect(first.nextState.seen["al-manga-3"]).toBeUndefined();
    const lib = applyChanges({}, first.changes);
    expect(plan([R(1, "completo"), R(2, "completo"), R(3, "completo")], lib, first.nextState, { maxAdds: 2 }).changes.map(c => c.id)).toEqual(["al-manga-3"]);
  });
  it("só trata os tipos pedidos (manga por defeito)", () => {
    expect(plan([{ ...R(2, "completo"), type: "anime" }]).changes).toEqual([]);
    expect(plan([{ ...R(2, "completo"), type: "anime" }], {}, {}, { types: ["anime"] }).changes).toHaveLength(1);
  });
  it("sobe o estado quando o AniList mudou", () => {
    const lib = { "al-manga-1": { id: "al-manga-1", type: "manga", title: "Obra 1", userStatus: "assistindo", userRating: 7 } };
    const { changes } = plan([R(1, "completo")], lib, { seen: { "al-manga-1": "assistindo" } });
    expect(changes).toEqual([{ kind: "status", id: "al-manga-1", from: "assistindo", to: "completo", completedAt: NOW }]);
  });
  it("nunca baixa o estado nem toca na nota", () => {
    const lib = { "al-manga-1": { id: "al-manga-1", type: "manga", title: "Obra 1", userStatus: "completo", userRating: 7 } };
    const { changes, nextState } = plan([R(1, "assistindo")], lib, { seen: { "al-manga-1": "completo" } });
    expect(changes).toEqual([]);
    expect(nextState.seen["al-manga-1"]).toBe("assistindo");
    expect(applyChanges(lib, changes)["al-manga-1"].userRating).toBe(7);
  });
  it("não desfaz alterações manuais se o AniList não mudou", () => {
    const lib = { "al-manga-1": { id: "al-manga-1", type: "manga", title: "Obra 1", userStatus: "planejado" } };
    expect(plan([R(1, "completo")], lib, { seen: { "al-manga-1": "completo" } }).changes).toEqual([]);
  });
  it("o que foi apagado da biblioteca não volta", () => {
    expect(plan([R(1, "assistindo")], {}, { seen: { "al-manga-1": "assistindo" } }).changes).toEqual([]);
  });
  it("liga por título a um item já existente com outro id (sem duplicar)", () => {
    const lib = { "m-99": { id: "m-99", type: "manga", title: "obra 1!", userStatus: "planejado" } };
    const { changes } = plan([R(1, "assistindo")], lib);
    expect(changes).toEqual([{ kind: "status", id: "m-99", from: "planejado", to: "assistindo" }]);
  });
  it("título com mais de um candidato vai para a fila", () => {
    const lib = { a: { type: "manga", title: "Obra 1" }, b: { type: "manga", title: "Obra 1" } };
    const { changes, queue, nextState } = plan([R(1, "assistindo")], lib);
    expect(changes).toEqual([]);
    expect(queue[0]).toMatchObject({ reason: "ambiguous", remoteId: "al-manga-1" });
    expect(queue[0].candidates.sort()).toEqual(["a", "b"]);
    expect(nextState.seen["al-manga-1"]).toBeUndefined();
  });
  it("ignora linhas especiais (__) ao ligar por título", () => {
    const lib = { __hall_of_fame__: { type: "manga", title: "Obra 1" } };
    expect(plan([R(1, "assistindo")], lib).changes[0].kind).toBe("add");
  });
  it("usa a ligação escolhida na fila e respeita «ignorar»", () => {
    const lib = { a: { type: "manga", title: "Obra 1", userStatus: "planejado" }, b: { type: "manga", title: "Obra 1", userStatus: "planejado" } };
    expect(plan([R(1, "assistindo")], lib, { links: { "al-manga-1": "b" } }).changes).toEqual([{ kind: "status", id: "b", from: "planejado", to: "assistindo" }]);
    expect(plan([R(1, "assistindo")], lib, { ignored: { "al-manga-1": true } })).toMatchObject({ changes: [], queue: [] });
  });
  it("é idempotente: segunda corrida com o estado novo não muda nada", () => {
    const first = plan([R(1, "assistindo"), R(2, "completo")]);
    const lib = applyChanges({}, first.changes);
    expect(plan([R(1, "assistindo"), R(2, "completo")], lib, first.nextState).changes).toEqual([]);
  });
});

describe("applyChanges", () => {
  it("não altera a biblioteca original e preserva a data de conclusão existente", () => {
    const lib = { x: { id: "x", userStatus: "assistindo", completedAt: 5 } };
    const out = applyChanges(lib, [{ kind: "status", id: "x", from: "assistindo", to: "completo", completedAt: 99 }]);
    expect(lib.x.userStatus).toBe("assistindo");
    expect(out.x).toMatchObject({ userStatus: "completo", completedAt: 5 });
  });
});

describe("progresso (capítulos)", () => {
  const rem = (over = {}) => ({ id: "al-manga-1", type: "manhwa", title: "X", userStatus: "assistindo", chaptersRead: 27, totalChapters: 63, lastChapter: "Ch. 27", ...over });
  it("preenche o capítulo e o total quando a obra já existe sem progresso", () => {
    const lib = { "al-manga-1": { id: "al-manga-1", type: "manhwa", title: "X", userStatus: "assistindo" } };
    const { changes } = planAniListSync([rem()], lib, { seen: { "al-manga-1": "assistindo" } }, { types: ["manhwa"] });
    expect(changes).toEqual([{ kind: "meta", id: "al-manga-1", patch: { chaptersRead: 27, totalChapters: 63, lastChapter: "Ch. 27" } }]);
  });
  it("só sobe: um valor mais alto escrito à mão mantém-se", () => {
    const lib = { "al-manga-1": { id: "al-manga-1", type: "manhwa", title: "X", userStatus: "assistindo", lastChapter: "Cap. 40" } };
    const { changes } = planAniListSync([rem()], lib, { seen: { "al-manga-1": "assistindo" } }, { types: ["manhwa"] });
    expect(changes.find(c => c.kind === "meta" && c.patch.lastChapter)).toBeUndefined();
  });
  it("sobe quando o AniList está à frente", () => {
    const lib = { "al-manga-1": { id: "al-manga-1", type: "manhwa", title: "X", userStatus: "assistindo", chaptersRead: 10, totalChapters: 63, lastChapter: "Ch. 10" } };
    const { changes } = planAniListSync([rem({ chaptersRead: 12, lastChapter: "Ch. 12" })], lib, { seen: { "al-manga-1": "assistindo" } }, { types: ["manhwa"] });
    expect(changes).toEqual([{ kind: "meta", id: "al-manga-1", patch: { chaptersRead: 12, totalChapters: 63, lastChapter: "Ch. 12" } }]);
  });
  it("não faz nada se o progresso é igual", () => {
    const lib = { "al-manga-1": { id: "al-manga-1", type: "manhwa", title: "X", userStatus: "assistindo", chaptersRead: 27, totalChapters: 63, lastChapter: "Ch. 27" } };
    expect(planAniListSync([rem()], lib, { seen: { "al-manga-1": "assistindo" } }, { types: ["manhwa"] }).changes).toEqual([]);
  });
  it("obra nova já entra com o progresso", () => {
    const { changes } = planAniListSync([rem()], {}, {}, { types: ["manhwa"] });
    expect(changes[0].item).toMatchObject({ chaptersRead: 27, totalChapters: 63, lastChapter: "Ch. 27" });
  });
});
