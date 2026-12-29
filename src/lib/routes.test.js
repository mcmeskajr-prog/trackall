import { describe, it, expect } from "vitest";
import { parseRoute, buildHash } from "./routes";

const tabs = ["anime", "manga", "filmes", "jogos", "visualnovels"];

describe("endereço ↔ separador", () => {
  it("início, biblioteca e perfil", () => {
    expect(parseRoute("", tabs)).toEqual({ view: "home", tab: null });
    expect(parseRoute("#/", tabs)).toEqual({ view: "home", tab: null });
    expect(parseRoute("#/profile", tabs)).toEqual({ view: "profile", tab: null });
    expect(parseRoute("#/library", tabs)).toEqual({ view: "library", tab: "all" });
    expect(parseRoute("#/library/anime", tabs)).toEqual({ view: "library", tab: "anime" });
  });
  it("tipos em inglês no endereço (ids internos em português)", () => {
    expect(parseRoute("#/library/games", tabs)).toEqual({ view: "library", tab: "jogos" });
    expect(parseRoute("#/library/movies", tabs)).toEqual({ view: "library", tab: "filmes" });
    expect(parseRoute("#/library/visual-novels", tabs)).toEqual({ view: "library", tab: "visualnovels" });
    expect(buildHash("library", "jogos")).toBe("#/library/games");
    expect(buildHash("library", "visualnovels")).toBe("#/library/visual-novels");
    expect(buildHash("library", "anime")).toBe("#/library/anime");
  });
  it("links antigos com o id em português continuam a abrir", () => {
    expect(parseRoute("#/library/jogos", tabs)).toEqual({ view: "library", tab: "jogos" });
  });
  it("tipo desconhecido na biblioteca cai para «todos»", () => {
    expect(parseRoute("#/library/xyz", tabs)).toEqual({ view: "library", tab: "all" });
  });
  it("não é nosso: hashes de outras coisas e vistas desconhecidas", () => {
    expect(parseRoute("#access_token=abc&type=recovery", tabs)).toBeNull();
    expect(parseRoute("#/nothing", tabs)).toBeNull();
  });
  it("constrói o hash", () => {
    expect(buildHash("home", "all")).toBe("");
    expect(buildHash("library", "all")).toBe("#/library");
    expect(buildHash("library", "manga")).toBe("#/library/manga");
    expect(buildHash("profile", "manga")).toBe("#/profile");
    expect(buildHash("search", "anime")).toBe("#/search");
  });
  it("coleção aberta não tem endereço próprio", () => {
    expect(buildHash("collection", "all")).toBeNull();
  });
  it("ida e volta", () => {
    for (const [v, t] of [["home", null], ["explore", null], ["friends", null], ["library", "filmes"], ["library", "all"]]) {
      const r = parseRoute(buildHash(v, t || "all"), tabs);
      expect(r.view).toBe(v);
      if (v === "library") expect(r.tab).toBe(t || "all");
    }
  });
});
