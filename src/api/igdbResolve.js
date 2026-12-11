// ─── Resolver o id do IGDB para jogos que não vêm do IGDB ───
// Jogos que entram pelo Playnite têm id "pn-…" ou "steam-…". Para a página
// de detalhe mostrar Media, Similares, developer, etc., procuramos o jogo
// no IGDB (primeiro pelo Steam App ID, depois pelo título exato) SEM mudar
// o id guardado na biblioteca. O resultado fica em cache na sessão.

const cache = new Map();

export const norm = (s) => String(s || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export function needsIgdbResolve(item) {
  const id = item?.id || "";
  return item?.type === "jogos" && (id.startsWith("pn-") || id.startsWith("steam-"));
}

async function q(wUrl, endpoint, body, fetchFn) {
  const r = await fetchFn(`${wUrl}/igdb-query`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint, body }),
  });
  const j = await r.json();
  return Array.isArray(j) ? j : [];
}

// Devolve o id numérico do IGDB (string) ou null. Nunca lança.
export async function resolveIgdbId(item, workerUrl, fetchFn = fetch) {
  if (!needsIgdbResolve(item)) return null;
  const id = item.id;
  if (cache.has(id)) return cache.get(id);
  const wUrl = (workerUrl || "https://trackall-proxy.mcmeskajr.workers.dev").replace(/\/$/, "");
  let found = null;
  try {
    if (id.startsWith("steam-")) {
      const uid = id.slice(6).replace(/[^0-9]/g, "");
      if (uid) {
        const r = await q(wUrl, "external_games", `fields game; where category = 1 & uid = "${uid}"; limit 1;`, fetchFn);
        if (r[0]?.game) found = String(r[0].game);
      }
    }
    if (!found && item.title) {
      const t = String(item.title).replace(/["\\]/g, " ");
      const r = await q(wUrl, "games", `search "${t}"; fields name; limit 10;`, fetchFn);
      const want = norm(item.title);
      const hit = r.find((g) => norm(g.name) === want);
      if (hit) found = String(hit.id);
    }
  } catch { found = null; }
  if (found) cache.set(id, found); // só guarda sucessos (falhas de rede podem repetir-se)
  return found;
}
