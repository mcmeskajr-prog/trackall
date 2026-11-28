import { describe, it, expect, vi, afterEach } from "vitest";
import { searchPage, SEARCH_PAGED_TYPES } from "./smartSearch";
import { buildVndbSearchBody } from "./vndb";

afterEach(() => vi.restoreAllMocks());

describe("Carregar mais na pesquisa", () => {
  it("VNDB pede a página certa", () => {
    expect(buildVndbSearchBody("x", 3).page).toBe(3);
    expect(buildVndbSearchBody("x").page).toBe(1);
  });
  it("AniList envia a página nas variáveis", async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { Page: { media: [{ id: 9, title: { romaji: "A" }, coverImage: {}, startDate: {} }] } } }) });
    vi.stubGlobal("fetch", f);
    const r = await searchPage("naruto", "anime", {}, 3);
    expect(JSON.parse(f.mock.calls[0][1].body).variables.p).toBe(3);
    expect(r.length).toBe(1);
  });
  it("TMDB pede a página certa e IGDB o offset", async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) });
    vi.stubGlobal("fetch", f);
    await searchPage("dune", "filmes", {}, 4);
    f.mockClear();
    await searchPage("dune", "filmes", { workerUrl: "https://w.test" }, 4);
    expect(f.mock.calls[0][0]).toContain("page=4");
    f.mockClear();
    await searchPage("ff", "jogos", { workerUrl: "https://w.test" }, 3);
    expect(f.mock.calls[0][1].body).toContain("offset 48");
  });
  it("tipos sem paginação devolvem vazio", async () => {
    expect(SEARCH_PAGED_TYPES).not.toContain("livros");
    expect(await searchPage("x", "livros", {}, 2)).toEqual([]);
  });
});
