// ─── TrackAll auto-track (Cloudflare Worker) ───
// Cron: sincroniza o AniList → biblioteca (só para o utilizador configurado).
// HTTP (para testar): GET /health · POST /run?dry=1 com "Authorization: Bearer <AUTOTRACK_TOKEN>".
// Por segurança só escreve se AUTOTRACK_APPLY === "1"; sem isso corre sempre em modo de pré-visualização.
import { runSync } from "./core.js";

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runSync(env, { apply: env.AUTOTRACK_APPLY === "1" }).then(r => console.log("autotrack", JSON.stringify({ ...r, preview: undefined, queuePreview: undefined }))).catch(e => console.error("autotrack falhou:", e.message)));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health") return json({ ok: true, apply: env.AUTOTRACK_APPLY === "1" });
    if (url.pathname === "/run") {
      if (!env.AUTOTRACK_TOKEN || req.headers.get("Authorization") !== `Bearer ${env.AUTOTRACK_TOKEN}`) return json({ error: "unauthorized" }, 401);
      try { return json(await runSync(env, { apply: env.AUTOTRACK_APPLY === "1" && url.searchParams.get("dry") !== "1" })); }
      catch (e) { return json({ error: e.message }, 500); }
    }
    return json({ error: "not found" }, 404);
  },
};
