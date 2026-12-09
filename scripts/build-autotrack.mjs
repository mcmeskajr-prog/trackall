// Junta o Worker do track automático (e a lógica partilhada de src/lib) num único ficheiro para colar no Cloudflare.
import { build } from "esbuild";
await build({ entryPoints: ["worker/autotrack/index.js"], bundle: true, format: "esm", target: "es2022", outfile: "worker/autotrack.bundle.js", legalComments: "none", banner: { js: "// GERADO por `npm run build:autotrack` — não editar. Cola no Cloudflare → Workers → trackall-autotrack → Edit code." } });
console.log("worker/autotrack.bundle.js criado");
