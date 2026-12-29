import { describe, it, expect } from "vitest";
import { wrappedOpen } from "./wrappedAccess.js";

describe("janela do Wrapped", () => {
  it("abre a 1 de dezembro de 2026 e fecha depois de 31 de janeiro de 2027", () => {
    expect(wrappedOpen(new Date(2026, 10, 30, 23, 59).getTime())).toBe(false);
    expect(wrappedOpen(new Date(2026, 11, 1, 0, 0).getTime())).toBe(true);
    expect(wrappedOpen(new Date(2026, 11, 29).getTime())).toBe(true);
    expect(wrappedOpen(new Date(2027, 0, 31, 23, 59).getTime())).toBe(true);
    expect(wrappedOpen(new Date(2027, 1, 1, 0, 0).getTime())).toBe(false);
  });
});
