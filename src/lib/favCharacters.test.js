import { describe, it, expect } from "vitest";
import { normalizeChars, addChar, removeChar, moveChar, charMediaItem, MAX_CHARS } from "./favCharacters";

describe("favCharacters", () => {
  it("limita a 3, tira duplicados e base64", () => {
    const l = normalizeChars([
      { id: "a", name: "Aria", img: "https://x/a.jpg" },
      { id: "a", name: "Aria repetida" },
      { id: "b", name: "Kenji", img: "data:image/png;base64,AAAA" },
      { id: "c", name: "Mira" },
      { id: "d", name: "Rei" },
    ]);
    expect(l.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(l[1].img).toBe("");
    expect(MAX_CHARS).toBe(3);
  });
  it("ignora entradas sem nome e valores inválidos", () => {
    expect(normalizeChars([{ id: "x" }, null, 4])).toEqual([]);
    expect(normalizeChars(undefined)).toEqual([]);
  });
  it("adiciona, remove e muda a ordem", () => {
    let l = addChar([], { id: "a", name: "A" });
    l = addChar(l, { id: "b", name: "B" });
    expect(moveChar(l, 0, 1).map((c) => c.id)).toEqual(["b", "a"]);
    expect(removeChar(l, "a").map((c) => c.id)).toEqual(["b"]);
    expect(addChar(addChar(addChar(l, { id: "c", name: "C" }), { id: "d", name: "D" }), { id: "e", name: "E" }).length).toBe(3);
  });
  it("guarda a obra de origem e abre-a (biblioteca primeiro, senão pelo id)", () => {
    const [c] = normalizeChars([{ id: "a", name: "Levi", from: "Shingeki", mediaId: "al-anime-16498", mediaType: "anime" }]);
    expect(c.mediaId).toBe("al-anime-16498");
    expect(normalizeChars([{ id: "b", name: "X" }])[0].mediaId).toBeUndefined();
    const find = (lib, id) => (lib[id] ? { key: id, item: lib[id] } : null);
    expect(charMediaItem(c, { "al-anime-16498": { id: "al-anime-16498", title: "meu" } }, find).title).toBe("meu");
    expect(charMediaItem(c, {}, find)).toMatchObject({ id: "al-anime-16498", title: "Shingeki", type: "anime" });
    expect(charMediaItem({ id: "z", name: "Sem obra" }, {}, find)).toBeNull();
  });
});
