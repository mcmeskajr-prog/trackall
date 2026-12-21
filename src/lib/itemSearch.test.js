import { describe, it, expect, vi } from "vitest";
import { searchLibraryItems, mapAniChar, mapPerson, mapComicChar, makeManualItem, searchPicker, searchCharacters, normText } from "./itemSearch";

const lib = {
  a: { id: "al-anime-1", title: "Shadow Slave", type: "manga", year: "2022", completedAt: 5 },
  b: { id: "al-anime-2", title: "The Shadow House", type: "anime", titleEn: "Shadow House", updatedAt: 9 },
  c: { id: "igdb-3", title: "Black Souls II", type: "jogos", customCover: "https://x/c.jpg" },
  d: { id: "__hall_of_fame__", title: "x", type: "manga" },
};

describe("searchLibraryItems", () => {
  it("sem texto devolve os mais recentes e ignora linhas especiais", () => {
    const r = searchLibraryItems(lib, "");
    expect(r.map((i) => i.id)).toEqual(["al-anime-2", "al-anime-1", "igdb-3"]);
  });
  it("começa-por vem antes de contém, sem acentos nem maiúsculas", () => {
    const r = searchLibraryItems(lib, "sháDow");
    expect(r[0].id).toBe("al-anime-1");
    expect(r.map((i) => i.id)).toContain("al-anime-2");
  });
  it("filtra por tipo e usa a capa personalizada", () => {
    const r = searchLibraryItems(lib, "", { type: "jogos" });
    expect(r).toHaveLength(1);
    expect(r[0].cover).toBe("https://x/c.jpg");
  });
  it("aceita uma lista e devolve vazio sem correspondência", () => {
    expect(searchLibraryItems(Object.values(lib), "zzz")).toEqual([]);
  });
});

describe("mapeamentos", () => {
  it("personagem do AniList liga à obra e mantém o id antigo", () => {
    const m = mapAniChar({ id: 7, name: { full: "Saber" }, image: { large: "u" }, media: { nodes: [{ id: 9, type: "ANIME", title: { romaji: "Fate" } }] } });
    expect(m).toMatchObject({ id: "alchar-7", title: "Saber", subtitle: "Fate", mediaId: "al-anime-9", itemType: "character" });
  });
  it("personagem sem obra não parte", () => {
    expect(mapAniChar({ id: 1, name: { full: "X" } })).toMatchObject({ mediaId: null, mediaType: null });
  });
  it("pessoa e personagem de comics", () => {
    expect(mapPerson({ id: 3, name: "A", profile_path: "/p.jpg", known_for_department: "Acting" })).toMatchObject({ id: "tmdbperson-3", subtitle: "Ator/Atriz", itemType: "person" });
    expect(mapComicChar({ id: 4, name: "B", publisher: { name: "DC" } })).toMatchObject({ id: "cvchar-4", subtitle: "DC" });
  });
});

describe("makeManualItem", () => {
  it("cria personagem ligada a uma obra", () => {
    const m = makeManualItem({ title: "  Eu  ", cover: "https://i", link: { id: "al-anime-1", title: "Shadow Slave", type: "manga" } });
    expect(m).toMatchObject({ title: "Eu", itemType: "character", type: "personagem", mediaId: "al-anime-1", subtitle: "Shadow Slave", manual: true });
    expect(m.id.startsWith("manual-")).toBe(true);
  });
  it("sem nome não cria; outro tipo é 'manual'", () => {
    expect(makeManualItem({ title: "  " })).toBeNull();
    expect(makeManualItem({ title: "Algo", kind: "other" })).toMatchObject({ itemType: "manual", type: "manual", mediaId: null });
  });
  it("dois itens seguidos têm ids diferentes", () => {
    expect(makeManualItem({ title: "A" }).id).not.toBe(makeManualItem({ title: "A" }).id);
  });
});

describe("pesquisa de rede", () => {
  it("o texto vai como variável e nunca dentro da pergunta", async () => {
    const fetchAniList = vi.fn().mockResolvedValue({ data: { Page: { characters: [] } } });
    await searchCharacters('a"}) { x', "https://w", { fetchAniList });
    const body = JSON.parse(fetchAniList.mock.calls[0][1]);
    expect(body.variables.q).toBe('a"}) { x');
    expect(body.query).not.toContain("a\"})");
  });
  it("busca curta ou vazia não vai à rede", async () => {
    const media = { aniList: vi.fn() };
    expect(await searchPicker("anime", "a", {}, { media })).toEqual([]);
    expect(media.aniList).not.toHaveBeenCalled();
  });
  it("anime mapeia para o formato comum, e a rede a falhar dá lista vazia", async () => {
    const ok = { aniList: vi.fn().mockResolvedValue([{ id: "al-anime-1", title: "Fate", cover: "c", year: "2006", extra: "Studio", type: "anime" }]) };
    expect(await searchPicker("anime", "fate", {}, { media: ok })).toEqual([{ id: "al-anime-1", title: "Fate", cover: "c", subtitle: "2006 · Studio", type: "anime", itemType: "media" }]);
    const bad = { aniList: vi.fn().mockRejectedValue(new Error("x")) };
    expect(await searchPicker("anime", "fate", {}, { media: bad })).toEqual([]);
    expect(await searchPicker("anime", "fate", {}, { media: { aniList: vi.fn().mockResolvedValue(null) } })).toEqual([]);
  });
  it("personagens juntam AniList e comics", async () => {
    const r = await searchPicker("personagens", "bat", {}, {
      fetchAniList: vi.fn().mockResolvedValue({ data: { Page: { characters: [{ id: 1, name: { full: "Bat" }, media: { nodes: [] } }] } } }),
      comicChars: vi.fn().mockResolvedValue([mapComicChar({ id: 2, name: "Batman" })]),
    });
    expect(r.map((i) => i.id)).toEqual(["alchar-1", "cvchar-2"]);
  });
  it("normText", () => { expect(normText("  Ação!! Épica ")).toBe("acao epica"); });
});
