import { describe, it, expect } from "vitest";
import { planPlayniteSync, playniteItemId, MIN_PLAY_SECONDS } from "./playniteSync";
import { applyChanges } from "./autoTrack";

const NOW = 1_700_000_000_000;
const E = (n, extra = {}) => ({ playniteId: `g${n}`, name: `Jogo ${n}`, kind: "game", totalSeconds: 0, ...extra });
const plan = (ev, lib = {}, state = {}, o = {}) => planPlayniteSync(ev, lib, state, { now: NOW, ...o });

describe("playniteItemId", () => {
  it("usa VNDB, Steam ou o id do Playnite", () => {
    expect(playniteItemId({ kind: "vn", vndbId: "v17", playniteId: "a" })).toBe("vndb-v17");
    expect(playniteItemId({ kind: "game", steamAppId: 123, playniteId: "a" })).toBe("steam-123");
    expect(playniteItemId({ kind: "game", playniteId: "abc" })).toBe("pn-abc");
  });
});
describe("planPlayniteSync", () => {
  it("jogo novo com pouco tempo entra como Planejado; com tempo suficiente, Assistindo", () => {
    const a = plan([E(1, { totalSeconds: 60 })]).changes[0];
    expect(a).toMatchObject({ kind: "add", id: "pn-g1", item: { userStatus: "planejado", type: "jogos", userRating: 0 } });
    expect(plan([E(2, { totalSeconds: MIN_PLAY_SECONDS })]).changes[0].item.userStatus).toBe("assistindo");
  });
  it("visual novel usa o tipo e o id do VNDB", () => {
    expect(plan([E(3, { kind: "vn", vndbId: "v9", totalSeconds: 5000 })]).changes[0]).toMatchObject({ id: "vndb-v9", item: { type: "visualnovels" } });
  });
  it("sobe de Planejado para Assistindo quando o tempo passa do limite, nunca baixa", () => {
    const lib = { "pn-g1": { id: "pn-g1", type: "jogos", title: "Jogo 1", userStatus: "planejado" } };
    expect(plan([E(1, { totalSeconds: 3000 })], lib).changes).toEqual([{ kind: "status", id: "pn-g1", from: "planejado", to: "assistindo" }]);
    const done = { "pn-g1": { ...lib["pn-g1"], userStatus: "completo" } };
    expect(plan([E(1, { totalSeconds: 3000 })], done).changes.filter(c => c.kind === "status")).toEqual([]);
  });
  it("liga por título (ou nome da pasta) a um item existente sem duplicar", () => {
    const lib = { "igdb-5": { type: "jogos", title: "Black Souls II", userStatus: "planejado" } };
    const ch = plan([E(1, { name: "Ruby Game Scripting System", folderName: "BLACK SOULS II", totalSeconds: 4000 })], lib).changes;
    expect(ch).toEqual([{ kind: "status", id: "igdb-5", from: "planejado", to: "assistindo" }]);
  });
  it("título ambíguo vai para a fila", () => {
    const lib = { a: { type: "jogos", title: "Jogo 1" }, b: { type: "jogos", title: "Jogo 1" } };
    const r = plan([E(1)], lib);
    expect(r.changes).toEqual([]);
    expect(r.queue[0]).toMatchObject({ remoteId: "pn:g1", title: "Jogo 1" });
  });
  it("o que apagaste não volta; ignorar e ligações da fila são respeitados", () => {
    expect(plan([E(1)], {}, { pnSeen: { "pn:g1": "planejado" } }).changes).toEqual([]);
    expect(plan([E(1)], {}, { ignored: { "pn:g1": true } }).changes).toEqual([]);
    const lib = { x: { type: "jogos", title: "Outro", userStatus: "planejado" } };
    expect(plan([E(1, { totalSeconds: 3000 })], lib, { links: { "pn:g1": "x" } }).changes[0]).toMatchObject({ kind: "status", id: "x" });
  });
  it("guarda o tempo só como dado escondido e é idempotente", () => {
    const first = plan([E(1, { totalSeconds: 3000 })]);
    const lib = applyChanges({}, first.changes);
    expect(lib["pn-g1"].playSeconds).toBe(3000);
    const again = plan([E(1, { totalSeconds: 3600 })], lib, first.nextState);
    expect(again.changes).toEqual([{ kind: "meta", id: "pn-g1", patch: { playSeconds: 3600 } }]);
    expect(plan([E(1, { totalSeconds: 3600 })], applyChanges(lib, again.changes), again.nextState).changes).toEqual([]);
  });
});

describe("planPlayniteSync · Steam App ID em itens existentes", () => {
  it("guarda o steamAppId (escondido) num item que ainda não o tinha", () => {
    const lib = { "pn-x": { id: "pn-x", type: "jogos", title: "Black Souls II", userStatus: "planejado", playSeconds: 6 } };
    const { changes } = planPlayniteSync([{ playniteId: "x", name: "Black Souls II", kind: "game", steamAppId: 3855540, totalSeconds: 6 }], lib, {}, { now: 1 });
    expect(changes).toEqual([{ kind: "meta", id: "pn-x", patch: { steamAppId: "3855540" } }]);
  });
});
