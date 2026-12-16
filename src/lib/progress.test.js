import { describe, it, expect } from "vitest";
import { chapterNumber, progressLabel, progressPct, playTimeLabel, stripLabel } from "./progress";

describe("progress", () => {
  it("chapterNumber", () => {
    expect(chapterNumber("Cap. 42")).toBe(42);
    expect(chapterNumber("Chapter 12.5")).toBe(12.5);
    expect(chapterNumber("Vol.3 Ch. 27")).toBe(27);
    expect(chapterNumber("Capítulo 5")).toBe(5);
    expect(chapterNumber("7")).toBe(7);
    expect(chapterNumber(null)).toBe(0);
  });
  it("progressLabel", () => {
    expect(progressLabel({ type: "manhwa", chaptersRead: 27, totalChapters: 63 })).toBe("Ch. 27 / 63");
    expect(progressLabel({ type: "anime", chaptersRead: 12, totalChapters: 24 })).toBe("Ep. 12 / 24");
    expect(progressLabel({ type: "manga", lastChapter: "Cap. 42" })).toBe("Ch. 42");
    expect(progressLabel({ type: "manga", chaptersRead: 80, totalChapters: 63 })).toBe("Ch. 80");
    expect(progressLabel({ type: "manga" })).toBe("");
    expect(progressLabel({ type: "manga", userStatus: "completo", totalChapters: 63 })).toBe("Ch. 63 / 63");
    expect(progressLabel({ type: "manga", userStatus: "completo" })).toBe("");
    expect(progressPct({ userStatus: "completo", totalChapters: 63 })).toBe(100);
  });
  it("progressPct", () => {
    expect(progressPct({ chaptersRead: 27, totalChapters: 63 })).toBe(43);
    expect(progressPct({ chaptersRead: 27 })).toBeNull();
  });
  it("playTimeLabel", () => {
    expect(playTimeLabel(30)).toBe("");
    expect(playTimeLabel(45 * 60)).toBe("45 min");
    expect(playTimeLabel(7.5 * 3600)).toBe("7 h 30");
    expect(playTimeLabel(2 * 3600)).toBe("2 h");
    expect(playTimeLabel(12 * 3600 + 600)).toBe("12 h");
  });
  it("stripLabel (faixa da biblioteca)", () => {
    expect(stripLabel({ type: "manga", userStatus: "assistindo", chaptersRead: 27, totalChapters: 63 })).toBe("Ch. 27");
    expect(stripLabel({ type: "manga", userStatus: "planejado", lastChapter: "Cap. 3" })).toBe("Ch. 3");
    expect(stripLabel({ type: "jogos", userStatus: "planejado", playSeconds: 45 * 60 })).toBe("45 min");
    expect(stripLabel({ type: "manga", userStatus: "completo", totalChapters: 63, chaptersRead: 63 })).toBe("");
    expect(stripLabel({ type: "manga", userStatus: "planejado" })).toBe("");
  });
});
