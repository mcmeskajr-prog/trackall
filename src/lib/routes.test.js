import { describe, it, expect } from "vitest";
import { parseRoute, buildHash } from "./routes";

const tabs = ["anime", "manga", "filmes"];

describe("endereço ↔ separador", () => {
  it("início, biblioteca e perfil", () => {
    expect(parseRoute("", tabs)).toEqual({ view: "home", tab: null });
    expect(parseRoute("#/", tabs)).toEqual({ view: "home", tab: null });
    expect(parseRoute("#/perfil", tabs)).toEqual({ view: "profile", tab: null });
    expect(parseRoute("#/biblioteca", tabs)).toEqual({ view: "library", tab: "all" });
    expect(parseRoute("#/biblioteca/anime", tabs)).toEqual({ view: "library", tab: "anime" });
  });
  it("tipo desconhecido na biblioteca cai para «todos»", () => {
    expect(parseRoute("#/biblioteca/xyz", tabs)).toEqual({ view: "library", tab: "all" });
  });
  it("não é nosso: hashes de outras coisas e vistas desconhecidas", () => {
    expect(parseRoute("#access_token=abc&type=recovery", tabs)).toBeNull();
    expect(parseRoute("#/nada", tabs)).toBeNull();
  });
  it("constrói o hash", () => {
    expect(buildHash("home", "all")).toBe("");
    expect(buildHash("library", "all")).toBe("#/biblioteca");
    expect(buildHash("library", "manga")).toBe("#/biblioteca/manga");
    expect(buildHash("profile", "manga")).toBe("#/perfil");
    expect(buildHash("search", "anime")).toBe("#/pesquisa");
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
