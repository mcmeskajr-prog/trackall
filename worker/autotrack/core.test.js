import { describe, it, expect } from "vitest";
import { runSync, runPlaynite, STATE_ID } from "./core.js";

const UID = "fdf06356-09fb-4ada-9d5e-b00329a65348";
const env = { AUTOTRACK_USER_ID: UID, ANILIST_USER: "MeskaJr", SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_KEY: "k" };
const media = (id, title) => ({ id, type: "MANGA", title: { romaji: title, english: null, native: "" }, coverImage: { large: "c" }, startDate: {}, genres: [] });
const anilist = (entries) => ({ data: { MediaListCollection: { hasNextChunk: false, lists: [{ isCustomList: false, entries }] } } });

function fakeFetch(rows, entries) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const u = String(url);
    if (u.includes("graphql.anilist.co")) return new Response(JSON.stringify(anilist(entries)), { status: 200 });
    if (u.includes("/rest/v1/library") && (init.method || "GET") === "GET") return new Response(JSON.stringify(rows), { status: 200 });
    if (u.includes("/rest/v1/library") && init.method === "POST") return new Response("", { status: 201 });
    return new Response("?", { status: 500 });
  };
  fn.calls = calls;
  return fn;
}

describe("runSync", () => {
  const entries = [{ status: "CURRENT", score: 9, completedAt: {}, media: media(1, "Obra Um") }, { status: "COMPLETED", score: 8, completedAt: {}, media: media(2, "Obra Dois") }];

  it("pré-visualização não escreve nada", async () => {
    const f = fakeFetch([], entries);
    const r = await runSync(env, { apply: false }, f);
    expect(r).toMatchObject({ applied: false, adds: 2, statusChanges: 0 });
    expect(f.calls.some(c => c.init.method === "POST" && c.url.includes("supabase"))).toBe(false);
  });
  it("com apply escreve só o utilizador configurado, mais a linha de estado", async () => {
    const f = fakeFetch([], entries);
    const r = await runSync(env, { apply: true, now: 1000 }, f);
    expect(r.applied).toBe(true);
    const post = f.calls.find(c => c.init.method === "POST" && c.url.includes("supabase"));
    const body = JSON.parse(post.init.body);
    expect(body.every(x => x.user_id === UID)).toBe(true);
    expect(body.map(x => x.media_id)).toEqual(["al-manga-1", "al-manga-2", STATE_ID]);
    expect(body[0].data.userRating).toBe(0);
    expect(body[2].data.seen).toEqual({ "al-manga-1": "assistindo", "al-manga-2": "completo" });
    expect(body[2].data.log).toHaveLength(2);
  });
  it("segunda corrida com o estado guardado não escreve itens", async () => {
    const first = await (async () => { const f = fakeFetch([], entries); await runSync(env, { apply: true, now: 1000 }, f); return JSON.parse(f.calls.find(c => c.init.method === "POST" && c.url.includes("supabase")).init.body); })();
    const rows = first.map(x => ({ media_id: x.media_id, data: x.data }));
    const f2 = fakeFetch(rows, entries);
    const r = await runSync(env, { apply: true, now: 2000 }, f2);
    expect(r).toMatchObject({ adds: 0, statusChanges: 0 });
    const body = JSON.parse(f2.calls.find(c => c.init.method === "POST" && c.url.includes("supabase")).init.body);
    expect(body.map(x => x.media_id)).toEqual([STATE_ID]);
  });
  it("não mexe em linhas especiais nem as trata como itens", async () => {
    const rows = [{ media_id: "__hall_of_fame__", data: { hall: [] } }];
    const r = await runSync(env, { apply: false }, fakeFetch(rows, entries));
    expect(r.adds).toBe(2);
  });
  it("chave sb_secret_ vai só no apikey; chave JWT também no Authorization", async () => {
    const f1 = fakeFetch([], []); await runSync({ ...env, SUPABASE_SERVICE_KEY: "sb_secret_abc" }, {}, f1);
    const h1 = f1.calls.find(c => c.url.includes("supabase")).init.headers;
    expect(h1.apikey).toBe("sb_secret_abc"); expect(h1.Authorization).toBeUndefined();
    const f2 = fakeFetch([], []); await runSync({ ...env, SUPABASE_SERVICE_KEY: "eyJabc" }, {}, f2);
    expect(f2.calls.find(c => c.url.includes("supabase")).init.headers.Authorization).toBe("Bearer eyJabc");
  });
  it("o pedido ao AniList leva User-Agent e o erro mostra o detalhe", async () => {
    const f = fakeFetch([], entries); await runSync(env, {}, f);
    expect(f.calls.find(c => c.url.includes("anilist")).init.headers["User-Agent"]).toMatch(/TrackAll/);
    const forbidden = async (u) => String(u).includes("anilist") ? new Response("blocked", { status: 403 }) : new Response("[]", { status: 200 });
    await expect(runSync(env, {}, forbidden)).rejects.toThrow(/403: blocked/);
  });
  it("desligado na app (enabled=false): não vai ao AniList nem escreve", async () => {
    const f = fakeFetch([{ media_id: STATE_ID, data: { enabled: false, queue: [] } }], entries);
    const r = await runSync(env, { apply: true }, f);
    expect(r.skipped).toBe("desligado");
    expect(f.calls.some(c => c.url.includes("anilist") || c.init.method === "POST")).toBe(false);
  });
  it("falha com configuração em falta e com erro do Supabase", async () => {
    await expect(runSync({ ...env, AUTOTRACK_USER_ID: "" }, {}, fakeFetch([], []))).rejects.toThrow(/Configuração/);
    const bad = async (u) => String(u).includes("anilist") ? new Response(JSON.stringify(anilist([])), { status: 200 }) : new Response("no", { status: 401 });
    await expect(runSync(env, {}, bad)).rejects.toThrow(/leitura falhou/);
  });
});

describe("runPlaynite", () => {
  const ev = (n, extra = {}) => ({ playniteId: `g${n}`, name: `Jogo ${n}`, kind: "game", totalSeconds: 5000, ...extra });
  const jpeg = btoa("fakejpegbytes");
  const mk = (rows) => { const calls = []; const f = async (u, init = {}) => { calls.push({ url: String(u), init }); const x = String(u);
    if (x.includes("/storage/")) return new Response("{}", { status: 200 });
    if (x.includes("/rest/v1/library") && (init.method || "GET") === "GET") return new Response(JSON.stringify(rows), { status: 200 });
    return new Response("", { status: 201 }); }; f.calls = calls; return f; };
  it("pré-visualização não escreve nem envia capas", async () => {
    const f = mk([]); const r = await runPlaynite(env, [ev(1, { coverB64: jpeg })], { apply: false }, f);
    expect(r).toMatchObject({ applied: false, adds: 1 });
    expect(f.calls.some(c => c.init.method === "POST")).toBe(false);
  });
  it("com apply envia a capa para o Storage e grava só o URL curto", async () => {
    const f = mk([]); const r = await runPlaynite(env, [ev(1, { coverB64: jpeg })], { apply: true, now: 5 }, f);
    expect(r.applied).toBe(true);
    expect(f.calls.some(c => c.url.includes(`/storage/v1/object/profile-images/${UID}/img-`))).toBe(true);
    const body = JSON.parse(f.calls.find(c => c.url.includes("on_conflict")).init.body);
    expect(body[0].data.cover).toMatch(/\/object\/public\/profile-images\/.+\.jpg$/);
    expect(JSON.stringify(body)).not.toContain(jpeg);
    expect(body.map(x => x.media_id)).toEqual(["pn-g1", STATE_ID]);
  });
  it("mantém a fila do AniList e valida os eventos", async () => {
    const f = mk([{ media_id: STATE_ID, data: { queue: [{ remoteId: "al-manga-9", title: "X", candidates: [] }] } }]);
    await runPlaynite(env, [ev(1)], { apply: true }, f);
    const body = JSON.parse(f.calls.find(c => c.url.includes("on_conflict")).init.body);
    expect(body.at(-1).data.queue[0].remoteId).toBe("al-manga-9");
    await expect(runPlaynite(env, [], {}, mk([]))).rejects.toThrow(/inválidos/);
  });
  it("desligado na app: ignora os eventos", async () => {
    const r = await runPlaynite(env, [ev(1)], { apply: true }, mk([{ media_id: STATE_ID, data: { enabled: false } }]));
    expect(r.skipped).toBe("desligado");
  });
});
