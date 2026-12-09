// Corre uma sincronização do track automático a partir do Node (GitHub Actions ou o teu PC).
// Usa o mesmo núcleo do Worker. Variáveis: AUTOTRACK_USER_ID, ANILIST_USER, SUPABASE_URL, SUPABASE_SERVICE_KEY,
// opcionais AUTOTRACK_TYPES, AUTOTRACK_MAX_ADDS; AUTOTRACK_APPLY=1 para escrever (senão só pré-visualiza).
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const out = join(mkdtempSync(join(tmpdir(), "autotrack-")), "core.mjs");
await build({ entryPoints: ["worker/autotrack/core.js"], bundle: true, format: "esm", target: "node20", outfile: out, logLevel: "silent" });
const { runSync } = await import(pathToFileURL(out).href);
try {
  const r = await runSync(process.env, { apply: process.env.AUTOTRACK_APPLY === "1" });
  console.log(JSON.stringify({ ...r, queuePreview: undefined }, null, 2));
} catch (e) {
  console.error("autotrack falhou:", e.message);
  process.exit(1);
}
