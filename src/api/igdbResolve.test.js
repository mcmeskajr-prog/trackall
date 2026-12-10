import { describe, it, expect, vi } from "vitest";
import { resolveIgdbId, needsIgdbResolve } from "./igdbResolve";

const reply = (data) => vi.fn(async () => ({ json: async () => data }));

describe("resolveIgdbId", () => {
  it("só atua em jogos pn-/steam-", () => {
    expect(needsIgdbResolve({ id: "pn-1", type: "jogos" })).toBe(true);
    expect(needsIgdbResolve({ id: "steam-5", type: "jogos" })).toBe(true);
    expect(needsIgdbResolve({ id: "igdb-5", type: "jogos" })).toBe(false);
    expect(needsIgdbResolve({ id: "pn-1", type: "manga" })).toBe(false);
  });
  it("encontra pelo título exato (ignora maiúsculas e pontuação)", async () => {
    const f = reply([{ id: 111, name: "Other Game" }, { id: 222, name: "BLACK SOULS II" }]);
    expect(await resolveIgdbId({ id: "pn-a", type: "jogos", title: "Black Souls II" }, "", f)).toBe("222");
  });
  it("não adivinha: sem título exato devolve null", async () => {
    const f = reply([{ id: 1, name: "Black Souls" }]);
    expect(await resolveIgdbId({ id: "pn-b", type: "jogos", title: "Black Souls II" }, "", f)).toBe(null);
  });
  it("usa o Steam App ID primeiro", async () => {
    const f = vi.fn(async () => ({ json: async () => [{ game: 777 }] }));
    expect(await resolveIgdbId({ id: "steam-123", type: "jogos", title: "X" }, "", f)).toBe("777");
    expect(JSON.parse(f.mock.calls[0][1].body).endpoint).toBe("external_games");
  });
  it("erro de rede devolve null e não fica em cache", async () => {
    const bad = vi.fn(async () => { throw new Error("x"); });
    const it = { id: "pn-c", type: "jogos", title: "Y" };
    expect(await resolveIgdbId(it, "", bad)).toBe(null);
    expect(await resolveIgdbId(it, "", reply([{ id: 9, name: "Y" }]))).toBe("9");
  });
});
