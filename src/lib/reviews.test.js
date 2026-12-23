import { describe, it, expect } from "vitest";
import { notesMapOf, mergeNotes, legacyNoteIds, withoutPrivateNote, applyNote, reviewOf, reviewSnippet, MAX_REVIEW } from "./reviews";

describe("reviews", () => {
  it("notesMapOf ignora vazios e linhas especiais", () => {
    expect(notesMapOf({ a: { userNote: " olá " }, b: { userNote: "  " }, c: {}, __x: { userNote: "x" } })).toEqual({ a: "olá" });
  });
  it("mergeNotes: a linha __notes__ ganha ao texto antigo", () => {
    const m = mergeNotes({ a: { title: "A", userNote: "velha" }, b: { title: "B" } }, { a: "nova", b: "b!" });
    expect(m.a.userNote).toBe("nova"); expect(m.b.userNote).toBe("b!");
  });
  it("mergeNotes sem notas deixa tudo igual", () => {
    const lib = { a: { title: "A" } };
    expect(mergeNotes(lib, {}).a).toBe(lib.a);
  });
  it("legacyNoteIds encontra notas ainda dentro do item", () => {
    expect(legacyNoteIds({ a: { userNote: "x" }, b: { userNote: "" }, c: {} })).toEqual(["a"]);
  });
  it("withoutPrivateNote tira userNote e mantém o resto", () => {
    expect(withoutPrivateNote({ title: "A", userNote: "x", userRating: 9 })).toEqual({ title: "A", userRating: 9 });
    const it = { title: "A" }; expect(withoutPrivateNote(it)).toBe(it);
  });
  it("applyNote: partilhado vai para review, privado para userNote, nunca as duas", () => {
    expect(applyNote({ t: 1, userNote: "a" }, " olá ", true)).toEqual({ t: 1, review: "olá" });
    expect(applyNote({ t: 1, review: "a" }, "olá", false)).toEqual({ t: 1, userNote: "olá" });
    expect(applyNote({ t: 1, review: "a", userNote: "b" }, "  ", true)).toEqual({ t: 1 });
  });
  it("applyNote corta a review nos 500 caracteres", () => {
    expect(applyNote({}, "x".repeat(900), true).review.length).toBe(MAX_REVIEW);
  });
  it("reviewOf e reviewSnippet", () => {
    expect(reviewOf({ review: " ok " })).toBe("ok"); expect(reviewOf({})).toBe("");
    expect(reviewSnippet("curto")).toBe("curto");
    const s = reviewSnippet("palavra ".repeat(60), 40); expect(s.length).toBeLessThanOrEqual(41); expect(s.endsWith("…")).toBe(true);
  });
});
