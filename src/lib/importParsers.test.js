import { describe, it, expect } from "vitest";
import { parseLetterboxdCSV } from "./importParsers";

describe("parseLetterboxdCSV", () => {
  const csv = [
    "Date,Name,Year,Letterboxd URI,Rating",
    '2024-03-01,"Se7en",1995,https://boxd.it/x,4.5',
    '2024-03-02,"Amélie, ou le destin",2001,https://boxd.it/y,3',
    "2024-03-03,,2000,https://boxd.it/z,5",
  ].join("\n");
  const out = parseLetterboxdCSV(csv);

  it("lê as linhas válidas e ignora as sem título", () => {
    expect(out).toHaveLength(2);
  });
  it("converte a nota 0.5–5 para 1–10", () => {
    expect(out[0].userRating).toBe(9);
    expect(out[1].userRating).toBe(6);
  });
  it("respeita vírgulas dentro de aspas", () => {
    expect(out[1].title).toBe("Amélie, ou le destin");
  });
  it("marca como filme completo e com origem Letterboxd", () => {
    expect(out[0]).toMatchObject({ type: "filmes", userStatus: "completo", source: "Letterboxd", year: 1995 });
  });
  it("gera ids estáveis (o mesmo filme dá sempre o mesmo id)", () => {
    expect(parseLetterboxdCSV(csv)[0].id).toBe(out[0].id);
    expect(out[0].id).toBe("lb-se7en-1995");
  });
  it("CSV vazio ou sem coluna Name → lista vazia", () => {
    expect(parseLetterboxdCSV("")).toEqual([]);
    expect(parseLetterboxdCSV("a,b\n1,2")).toEqual([]);
  });

  describe("datas e repetidos", () => {
    const diary = [
      "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date",
      "2026-11-02,Obsession,2025,https://boxd.it/a,4,,,2026-10-31",
      '2026-12-24,"Dune",2021,https://boxd.it/b,4,,,2026-12-23',
      "2026-12-30,Dune,2021,https://boxd.it/c,4.5,Yes,,2026-12-29",
      "2027-01-02,Dune,2021,https://boxd.it/d,,Yes,,2027-01-01",
    ].join("\r\n");
    const out = parseLetterboxdCSV(diary);
    const at = (y, m, d) => new Date(y, m - 1, d, 12).getTime();

    it("usa a Watched Date e não a data do registo", () => {
      expect(out.find(m => m.title === "Obsession").addedAt).toBe(at(2026, 10, 31));
    });
    it("junta os repetidos num só, com a data mais recente", () => {
      expect(out.filter(m => m.title === "Dune")).toHaveLength(1);
      expect(out.find(m => m.title === "Dune").addedAt).toBe(at(2027, 1, 1));
    });
    it("fica com a última nota quando a visita mais recente não tem nota", () => {
      expect(out.find(m => m.title === "Dune").userRating).toBe(9);
    });
    it("watched.csv (sem Watched Date): entra sem data, nunca com a data da marcação", () => {
      const w = parseLetterboxdCSV("Date,Name,Year,Letterboxd URI\n2026-03-04,Scarface,1983,https://boxd.it/2b7g");
      expect(w).toHaveLength(1);
      expect(w[0].addedAt).toBeUndefined();
      expect(w[0].userRating).toBe(0);
    });
    it("Watched Date vazia: sem data", () => {
      const w = parseLetterboxdCSV("Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2026-03-04,X,2000,u,3,,,");
      expect(w[0].addedAt).toBeUndefined();
      expect(w[0].userRating).toBe(6);
    });
  });
});
