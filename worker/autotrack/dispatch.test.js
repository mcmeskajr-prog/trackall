import { describe, it, expect, vi } from "vitest";
import { dispatchWorkflow } from "./dispatch.js";

describe("dispatchWorkflow", () => {
  it("sem token não chama o GitHub", async () => {
    const f = vi.fn();
    expect(await dispatchWorkflow({}, f)).toMatchObject({ ok: false });
    expect(f).not.toHaveBeenCalled();
  });
  it("lança o workflow com apply=1 só se AUTOTRACK_APPLY=1", async () => {
    const f = vi.fn(async () => ({ status: 204 }));
    expect(await dispatchWorkflow({ GITHUB_TOKEN: "t", AUTOTRACK_APPLY: "1" }, f)).toEqual({ ok: true, status: 204 });
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe("https://api.github.com/repos/mcmeskajr-prog/trackall/actions/workflows/autotrack.yml/dispatches");
    expect(opts.headers.Authorization).toBe("Bearer t");
    expect(JSON.parse(opts.body)).toEqual({ ref: "main", inputs: { apply: "1" } });
    await dispatchWorkflow({ GITHUB_TOKEN: "t" }, f);
    expect(JSON.parse(f.mock.calls[1][1].body).inputs.apply).toBe("0");
  });
  it("erro do GitHub devolve ok:false com o estado", async () => {
    const f = vi.fn(async () => ({ status: 403, text: async () => "Resource not accessible" }));
    expect(await dispatchWorkflow({ GITHUB_TOKEN: "t" }, f)).toMatchObject({ ok: false, status: 403 });
  });
  it("falha de rede não lança", async () => {
    const f = vi.fn(async () => { throw new Error("rede"); });
    expect(await dispatchWorkflow({ GITHUB_TOKEN: "t" }, f)).toMatchObject({ ok: false, status: 0 });
  });
});
