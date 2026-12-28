import { describe, it, expect } from "vitest";
import { computeWrapped } from "./wrapped.js";

const D = (m, d, h = 12) => new Date(2026, m - 1, d, h).getTime();
const mk = (id, type, at, extra = {}) => [id, { id, type, title: `T ${id}`, userStatus: "completo", addedAt: at, ...extra }];
const lib = (...rows) => Object.fromEntries(rows);

describe("computeWrapped", () => {
  it("só conta completos com data em 2026 e avisa dos sem data", () => {
    const w = computeWrapped(lib(
      mk("a", "anime", D(1, 5)), mk("b", "anime", D(12, 31, 23)),
      mk("c", "filmes", new Date(2025, 11, 31, 23).getTime()), mk("d", "filmes", new Date(2027, 0, 1, 1).getTime()),
      mk("e", "jogos", undefined), ["f", { id: "f", type: "anime", userStatus: "planejado", addedAt: D(2, 2) }], ["__notes__", { addedAt: D(3, 3) }],
    ));
    expect(w.total).toBe(2);
    expect(w.byType.anime).toBe(2);
    expect(w.undated).toBe(1);
  });

  it("melhores ordenados por nota, por categoria e pior nota", () => {
    const w = computeWrapped(lib(mk("a", "anime", D(1, 1), { userRating: 9 }), mk("b", "anime", D(1, 2), { userRating: 10 }), mk("c", "filmes", D(1, 3), { userRating: 3 }), mk("d", "filmes", D(1, 4))));
    expect(w.best.map(x => x.id)).toEqual(["b", "a", "c"]);
    expect(w.topByType.anime.map(x => x.id)).toEqual(["b", "a"]);
    expect(w.worst.id).toBe("c");
  });

  it("mês mais ativo e histograma", () => {
    const w = computeWrapped(lib(mk("a", "anime", D(10, 1)), mk("b", "anime", D(10, 9)), mk("c", "anime", D(3, 9))));
    expect(w.months[9]).toBe(2);
    expect(w.busiestMonth).toMatchObject({ month: 9, count: 2 });
  });

  it("sequência de dias seguidos (repetições contam) e maratona de 7 dias", () => {
    const w = computeWrapped(lib(mk("a", "anime", D(5, 1)), mk("b", "anime", D(5, 2)), mk("c", "anime", D(5, 4), { revisions: [{ at: D(5, 3) }] }), mk("d", "anime", D(5, 20))));
    expect(w.streak.days).toBe(4);
    expect(w.marathon.count).toBe(3);
  });

  it("géneros, reviews do ano e repetições", () => {
    const w = computeWrapped(lib(
      mk("a", "anime", D(2, 1), { genres: ["Ação", "Drama"], userRating: 8, review: "boa", reviewAt: D(2, 1) }),
      mk("b", "anime", D(2, 2), { genres: [{ name: "Ação" }], review: "velha", reviewAt: new Date(2025, 1, 1).getTime() }),
      mk("c", "filmes", D(2, 3), { revisions: [{ at: D(6, 1) }, { at: D(7, 1) }, { at: new Date(2027, 1, 1).getTime() }] }),
    ));
    expect(w.genres[0]).toMatchObject({ name: "Ação", count: 2 });
    expect(w.reviews.map(r => r.id)).toEqual(["a"]);
    expect(w.repeats.events).toBe(2);
    expect(w.repeats.list[0]).toMatchObject({ id: "c", times: 3 });
  });

  it("tu vs comunidade e primeiro/último", () => {
    const w = computeWrapped(lib(mk("a", "anime", D(1, 2), { userRating: 10, score: 6.8 }), mk("b", "anime", D(12, 30), { userRating: 3, score: 7.6 }), mk("c", "anime", D(6, 6), { userRating: 7, score: 7 })));
    expect(w.community.above.id).toBe("a");
    expect(w.community.below.id).toBe("b");
    expect(w.firstLast.first.id).toBe("a");
    expect(w.firstLast.last.id).toBe("b");
  });

  it("capas do ano: sem repetidas, só com capa, e a primeira de cada categoria", () => {
    const w = computeWrapped(lib(mk("a", "anime", D(1, 1), { cover: "A", userRating: 5 }), mk("b", "anime", D(1, 2), { cover: "B", userRating: 9 }), mk("c", "filmes", D(1, 3), { cover: "B" }), mk("d", "filmes", D(1, 4))));
    expect(w.covers).toEqual(["B", "A"]);
    expect(w.coverByType).toEqual({ anime: "B", filmes: "B" });
  });

  it("capas por mês, género e maratona; média do ano", () => {
    const w = computeWrapped(lib(mk("a", "anime", D(5, 1), { cover: "A", userRating: 8, genres: ["Ação"] }), mk("b", "anime", D(5, 2), { cover: "B", userRating: 10, genres: ["Ação"] }), mk("c", "anime", D(9, 9), { cover: "C", userRating: 6 })));
    expect(w.busiestMonth.covers).toEqual(["B", "A"]);
    expect(w.marathon.covers).toEqual(["B", "A"]);
    expect(w.genres[0].covers).toEqual(["B", "A"]);
    expect(w.avgRating).toBe(8);
  });

  it("nota da comunidade em 0–100 é passada para 0–10", () => {
    const w = computeWrapped(lib(mk("a", "manga", D(1, 1), { userRating: 6.5, score: 82 }), mk("b", "anime", D(1, 2), { userRating: 8, score: 8 }), mk("c", "anime", D(1, 3), { userRating: 5, score: 250 })));
    expect(w.community.below).toMatchObject({ id: "a", score: 8.2 });
    expect(w.community.avgPublic).toBeCloseTo(8.1, 5);
    expect(w.community.avgMine).toBeCloseTo(7.25, 5);
  });

  it("biblioteca vazia não rebenta", () => {
    const w = computeWrapped({});
    expect(w.isEmpty).toBe(true);
    expect(w.streak).toBeNull();
    expect(w.community).toBeNull();
  });
});
