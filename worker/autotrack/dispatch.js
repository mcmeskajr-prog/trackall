// ─── Lança o workflow do GitHub (que lê o AniList, já que o AniList bloqueia o Cloudflare) ───
// O Cron do Cloudflare é pontual; o do GitHub atrasa ou salta corridas. O token (segredo GITHUB_TOKEN) só precisa
// de «Actions: Read and write» neste repositório. Devolve { ok, status } e nunca lança.
export async function dispatchWorkflow(env, fetchFn = fetch) {
  if (!env.GITHUB_TOKEN) return { ok: false, status: 0, error: "GITHUB_TOKEN em falta" };
  const repo = env.GITHUB_REPO || "mcmeskajr-prog/trackall";
  const wf = env.GITHUB_WORKFLOW || "autotrack.yml";
  const ref = env.GITHUB_REF || "main";
  try {
    const r = await fetchFn(`https://api.github.com/repos/${repo}/actions/workflows/${wf}/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "TrackAll-autotrack",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref, inputs: { apply: env.AUTOTRACK_APPLY === "1" ? "1" : "0" } }),
    });
    if (r.status === 204) return { ok: true, status: 204 };
    return { ok: false, status: r.status, error: (await r.text().catch(() => "")).slice(0, 200) };
  } catch (e) { return { ok: false, status: 0, error: String(e.message || e).slice(0, 200) }; }
}
