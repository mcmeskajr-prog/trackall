import { describe, it, expect } from "vitest";
import { feedPatch, listEvent } from "./listFeed";

const it3 = [{ id: "a" }, { id: "b" }, { id: "c" }];
const NOW = "2026-12-20T10:00:00.000Z";

describe("feedPatch", () => {
  it("privada: nunca avisa", () => {
    expect(feedPatch({ visibility: "private", items: [] }, { visibility: "private", notify_feed: true, items: it3 }, NOW)).toEqual({});
  });
  it("lista nova já pública: marca a publicação", () => {
    expect(feedPatch(null, { visibility: "public", notify_feed: true, items: it3 }, NOW)).toEqual({ published_at: NOW });
  });
  it("privada → amigos: marca a publicação, sem aviso de itens", () => {
    expect(feedPatch({ visibility: "private", items: [] }, { visibility: "friends", notify_feed: true, items: it3 }, NOW)).toEqual({ published_at: NOW });
  });
  it("itens novos numa lista pública: avisa", () => {
    const p = feedPatch({ visibility: "public", items: [it3[0]] }, { visibility: "public", notify_feed: true, items: it3 }, NOW);
    expect(p).toEqual({ feed_added: 2, feed_at: NOW });
  });
  it("mesmo dia: soma; outro dia: recomeça", () => {
    const same = feedPatch({ visibility: "public", items: [it3[0]], feed_at: "2026-12-20T08:00:00.000Z", feed_added: 4 }, { visibility: "public", notify_feed: true, items: it3 }, NOW);
    expect(same.feed_added).toBe(6);
    const other = feedPatch({ visibility: "public", items: [it3[0]], feed_at: "2026-12-19T08:00:00.000Z", feed_added: 4 }, { visibility: "public", notify_feed: true, items: it3 }, NOW);
    expect(other.feed_added).toBe(2);
  });
  it("aviso desligado ou sem itens novos: nada", () => {
    expect(feedPatch({ visibility: "public", items: [] }, { visibility: "public", notify_feed: false, items: it3 }, NOW)).toEqual({});
    expect(feedPatch({ visibility: "public", items: it3 }, { visibility: "public", notify_feed: true, items: it3 }, NOW)).toEqual({});
  });
});

describe("listEvent", () => {
  it("privada não gera evento", () => { expect(listEvent({ visibility: "private", created_at: NOW })).toBeNull(); });
  it("criada: usa published_at antes de created_at", () => {
    const e = listEvent({ kind: "list", visibility: "public", created_at: "2026-01-01", published_at: NOW, items: it3 });
    expect(e).toMatchObject({ type: "created", at: NOW, total: 3 });
  });
  it("adicionou N: só com aviso ligado", () => {
    const base = { kind: "list", visibility: "friends", created_at: "2026-01-01", items: it3, feed_added: 2, feed_at: NOW };
    expect(listEvent(base)).toMatchObject({ type: "added", added: 2, at: NOW });
    expect(listEvent({ ...base, notify_feed: false }).type).toBe("created");
  });
  it("tier list: conta itens de todos os tiers", () => {
    const e = listEvent({ kind: "tier", visibility: "public", created_at: NOW, tiers: { S: [{ id: 1 }], A: [{ id: 2 }, { id: 3 }] } });
    expect(e.total).toBe(3);
  });
});
