import { describe, it, expect } from "vitest";
import { stripPersonal } from "./friendItem";

describe("stripPersonal (título aberto a partir de um amigo)", () => {
  const friendRow = {
    id: "bs2", userId: "u1", title: "Black Souls II", type: "jogos", year: "2025", cover: "https://x/c.jpg", thumbnailUrl: "https://x/t.jpg", synopsis: "…", genres: ["RPG"],
    customCover: "https://x/mine.jpg", userStatus: "completo", userRating: 10, addedAt: 5, completedAt: 6, review: "ótimo", reviewAt: 7, hasReview: true, revisions: [{ at: 9 }], again: 2, userNote: "n", importedFrom: "x",
  };
  const out = stripPersonal(friendRow);

  it("tira a capa personalizada, a review, as datas, o estado e as repetições do amigo", () => {
    ["customCover", "review", "reviewAt", "hasReview", "revisions", "again", "userStatus", "userRating", "addedAt", "completedAt", "userNote", "userId", "importedFrom"]
      .forEach(k => expect(out).not.toHaveProperty(k));
  });
  it("mantém o que identifica o título", () => {
    expect(out).toMatchObject({ id: "bs2", title: "Black Souls II", type: "jogos", year: "2025", cover: "https://x/c.jpg", thumbnailUrl: "https://x/t.jpg", synopsis: "…" });
  });
  it("não mexe no objeto original", () => {
    expect(friendRow.customCover).toBe("https://x/mine.jpg");
  });
  it("aceita null/undefined", () => {
    expect(stripPersonal(null)).toEqual({});
  });
});
