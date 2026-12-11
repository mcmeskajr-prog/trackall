// ─── TrackAll auto-track (Cloudflare Worker) ───
// Cron: lança o workflow do GitHub que sincroniza o AniList → biblioteca (o AniList bloqueia o Cloudflare, por isso a leitura corre no GitHub).
// HTTP: GET /health · POST /playnite (eventos da extensão do Playnite) · POST /run?dry=1 com "Authorization: Bearer <AUTOTRACK_TOKEN>".
// Por segurança só escreve se AUTOTRACK_APPLY === "1"; sem isso corre sempre em modo de pré-visualização.
import { runSync, runPlaynite } from "./core.js";
import { dispatchWorkflow } from "./dispatch.js";

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(dispatchWorkflow(env).then(r => console.log("autotrack dispatch", JSON.stringify(r))));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health") return json({ ok: true, apply: env.AUTOTRACK_APPLY === "1" });
    if (url.pathname === "/dispatch" && req.method === "POST") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`) return json({ error: "unauthorized" }, 401);
      const r = await dispatchWorkflow(env);
      return json(r, r.ok ? 200 : 502);
    }
    if (url.pathname === "/run") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`) return json({ error: "unauthorized" }, 401);
      try { return json(await runSync(env, { apply: env.AUTOTRACK_APPLY === "1" && url.searchParams.get("dry") !== "1" })); }
      catch (e) { return json({ error: e.message }, 500); }
    }
    if (url.pathname === "/playnite" && req.method === "POST") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`) return json({ error: "unauthorized" }, 401);
      let body; try { body = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }
      try { return json(await runPlaynite(env, body.events, { apply: env.AUTOTRACK_APPLY === "1" && url.searchParams.get("dry") !== "1" })); }
      catch (e) { return json({ error: e.message }, 400); }
    }
    return json({ error: "not found" }, 404);
  },
};
