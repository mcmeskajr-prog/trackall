import { describe, it, expect } from "vitest";
import { pickTmdbMatch, mergeResolved, resolveLetterboxd, isLetterboxdStub } from "./letterboxdResolve";

const R = (id, title, year) => ({ id: `tmdb-filmes-${id}`, title, year: String(year), cover: "c", backdrop: "b", synopsis: "s", score: 7 });
describe("letterboxdResolve", () => {
  it("escolhe o mesmo título e ano", () => {
    const m = pickTmdbMatch([R(1, "Dune", 1984), R(2, "Dune", 2021)], "Dune", 2021);
    expect(m.id).toBe("tmdb-filmes-2");
  });
  it("aceita ±1 ano e ignora acentos/maiúsculas", () => {
    expect(pickTmdbMatch([R(3, "Amélie", 2002)], "amelie", 2001).id).toBe("tmdb-filmes-3");
  });
  it("não escolhe um filme diferente só por ser o primeiro", () => {
    expect(pickTmdbMatch([R(4, "Other Movie", 2020)], "Shrek the Halls", 2007)).toBeNull();
    expect(pickTmdbMatch([R(5, "Shrek", 2001)], "Shrek the Halls", 2007)).toBeNull();
  });
  it("sem ano, aceita o primeiro com o mesmo título", () => {
    expect(pickTmdbMatch([R(6, "Heat", 1995)], "Heat", undefined).id).toBe("tmdb-filmes-6");
  });
  it("mergeResolved mantém o que é teu", () => {
    const m = mergeResolved({ id: "lb-x-2007", title: "X", userStatus: "completo", userRating: 8, addedAt: 5 }, R(9, "X", 2007));
    expect(m).toMatchObject({ id: "tmdb-filmes-9", userStatus: "completo", userRating: 8, addedAt: 5, cover: "c" });
  });
  it("resolveLetterboxd conta os que ficaram por resolver", async () => {
    const items = [{ id: "lb-a", title: "A", year: 2000 }, { id: "lb-b", title: "B", year: 2001 }];
    const search = async (t) => (t === "A" ? [R(1, "A", 2000)] : []);
    const { items: out, missed } = await resolveLetterboxd(items, { search });
    expect(out[0].id).toBe("tmdb-filmes-1"); expect(out[1].id).toBe("lb-b"); expect(missed).toBe(1);
  });
  it("isLetterboxdStub", () => { expect(isLetterboxdStub({ id: "lb-x-1" })).toBe(true); expect(isLetterboxdStub({ id: "tmdb-filmes-1" })).toBe(false); });
});
