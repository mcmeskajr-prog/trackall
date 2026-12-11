import { describe, it, expect } from "vitest";
import { mapAniListEntry } from "./anilistMap";

const entry = (media) => ({ status: "CURRENT", score: 0, media: { id: 7, type: "MANGA", title: { romaji: "X" }, ...media } });

describe("mapAniListEntry · tipos", () => {
  it("por defeito (importador) tudo o que é MANGA fica manga", () => {
    expect(mapAniListEntry(entry({ countryOfOrigin: "KR" })).type).toBe("manga");
    expect(mapAniListEntry(entry({ format: "NOVEL" })).type).toBe("manga");
  });
  it("com kinds: origem KR → manhwa, formato NOVEL → lightnovels, resto manga", () => {
    expect(mapAniListEntry(entry({ countryOfOrigin: "KR", format: "MANGA" }), { kinds: true }).type).toBe("manhwa");
    expect(mapAniListEntry(entry({ countryOfOrigin: "JP", format: "NOVEL" }), { kinds: true }).type).toBe("lightnovels");
    expect(mapAniListEntry(entry({ countryOfOrigin: "JP", format: "MANGA" }), { kinds: true }).type).toBe("manga");
    expect(mapAniListEntry(entry({ countryOfOrigin: "CN" }), { kinds: true }).type).toBe("manga");
  });
  it("o id continua al-manga-N em todos (não duplica o que já existe)", () => {
    expect(mapAniListEntry(entry({ countryOfOrigin: "KR" }), { kinds: true }).id).toBe("al-manga-7");
    expect(mapAniListEntry({ status: "CURRENT", media: { id: 9, type: "ANIME", title: {} } }, { kinds: true }).id).toBe("al-anime-9");
  });
});
