# Track automático (Worker `trackall-autotrack`)

Sincroniza o AniList → biblioteca TrackAll, de hora a hora, **só para o utilizador configurado**.
Corre em modo de **pré-visualização** (não escreve nada) até pores `AUTOTRACK_APPLY=1`.

## Regras
Nunca baixa estado · não toca em notas, favoritos, Hall of Fame nem frase do destaque · só reage quando o estado no AniList mudou desde a última vez · o que apagares não volta · dúvidas (títulos repetidos) vão para a fila · máx. 50 adições por corrida (`AUTOTRACK_MAX_ADDS`).
Lógica em `src/lib/autoTrack.js` (testada). Estado e registo ficam numa linha especial `__autotrack__` da tabela `library` (a app ignora linhas com `__`).

## Instalar (uma vez, tu no Cloudflare)
1. `npm run build:autotrack` → gera `worker/autotrack.bundle.js` (já vem no repositório).
2. Cloudflare → Workers & Pages → **Create Worker** `trackall-autotrack` → *Edit code* → cola o conteúdo de `worker/autotrack.bundle.js` → Deploy.
3. Settings → Variables (texto): `AUTOTRACK_USER_ID` (UUID da conta), `ANILIST_USER`, `SUPABASE_URL`. Opcional: `AUTOTRACK_TYPES` (`manga,manhwa,lightnovels` por defeito; acrescenta `anime` se quiseres).
4. Settings → Variables (**Secret**): `SUPABASE_SERVICE_KEY` (chave *service_role* do Supabase) e `AUTOTRACK_TOKEN` (inventa uma palavra-passe longa).
5. Settings → Triggers → **Cron**: `0 * * * *` (de hora a hora).

## Testar (ainda sem escrever)
```
curl -X POST "https://trackall-autotrack.<a-tua-conta>.workers.dev/run" -H "Authorization: Bearer <AUTOTRACK_TOKEN>"
```
Devolve `{applied:false, adds, statusChanges, queue, preview:[…]}`. Quando o resultado fizer sentido, cria a variável `AUTOTRACK_APPLY` = `1`.

## Desfazer / desligar
Apagar o Cron ou pôr `AUTOTRACK_APPLY` a 0 pára tudo. O registo das últimas 200 mudanças está em `__autotrack__.data.log` (o ecrã de desfazer vem no PR 3).

## Se o AniList bloquear o Cloudflare (403 "manually blocked")
Acontece com IPs partilhados do Cloudflare. Alternativa: o GitHub Actions corre a mesma lógica (`.github/workflows/autotrack.yml`, `scripts/autotrack-run.mjs`).
Repositório → Settings → Secrets and variables → Actions:
- **Variables:** `AUTOTRACK_USER_ID`, `ANILIST_USER`, `SUPABASE_URL` (e `AUTOTRACK_APPLY` = `1` quando quiseres que escreva).
- **Secrets:** `SUPABASE_SERVICE_KEY`.
Teste: Actions → "Track automático (AniList)" → Run workflow (apply = 0) → ver o registo.

## Ecrã na app
Definições → **Track automático** (só aparece depois da primeira corrida): interruptor (grava `enabled` na linha `__autotrack__`; o script não corre nem escreve se estiver desligado), fila «Para decidir» (grava `links`/`ignored`) e registo com «Desfazer». Desfazer uma obra nova apaga-a; desfazer uma subida repõe o estado anterior; se mexeste na obra depois, pede confirmação.

## Playnite (jogos e visual novels)
`POST https://<worker>/playnite` com `Authorization: Bearer <AUTOTRACK_TOKEN>` e corpo `{ "events": [ … ] }` (1 a 200). Cada evento:
`{ playniteId, name, folderName?, kind: "game"|"vn", steamAppId?, vndbId?, platform?, year?, description?, genres?[], coverB64? (JPEG pequeno, máx. 400 KB), totalSeconds, lastPlayedAt? }`.
- Jogo novo entra como **Planejado**; passa a **Assistindo** quando `totalSeconds` ≥ 20 min. Nunca baixa estado. O tempo fica só como dado escondido (`playSeconds`), nunca é mostrado.
- Ids: visual novel com VNDB → `vndb-vN`; jogo com Steam → `steam-<appid>`; senão `pn-<id do Playnite>`.
- Liga por título (ou nome da pasta de instalação) a itens existentes; dúvida → fila «Para decidir». O que apagaste não volta.
- A capa (se vier) sobe para o Storage (`profile-images`) e só o URL curto é guardado.
- Pré-visualização por defeito (`?dry=1` ou sem `AUTOTRACK_APPLY=1`). Lógica pura em `src/lib/playniteSync.js`.

## Cron pontual: o Cloudflare lança o workflow do GitHub
O Cron do GitHub (`7 * * * *`) é «melhor esforço»: atrasa ou salta corridas (na prática, poucas por dia). O Cron do Cloudflare é pontual,
por isso o Worker `trackall-autotrack` passa a **lançar o workflow** de hora a hora (a leitura do AniList continua a correr no GitHub).

1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token:
   só este repositório, permissão **Actions: Read and write** (nenhuma outra), validade à tua escolha.
2. Cloudflare → Worker `trackall-autotrack` → Settings → Variables and Secrets → **Secret** `GITHUB_TOKEN` = o token.
   (Opcionais, texto: `GITHUB_REPO`, `GITHUB_WORKFLOW`, `GITHUB_REF`; por defeito `mcmeskajr-prog/trackall`, `autotrack.yml`, `main`.)
3. Cola o `worker/autotrack.bundle.js` novo em Edit code → Deploy. O Cron `0 * * * *` que já existe passa a chamar o GitHub.
4. Teste: `POST /dispatch` com `Authorization: Bearer <AUTOTRACK_TOKEN>` → `{"ok":true,"status":204}` e aparece uma corrida em Actions.
O workflow recebe `apply=1` se a variável `AUTOTRACK_APPLY` do Worker for `1`; senão só pré-visualiza.
