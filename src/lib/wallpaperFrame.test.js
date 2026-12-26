import { describe, it, expect } from "vitest";
import { parseFrame, joinFrame, DEFAULT_FRAME } from "./wallpaperFrame";

describe("enquadramento do wallpaper", () => {
  it("sem enquadramento usa o aspeto de antes", () => {
    expect(parseFrame("https://x/y.jpg")).toEqual({ url: "https://x/y.jpg", ...DEFAULT_FRAME });
    expect(parseFrame("")).toEqual({ url: "", ...DEFAULT_FRAME });
  });
  it("junta e volta a separar", () => {
    const s = joinFrame("https://x/y.jpg", { fx: 30, fy: 70, z: 150 });
    expect(s).toBe("https://x/y.jpg#tkf=30,70,150");
    expect(parseFrame(s)).toEqual({ url: "https://x/y.jpg", fx: 30, fy: 70, z: 150 });
  });
  it("o valor por defeito não suja o endereço", () => {
    expect(joinFrame("https://x/y.jpg#tkf=10,10,200", DEFAULT_FRAME)).toBe("https://x/y.jpg");
  });
  it("limita valores absurdos e ignora lixo", () => {
    expect(parseFrame("u#tkf=500,-4,9")).toEqual({ url: "u", fx: 100, fy: 0, z: 100 });
    expect(parseFrame("u#tkf=a,b,c")).toEqual({ url: "u", ...DEFAULT_FRAME });
  });
  it("sem imagem não há enquadramento", () => { expect(joinFrame("", { fx: 1, fy: 1, z: 120 })).toBe(""); });
});
