import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("./details", () => ({ fetchMediaDetails: vi.fn() }));
vi.mock("./smartSearch", () => ({ smartSearch: vi.fn() }));
import { toBannerImg, fetchItemImages, searchTitlesForBanner } from "./bannerImages";
import { fetchMediaDetails } from "./details";
import { smartSearch } from "./smartSearch";

describe("toBannerImg", () => {
  it("TMDB: miniatura pequena e imagem grande", () => {
    expect(toBannerImg("https://image.tmdb.org/t/p/w780/abc.jpg")).toEqual({ src: "https://image.tmdb.org/t/p/w1280/abc.jpg", thumb: "https://image.tmdb.org/t/p/w300/abc.jpg" });
  });
  it("IGDB: miniatura média e 1080p", () => {
    const r = toBannerImg("https://images.igdb.com/igdb/image/upload/t_screenshot_big/xyz.jpg");
    expect(r.src).toContain("t_1080p/xyz.jpg"); expect(r.thumb).toContain("t_screenshot_med/xyz.jpg");
  });
  it("outros e inválidos", () => {
    expect(toBannerImg("https://s4.anilist.co/b.jpg")).toEqual({ src: "https://s4.anilist.co/b.jpg", thumb: "https://s4.anilist.co/b.jpg" });
    expect(toBannerImg("")).toBeNull(); expect(toBannerImg("data:image/png;base64,xx")).toBeNull();
  });
});

describe("fetchItemImages", () => {
  beforeEach(() => { vi.clearAllMocks(); globalThis.fetch = vi.fn(() => Promise.resolve({ json: () => Promise.resolve({ backdrops: [{ file_path: "/a.jpg" }, { file_path: "/b.jpg" }] }) })); });
  it("junta backdrop, detalhes e imagens do TMDB sem repetir", async () => {
    fetchMediaDetails.mockResolvedValue({ bannerImage: "https://image.tmdb.org/t/p/w1280/a.jpg", artworks: [] });
    const r = await fetchItemImages({ id: "tmdb-filmes-1", backdrop: "https://image.tmdb.org/t/p/w780/a.jpg" });
    expect(r.map((x) => x.src)).toEqual(["https://image.tmdb.org/t/p/w1280/a.jpg", "https://image.tmdb.org/t/p/w1280/b.jpg"]);
  });
  it("sem imagens devolve lista vazia e não fica em cache", async () => {
    fetchMediaDetails.mockResolvedValue(null);
    expect(await fetchItemImages({ id: "livro-1" })).toEqual([]);
    fetchMediaDetails.mockResolvedValue({ bannerImage: "https://x.test/b.jpg" });
    expect((await fetchItemImages({ id: "livro-1" })).length).toBe(1);
  });
  it("AniList: só o banner", async () => {
    fetchMediaDetails.mockResolvedValue({ bannerImage: "https://s4.anilist.co/b.jpg" });
    expect((await fetchItemImages({ id: "al-anime-5" })).length).toBe(1);
  });
});

describe("searchTitlesForBanner", () => {
  it("junta resultados de vários tipos, sem repetidos, e ignora pesquisas curtas", async () => {
    smartSearch.mockImplementation((q, t) => Promise.resolve([{ id: `${t}-1`, title: "A" }, { id: "dup", title: "D" }]));
    const r = await searchTitlesForBanner("frieren");
    expect(r.filter((x) => x.id === "dup").length).toBe(1);
    expect(r.length).toBe(6);
    expect(await searchTitlesForBanner("a")).toEqual([]);
  });
});
