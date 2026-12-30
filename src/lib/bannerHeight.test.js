import { describe, it, expect } from "vitest";
import { splitBanner, joinBanner, bannerHeight, BANNER_H, DEFAULT_BANNER_STYLE } from "./bannerColors";

describe("altura do banner", () => {
  it("sem valor usa a altura de sempre", () => {
    expect(bannerHeight({}, "pc")).toBe(156);
    expect(bannerHeight({}, "mobile")).toBe(184);
    expect(bannerHeight(undefined, "pc")).toBe(156);
  });
  it("limita ao intervalo permitido", () => {
    expect(bannerHeight({ ph: 20 }, "pc")).toBe(BANNER_H.pc.min);
    expect(bannerHeight({ ph: 999 }, "pc")).toBe(BANNER_H.pc.max);
    expect(bannerHeight({ mh: 20 }, "mobile")).toBe(BANNER_H.mobile.min);
    expect(bannerHeight({ mh: "abc" }, "mobile")).toBe(184);
  });
  it("guarda e lê a altura no próprio URL do banner", () => {
    const url = "https://x/banner.jpg";
    const joined = joinBanner(url, { ...DEFAULT_BANNER_STYLE, ph: 210, mh: 140 });
    expect(joined).toContain("ph=210");
    expect(joined).toContain("mh=140");
    const back = splitBanner(joined).style;
    expect(back.ph).toBe(210); expect(back.mh).toBe(140);
    expect(bannerHeight(back, "pc")).toBe(210);
  });
  it("a altura de defeito não suja o URL e banners antigos continuam iguais", () => {
    const url = "https://x/banner.jpg";
    expect(joinBanner(url, { ...DEFAULT_BANNER_STYLE })).toBe(url);
    expect(joinBanner(url, { ...DEFAULT_BANNER_STYLE, ph: 156, mh: 184 })).toBe(url);
    const old = splitBanner(`${url}#mx=70&dk=55&br=100&fx=30&fy=40`).style;
    expect(old.ph).toBeUndefined(); expect(bannerHeight(old, "pc")).toBe(156);
  });
});

describe("modo Esbater do banner (es)", () => {
  it("vai e volta no fragmento do URL", () => {
    const joined = joinBanner("https://x/y.jpg", { ...DEFAULT_BANNER_STYLE, es: 1 });
    expect(joined).toContain("es=1");
    expect(splitBanner(joined).style.es).toBe(1);
  });
  it("sem es continua igual: URL limpo e sem a chave", () => {
    expect(joinBanner("https://x/y.jpg", { ...DEFAULT_BANNER_STYLE })).toBe("https://x/y.jpg");
    expect(splitBanner("https://x/y.jpg#mx=70&dk=55&br=100").style.es).toBeUndefined();
  });
});

describe("bannerBox (altura proporcional à largura)", () => {
  it("mantém a proporção guardada e limita a altura", async () => {
    const { bannerBox, BANNER_REF_W } = await import("./bannerColors");
    const b = bannerBox({ ph: 300 }, "pc");
    expect(b.aspectRatio).toBe(`${BANNER_REF_W.pc} / 300`);
    expect(b.maxHeight).toBe(450);
    expect(b.minHeight).toBe(110);
    expect(bannerBox({}, "mobile").aspectRatio).toBe(`${BANNER_REF_W.mobile} / 184`);
  });
});

describe("largura da parte nítida do Esbater (ew)", () => {
  it("lê, escreve e tem valores por defeito por aparelho", async () => {
    const { esbaterWidth, joinBanner: jb, splitBanner: sb } = await import("./bannerColors");
    expect(esbaterWidth({}, "pc")).toBe(62);
    expect(esbaterWidth({}, "mobile")).toBe(72);
    const u = jb("https://x/a.jpg", { ...DEFAULT_BANNER_STYLE, es: 1, ew: 50 });
    expect(u).toContain("ew=50");
    expect(sb(u).style.ew).toBe(50);
    expect(esbaterWidth({ ew: 500 }, "pc")).toBe(95);
  });
});

describe("styleForNewBanner (o fundo não muda sozinho)", () => {
  it("com Cor ou wallpaper, o primeiro banner não segue o fundo", async () => {
    const { styleForNewBanner, tintFromAccent } = await import("./bannerColors");
    const st = { ...DEFAULT_BANNER_STYLE };
    const accent = "#4f7cf0";
    expect(styleForNewBanner(st, { hadBanner: false, bgColor: "#101010", bgImage: "", accent }).g).toBe(0);
    expect(styleForNewBanner(st, { hadBanner: false, bgColor: tintFromAccent(accent).bg, bgImage: "x.png", accent }).g).toBe(0);
    expect(styleForNewBanner(st, { hadBanner: false, bgColor: tintFromAccent(accent).bg, bgImage: "", accent }).g).toBe(1);
    expect(styleForNewBanner(st, { hadBanner: true, bgColor: "#101010", bgImage: "", accent }).g).toBe(1);
  });
});
