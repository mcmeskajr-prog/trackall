import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchMediaDetails } from "./details";

afterEach(() => vi.unstubAllGlobals());

describe("detalhes de jogos da Steam", () => {
  it("usa /steam-app quando o jogo tem Steam App ID e não está no IGDB", async () => {
    const calls = [];
    vi.stubGlobal("fetch", vi.fn(async (u, o) => {
      calls.push(String(u));
      if (String(u).includes("/igdb-query")) return { ok: true, json: async () => [] };
      return { ok: true, json: async () => ({ summary: "Resumo", genres: ["RPG"], platforms: ["PC (Windows)"], developers: ["Dev X"], screenshots: ["https://s/1.jpg", "https://s/2.jpg"], background: null }) };
    }));
    const d = await fetchMediaDetails({ id: "steam-3855540", type: "jogos", title: "Black Souls II" }, "", "https://w.example");
    expect(calls.some(u => u.includes("/steam-app?appid=3855540"))).toBe(true);
    expect(d).toMatchObject({ synopsis: "Resumo", developer: "Dev X", artworks: ["https://s/1.jpg", "https://s/2.jpg"], bannerImage: "https://s/1.jpg" });
  });
});
