import { describe, it, expect } from "vitest";
import { buildActivityEvents } from "./HomeFriendsActivity";

describe("buildActivityEvents", () => {
  it("junta reviews e likes, mais recente primeiro", () => {
    const ev = buildActivityEvents([{ userId: "a", reviewAt: 300, addedAt: 1, review: "x" }], [{ by: "b", at: 400 }, { by: "c", at: 100 }]);
    expect(ev.map(e => e.at)).toEqual([400, 300, 100]);
  });
  it("usa addedAt quando a review não tem data e ignora eventos sem data", () => {
    const ev = buildActivityEvents([{ userId: "a", addedAt: 50, review: "x" }, { userId: "a", review: "y" }], []);
    expect(ev).toHaveLength(1);
    expect(ev[0].at).toBe(50);
  });
  it("no máximo 3 por amigo", () => {
    const likes = [1, 2, 3, 4, 5].map(n => ({ by: "a", at: n }));
    expect(buildActivityEvents([], likes)).toHaveLength(3);
  });
});
