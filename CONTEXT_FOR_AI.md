# TrackAll — Contexto para IA (complemento ao DEV_GUIDE.md)

> Este documento cobre o que **não** está no `DEV_GUIDE.md`: decisões recentes, bugs já corrigidos (para não os repetir), e ideias discutidas mas ainda não implementadas. Lê os dois juntos.

---

## ⚠️ Armadilhas já apanhadas — não repetir

1. **`position: fixed` quebrado por um ancestor com `transform`**
   Há uma `div` (`mainSwipeContentRef`) que envolve quase todo o conteúdo da app (usada para o gesto de deslizar entre separadores no mobile) com `transform: translate3d(0,0,0)` sempre ativo. Qualquer modal com `position: fixed` renderizado *dentro* dela fica desalinhado (aparece fora do ecrã visível, obrigando a scroll para o encontrar), porque o `transform` cria um novo containing block.
   **Regra:** qualquer modal/overlay novo tem de ser renderizado com `createPortal(..., document.body)` (de `react-dom`), nunca só `position: fixed` direto dentro da árvore normal. Já corrigido em `CropModal`, `CollectionModal`, `TierListEditor`, `TierListViewer`. O `DetailModal` também passou a portal (2026-10: a barra de ações ficava cortada pela barra de navegação do telemóvel por causa do stacking context). Se criares um modal novo, portal desde o início.

2. **Hooks chamados depois de um `return` condicional**
   Uma secção do Início ("Provavelmente nunca vais consumir") tinha um `useState` a meio de uma função só executada às vezes — viola as Regras dos Hooks e causava ecrã branco (`ReferenceError: React is not defined` + crash) assim que a condição mudava. Já corrigido (o estado subiu para o topo do componente, chamado sempre). **Nunca** puderem hooks (`useState`, `useEffect`, etc.) depois de um `if (...) return` dentro de uma função/IIFE — têm de estar sempre no topo do componente, chamados incondicionalmente.

3. **Imagens guardadas como base64 direto na base de dados**
   O avatar/banner do perfil eram recortados e guardados como string base64 gigante (às vezes >1MB de texto) diretamente na coluna `profiles`. Isso fazia o "Guardar" encravar silenciosamente. Corrigido: agora as imagens recortadas são enviadas para o **Supabase Storage** (bucket `profile-images`, público, com policies de INSERT+UPDATE para `authenticated`, caminho `{user_id}/{ficheiro}`) e só o URL curto resultante é guardado na base de dados. Ver `supa.uploadImage(userId, blob, filename)` em `config/supabase.js`. **Qualquer funcionalidade nova de upload de imagem deve usar este padrão, nunca base64 direto.**

4. **`toggleTierlistLike` não devolvia valor**
   Causava contagem de likes sempre a decrescer (mesmo ao dar like, não só ao tirar). Corrigido para devolver `true`/`false`, e o frontend agora bloqueia cliques sobrepostos enquanto um toggle está em curso (`likingTierlistRef`).

5. **Vistas ficam montadas em segundo plano (`display:none`)**
   `App.jsx` monta Home/Biblioteca/Amigos/Perfil em simultâneo e só esconde as inativas. Um `useEffect` com cleanup num componente de uma vista **não** corre ao mudares de página. Foi assim que o tema do amigo ficou "preso" ao ir para o teu Perfil. **Regra:** estado global que depende de uma vista ser a ativa tem de ser derivado de `view` (ex.: `friendTheme = view === "friends" ? friendThemeRaw : null`), não só de mount/unmount.

6. **Barra lateral/inferior e tema temporário**
   Qualquer tema temporário (ex.: o do amigo) não pode mexer na barra lateral nem na `.bottom-nav`: usar `ownDark`/`ownBgColor` (o teu tema), nunca `activeDarkMode`. A regra CSS `!activeDarkMode` força a barra a branco.

7. **`darkMode` da página ≠ do painel**
   Em fundos claros/wallpapers, o texto sobre painéis tem de usar `panelDark ?? darkMode` (ver DEV_GUIDE, "Legibilidade"). Misturar em luminância linear dá o resultado errado; usar sRGB (`lib/contrast.js`).

5. **`mediaIds.js` e `config/supabase.js` já foram dessincronizados do `App.jsx` no passado**
   Antes de mudar a assinatura de qualquer função em `src/lib/` ou `src/config/`, correr `grep` no `App.jsx` por todos os call sites — já aconteceu mais do que uma vez uma função ser reescrita com uma assinatura diferente da que o resto do código espera.

6. **Verificação de sintaxe antes de entregar código**
   Uso `esbuild.transformSync(código, { loader: 'jsx' })` para validar sintaxe antes de dar qualquer ficheiro ao Noé — já apanhou erros reais (declarações duplicadas, vírgulas em falta) que uma leitura visual não apanhava. Recomendo o mesmo processo a quem mexer no código.

7. **`scroll-snap-type: x mandatory` esconde o padding das filas**
   O snap alinhava o 1.º cartão à borda esquerda da fila e "comia" o padding criado para o hover/brilho — por isso o hover do primeiro item colado à barra lateral aparecia cortado. Usar `proximity` + `scroll-padding-inline` igual ao padding (ver "Padrões de UI" no DEV_GUIDE). Filas com `overflow-x:auto` cortam sempre sombras/scale: padding + margem negativa.

8. **Aumentar margens não resolve se a causa é outra**
   O hover cortado foi "corrigido" duas vezes só com padding antes de se descobrir o snap. Antes de repetir uma correção que não resultou, procurar a causa (`grep` por `scroll-snap`, `overflow`, `transform` nos ancestrais).

9. **Arranque da PWA: o fundo tem de existir antes do React**
   As barras brancas no arranque eram o fundo por defeito do browser antes do CSS carregar. Fundo escuro inline no `index.html` + `theme_color`/`background_color` escuros no manifest. A PWA instalada só apanha alterações do manifest depois de reinstalar.

10. **O gesto de deslizar entre separadores usa o conteúdo todo**
   `mainSwipeContentRef` recebe `translate3d` e opacidade durante o gesto; o "peek" é só um indicador pequeno. Não voltar a pôr um fundo opaco no peek (tapava a página e o fundo da app).

11. **Dependências de `isMobileDevice`**
   É reativo (`matchMedia`), mas há código que ainda lê `window.innerWidth` uma vez. Ao mexer em layout mobile, testar rodar o ecrã/redimensionar.

12. **APIs: `chapters` só vem em obras terminadas**
   AniList devolve `chapters: null` para mangás/manhwas em publicação. Nunca assumir um total para barras de progresso.

13. **Importações: ligar às APIs, nunca inventar datas**
   Itens importados têm de usar ids das APIs (`al-anime-N`, `gb-…`, `tmdb-…`) — ids próprios (`pb-`, `mihon-`, `lb-`) deixam o item sem banner/descrição/personagens. Sem data de conclusão **não** se põe `addedAt` (o Diário mostra `completo` + `addedAt`; nunca usar `Date.now()` como data). Todo o lote leva `importedFrom`/`importedAt` e o toast tem "Desfazer" (`saveLibrary(before)`). Detalhes no DEV_GUIDE ("Importações").

14. **Pesquisa por nome: mostrar o melhor de cada tipo**
   Ordenar só por semelhança escondia o anime atrás de 3 livros ("Highschool DxD"). `rankOptions` põe o melhor de cada tipo à frente. E o utilizador tem de poder corrigir à mão (procurar outro título), nunca ficar preso ao palpite.

15. **`React.lazy`: o `Suspense` é local, nunca global**
   Os modais/ecrãs pesados usam `lazyNamed` (`src/lib/lazyNamed.js`) e cada um tem o seu `<Suspense fallback={null}>` colado ao componente. Um `Suspense` à volta da app inteira esconderia tudo (display:none) ao carregar um pedaço novo. Não pôr `lazy` em coisas visíveis no arranque.

16. **Hall of Fame ≠ favoritos, e o limite não apaga**
   Um item não está nos dois ao mesmo tempo (ver DEV_GUIDE). O Hall of Fame tem 10 (5 × 2), literal no código; não há constante de limite.

17. **Hall of Fame e favoritos não se repetem**
   Regra aplicada em `App.jsx` (`toggleFavorite` recusa; `toggleHallOfFame` move o item dos favoritos) e no `DetailModal` (botão desativado). Ao mexer num dos dois, manter a regra nos três sítios.

18. **Arrastar para reordenar em grelha**
   `useDragReorder` usa `data-ridx` nos filhos e `elementFromPoint`; com `handle` arrasta logo pela pega (≡). Funciona em listas e grelhas, mas cada elemento arrastável precisa de `data-ridx`.

19. **Registo de contas novas (Supabase)**
   Com confirmação de e-mail ligada, `signUp` devolve `user` mas **não** `session`: entrar logo "como se estivesse autenticado" faz falhar tudo o que passa por RLS (ex.: pedido de amizade → «new row violates row-level security policy for table friendships»). O `AuthScreen` só entra com `user && session`. O link do e-mail usa o **Site URL** do Supabase (já saiu `localhost:3000` por esquecimento).

20. **`handle_new_user` tem de acompanhar as colunas**
   Ao mover `tmdb_key`/`worker_url` para `profile_private`, o trigger continuou a inserir nas colunas antigas e o registo falhava com «Código de convite inválido» (o erro real ficava escondido atrás do trigger `enforce_invite`). Mexeu em colunas de `profiles`? Rever `handle_new_user` e `upsertProfile`.

21. **Service worker e imagens CORS**
   Nunca pôr em cache respostas opacas de imagens pedidas com `mode: 'cors'` (canvas/`getImageData` deixa de funcionar e a consola enche-se de erros). O `sw.js` v2.1 deixa-as passar.

22. **Um só `darkMode` não serve para tudo**
   A barra lateral sobre wallpaper ficava ilegível porque o texto seguia o `darkMode` da página. Cada superfície com fundo próprio calcula o seu (`sbDark` na barra, `panelDM` nos painéis).

23. **Extrair código sem partir o ecrã**
   Mover blocos grandes (como se fez na Home e nas Definições) é seguro se: (1) ESLint com `no-undef` a 0 erros e (2) o HTML renderizado antes/depois for idêntico (`renderToStaticMarkup`). Só olhar para o diff não chega.

24. **Não desviar o scroll vertical para horizontal**
   Havia um handler `wheel` no `App.jsx` que convertia a roda/trackpad em scroll horizontal nas filas; apanhava o trackpad do PC e impedia descer a página. Foi removido (2026-11-22). Filas: gesto horizontal, shift+roda ou arrastar. Não voltar a pôr.

25. **`auth.signOut()` é global por defeito**
   Sair no PC fechava a sessão no telemóvel. `supa.signOut` usa `{ scope: "local" }`. Só a eliminação de conta usa o `signOut` global, de propósito.

26. **Strings no bloco errado de `translations.js`**
   ~100 textos em português apareciam na versão inglesa por estarem (ou faltarem) no bloco `en`. Toda a string nova tem de existir em `pt` **e** `en`. Em componentes novos, preferir `T(en, pt)`/`lang === "en"` apenas quando não vale a pena uma chave.

27. **VNDB: CORS por confirmar, capas explícitas, uso não comercial**
   `api/vndb.js` chama o VNDB direto e cai para o Worker `/vndb`; o CORS nunca foi testado em produção (a sandbox não tem rede). Capas com `image.sexual >= 1.5` escondem-se e ficam fora do Explorar. A API é gratuita só para uso **não comercial** (rever antes de aceitar doações/planos, tal como TMDB e Hardcover).

28. **Ampliar uma imagem não cria detalhe**
   O recorte (`CropModal`) reamostra uma só vez a partir do original, em passos de 2×, com nitidez leve, e avisa quando a imagem é pequena. Banner nítido = origem com ≥ 1600 px de largura (2:1). Não prometer mais do que isso; a ampliação com IA (botão opcional) ficou por fazer.

29. **O Worker do repositório é só uma cópia**
   `worker/worker.js` não é publicado pela Vercel: colar no Cloudflare (Edit code → Deploy) ou `npx wrangler deploy`. Rota nova no ficheiro sem deploy = a app continua a falhar nessa rota. O cabeçalho ainda diz v7.2 (a rota `/vndb` foi adicionada depois sem subir a versão).

30. **Alarmes falsos do hook «commits por enviar»**
   O hook diz «N commits por enviar e sem branch remota» mesmo quando já foi tudo para o GitHub. Confirmar com `git ls-remote origin <branch>` e `git rev-parse --short <branch>`; se coincidirem, não há nada a fazer.

31. **Explorar, landing e capas: pedidos externos no arranque**
   O Explorar e a landing chamam `fetchExplore` (AniList, TMDB, IGDB, VNDB). Têm sempre um fallback (gradientes) e cache em memória de 5 min; qualquer novo ecrã que use capas de APIs deve fazer o mesmo e nunca bloquear o desenho.

---

- **AniList bloqueia o Cloudflare** («You have been manually blocked», 403, também o `trackall-proxy`). Qualquer leitura nova do AniList tem de correr no GitHub Actions ou no PC, nunca num Worker. O importador da app liga direto do browser.
- **Cron do GitHub é pouco fiável** (poucas corridas por dia). A pontualidade vem do Cron do Cloudflare a lançar o workflow (`GITHUB_TOKEN` com validade).
- **Os Workers são colados à mão no Cloudflare** (`worker/worker.js` → `trackall-proxy`; `worker/autotrack.bundle.js` → `trackall-autotrack`, gerado por `npm run build:autotrack`). Mudar o ficheiro no repositório não muda nada até ser colado e feito Deploy; dizer sempre ao Noé qual dos dois e que ficheiro.
- **Linhas `__…` da tabela `library`** (`__hall_of_fame__`, `__autotrack__`) nunca são itens: todos os carregadores as ignoram.
- **`AUTOTRACK_APPLY` existe em dois sítios** (variável do GitHub e do Cloudflare): ao mudar de conta, pausar ambos primeiro.
- **O Noé nunca deve colar segredos no chat** (já aconteceu uma vez com o `AUTOTRACK_TOKEN`; foi pedido que o trocasse). Os segredos define-os ele no Cloudflare/GitHub.

## 🙅 Decisões do Noé a respeitar

- **Home e Perfil no PC ficam como estão** (rejeitou a coluna lateral na Home, o cartão fixo e a fusão de separadores no Perfil). Mexer só em detalhes pedidos por ele.
- Mudanças de comportamento global → opção em Definições, **desligada por defeito**. Desenhos novos passam primeiro pelo canvas.
- Hall of Fame = 10; `MAX_FAVORITES_PER_TYPE` = 7; HoF e favoritos nunca se repetem.
- **Explorar:** sem menu de adicionar nem pré-visualização rápida nos cartões (o clique abre o detalhe normal).
- **Landing:** não usar «grátis para sempre»; botões «Começar» e «Ver demonstração» sem pills; capas em proporção de póster e **sem etiqueta de tipo**; blocos em inglês (com versão PT); o avatar nos perfis de exemplo fica ao centro; não afirmar «legível em fundos claros».
- **Landing, exemplos de personalização:** são exemplos **feitos pelo Noé** mostrados como demonstração (seletor «Try a look»), não um editor.
- **Dicas e boas-vindas:** ecrã único após criar conta (só contas novas), máx. 3 dicas contextuais, **sem** opção nas Definições e sem «Skip tips».
- Sessão: terminar sessão só afeta o dispositivo atual.

---

- **Track automático:** nunca baixa estados nem mexe em notas/favoritos/HoF; jogo novo entra Planejado e só passa a Assistindo aos 20 min; «Completo» nunca é automático; horas e capítulos não aparecem na interface (só viajam escondidos); o que ele apaga não volta; mudanças em itens que já tem (ex.: tipo das obras antigas) só com autorização.
- **Perfil:** Recentes/Em curso com cantos de 3 px, iguais ao Hall of Fame e aos Favoritos; sem pills nem controlos flutuantes.

## ✅ Trabalho recente concluído

**Outubro de 2026 (polimento):** HoF mobile em 2 filas (máx. 10); barras do telemóvel mais escuras (`mkNavBg`/`mixHex`); lupa de pesquisa expansível no topo; scroll lateral com inércia/snap suave (`.hscroll`); gesto entre separadores com indicador pequeno em vez de cortina; fundo escuro desde o 1.º frame na PWA; "Removido · Desfazer"; esqueletos por capa (`CoverImg`) e nos carrosséis de recomendações; ícones SVG (`TypeIcon`, `ActionIcon`); modal de detalhe mobile com barra compacta (rating + Favorito/HoF só ícone); cópia local de arranque (`bootCache`) e migração de imagens base64 → Storage (`imageStore`); `DetailModal` em portal.

- **Fase 1 e 2 da refatoração** (ver DEV_GUIDE.md) — `App.jsx` dividido em `config/`, `lib/`, `api/`. Fases 3-5 (componentes UI, modais, views) estão **pausadas de propósito**, para andarem a par do trabalho visual.
- **Pesquisa reformulada**: resultados por tipo deixaram de se apagar ao trocar de separador; corrigida uma condição de corrida em respostas fora de ordem; ordenação por relevância; limites de resultados subidos (15→24/40 consoante a API); `searchSteam` passou a usar o Worker (Cloudflare) em vez de chamar a Steam diretamente do browser (evita erro de CORS).
- **3 traduções corrigidas** em `translations.js`: `favorites`, `diary`, `password` (estavam em inglês dentro do bloco `pt:`).
- **Visual**: efeito "vidro fosco" (`backdrop-filter: blur` + fundo translúcido) nos cards de pesquisa e nos modais/cartões de Listas e Tier Lists (`.modal-glass`); hover consistente (título + rating no gradiente escuro) em Favoritos/Completados/Biblioteca, incluindo o modo Compacto; modo de tamanho "Grande" novo na Biblioteca e nas Listas (P/M/G); cabeçalhos sem ícone onde pedido ("Recentes", "Para Hoje", etc.); componente `TiltCard` reutilizável — inclinação 3D + brilho a seguir o rato no hover, sem custo de performance (mexe direto no DOM via `ref`, throttled a 1x por frame com `requestAnimationFrame`, nunca usa `useState` para a posição do rato). Aplicado no "Melhor para Hoje", Hall of Fame e Favoritos.
- **Tier Lists / Listas**: lista de itens do "Editar Coleção" passou de texto empilhado para grelha de mini-capas com hover; `TierListViewer` passou a ter filas tipo "prateleira" com scroll horizontal e contador por tier; itens da Tier List agora clicáveis (abrem o `DetailModal` por cima, usando o portal).

**Outubro de 2026 (segurança, testes, importações):** RLS revisto (amizades, segredos em `profile_private`, convites por trigger); Vitest (90 testes em `src/lib`); arranque sem flash (`trackall_boot_theme`); perfil de amigo com o mesmo layout do próprio; importadores **AniList**, **Colar uma lista** e **Goodreads (CSV)** com pré-visualização e Desfazer.

**2026-10-28:** ecrã da pilha de favoritos no telemóvel (cartão de destaque + grelha); Hall of Fame e favoritos sem repetição; flor `Sakura` na nota do HoF do telemóvel; maquetes no canvas para HoF com 10/8/6.

**Próximos passos combinados (2026-10-28):** testar no telemóvel → **desempenho/fluidez** (medir primeiro) → checklist para partilhar → HoF 8 ou 6 (decidir após testes) → ligar itens antigos/MAL → Conquistas por último. Pendente pequeno: limpeza única de itens que estão no HoF e nos favoritos.

**31 de outubro de 2026 (desempenho):** contextos memoizados (`ContextBridges`), `TopSearchInput` com debounce, `ProfileView` lazy, vistas pesadas só montam na 1.ª visita (`seen` ref no `App.jsx`), `manualChunks` no `vite.config.js`, service worker v2 (clone síncrono), fontes num só pedido não bloqueante. Lighthouse mobile: 71, TBT ~1,5 s (custo em Style & Layout). Noé acha a app já boa → **otimização em pausa**; retomar com profile de «Recalculate Style» (ver DEV_GUIDE «Desempenho»). Próximo: checklist antes de partilhar.

**1 de novembro de 2026:** perfil mobile com ⚙ (menu) e Recentes logo após o Hall of Fame; pilhas de favoritos com as 7 capas; Hall of Fame sem bordas; feed dos amigos na Home (hover só na capa, avatar abre o perfil do amigo); «Completar outra vez» (`item.revisions`, só o Diário conta as vezes); log rápido com data, destaques e revisão; DetailModal sem scroll por trás. Detalhes no DEV_GUIDE («Ronda de 1 de novembro»). **Próximo:** checklist antes de partilhar (exportar dados JSON, apagar conta + política de privacidade, limites de upload, atribuição TMDB, monitorização).

**2–6 de novembro de 2026:** log rápido mais rápido e com Desfazer; banners de jogos (IGDB); pequenos detalhes (pré-carregar detalhes, `PwaHints`, `errorReporting`, estados vazios); exportar dados + apagar conta + política de privacidade feitos (falta só a chave Sentry e os limites de upload); personalização refeita (barra lateral vidro/sólida/transparente, brilho no topo só no Perfil, HoF centrado com poucos itens, Definições reorganizadas); correções de registo/amizades no Supabase; arrumação (`views/home/`, `ProfileSettings`). Detalhes no DEV_GUIDE («Ronda de 2 a 6 de novembro»). **Adiado pelo Noé:** limites de upload, atalhos de teclado, retrospetiva anual, lembrete de backup. **Por decidir:** nome de utilizador no registo (perguntar ou gerar do e-mail).

**25 nov – 3 dez 2026:** **Registar** (`LogScreen.jsx`, mobile + PC) substitui o `RatingOverlay`; barra inferior flutuante em vidro com «+» integrado (cantos arredondados, não colada); **Biblioteca como estante** (Filtros em folha/diálogo, vistas grelha/compacta/lista(PC)/prateleiras, separadores sublinhados, sem barra lateral nem linha de resumo; lista do PC com nota pessoal e data de conclusão); capas de HoF/Favoritos com cantos de 3px; limpeza de código morto. Ver a ronda correspondente no `DEV_GUIDE.md`. **Regras novas do Noé:** nada pode parecer que flutua dentro de folhas/diálogos (botões colados ao fundo; a barra de navegação em si é flutuante por escolha dele); sem botões verdes; sem UI de capítulos/episódios/horas; mudanças de comportamento só como opção desligada por defeito. **Adiado:** redesign da Home (conceito B no canvas, `HomeUtil`), «Limpar a fila», onde fica o resumo da estante, exportação para Markdown/Obsidian (ideia).

**9–24 de novembro de 2026:** Home «sharp» (destaque sem caixa, notas na mesma escala, feed de amigos mais limpo); Livros com Open Library + Hardcover e Comics com séries/volumes/personagens (Worker v7.0–v7.2); isolamento entre contas e feed sem itens sem data; painéis legíveis sobre wallpaper claro (`profiles.legible_panels`); ~100 traduções corrigidas, apagar conta mais seguro e política de privacidade nova; ajustes de telemóvel; **separador Explorar** (AniList, TMDB, IGDB, VNDB; ordenar/ano/estado, vidro nos controlos); **Visual Novels (VNDB)**; separadores da Biblioteca compactos no PC; scroll natural; landing nova com capas de vários tipos e blocos «What makes us different»; sessão só no dispositivo atual; recorte de imagens com ampliação melhor e aviso. Detalhes no DEV_GUIDE («Ronda de 9 a 24 de novembro»). **Próximo:** ecrã de boas-vindas + 3 dicas; looks de demonstração na landing (aguardam as capturas do Noé); depois testes em produção (CORS do VNDB, capas da landing, sessão em dois dispositivos).

**Por fazer nas importações:** função "Ligar" para itens antigos (`pb-`/`mihon-`/`lb-`) → registo da API; fazer Letterboxd/Mihon/Paperback resolverem para ids de API; MyAnimeList (XML/Jikan); possível limpeza de lotes por `importedFrom`.

**28 de outubro de 2026:** Hall of Fame mantém 10 (8 e 6 estudados no canvas, não adotados) e flor de sakura mais pequena nas notas do telemóvel; ecrã da pilha de favoritos redesenhado (destaque grande + grelha); Hall of Fame e favoritos sem repetição; importador do Goodreads; primeira passagem de desempenho (code splitting). **Prioridades do Noé a seguir:** desempenho e otimização o máximo possível → checklist para partilhar → Conquistas no fim.

**4–12 dez 2026 (track automático, PRs #24–#37):** manga/manhwa/light novels via Mihon → AniList → GitHub Actions, jogos/VNs via extensão do Playnite → Worker `trackall-autotrack`; secção «Track automático» nas Definições (fila, registo, Desfazer); manhwa/light novels detetados por país/formato; detalhe de jogos com IGDB por título e Steam como alternativa; perfil com frase editável por toque longo e «Em curso» alinhado com Recentes. Já a funcionar na conta real do Noé. Ver o capítulo «Track automático» do `DEV_GUIDE.md`.

## 🧭 Ideias discutidas mas NÃO implementadas ainda

**Próximos passos combinados (2026-10-16):** rever Perfil no telemóvel → **parte social/Amigos** (rever, corrigir, melhorar) → **Conquistas** (16 × 3 níveis, faixa sob o Hall of Fame; desenho feito no canvas) → "+1 ep" opcional → checklist para partilhar (exportar dados, apagar conta, privacidade, limites de upload, termos TMDB/Vercel, monitorização). Detalhes no DEV_GUIDE ("Estado atual e roadmap").

Inspiração vinda do site **Passportdex** (referência visual dada pelo Noé — perfis de media com personalidade, tilt nos cards, organização em prateleiras com contagem):

- **Redesign do Perfil**: não pôr a foto de perfil ao centro com media à volta (decidido contra isto — não escala com 226+ itens, e desvia o foco de "o que gostas" para "quem és"). Direção acordada: um item em destaque (ex: Hall of Fame #1) com tilt no topo do Perfil, mantendo a foto pequena como identificador.
- **"A ver/jogar agora"**: chegámos a implementar um chip por baixo do nome no Perfil (capa + "A jogar: X"), mas foi removido a pedido — vai ser repensado a sério mais tarde, não como estava.
- **Badge de nota uniforme**: usar sempre o mesmo componente de "badge circular com nota" em vez de texto solto (★7.5) espalhado por vários sítios.
- **Barra de cor por tipo de media** nas capas das prateleiras (usar `TYPE_COLORS`, já existente no código mas pouco usado visualmente).
- **Tier Lists / Listas — funcionalidade** (âmbito futuro, explicitamente adiado): permitir incluir personagens misturados com media (as Listas já suportam personagens; confirmar se as Tier Lists também); inserção manual de um item quando não há informação disponível na API.

## 🗄️ Infraestrutura

- **Supabase Storage**: bucket `profile-images` (público; o bucket `covers` já não é usado), policies de INSERT/UPDATE para `authenticated`, restritas à pasta `{auth.uid()}/...`. Usado para avatar e banner do perfil.
- **Cloudflare Worker** (`trackall-proxy`, cópia em `worker/worker.js`, publicada à mão): proxy para AniList, TMDB, IGDB, Steam, ComicVine, Google Books, Open Library, Hardcover, OMDb, HLTB e VNDB (`/vndb`). Segredos no Cloudflare: IGDB (`IGDB_CLIENT_ID`/`IGDB_CLIENT_SECRET`) e `HARDCOVER_TOKEN`. Debug com `npx wrangler tail trackall-proxy` se aparecer 503 (muitas vezes é só cold start).
- **Track automático:** Worker `trackall-autotrack` (cópia em `worker/autotrack/`, bundle em `worker/autotrack.bundle.js`; rotas `/health`, `/run`, `/dispatch`, `/playnite`), workflow `.github/workflows/autotrack.yml`, extensão `playnite/TrackAllSync/`. Segredos no Cloudflare: `SUPABASE_SERVICE_KEY`, `AUTOTRACK_TOKEN`, `GITHUB_TOKEN`; no GitHub: `SUPABASE_SERVICE_KEY`. O `trackall-proxy` ganhou `GET /steam-app`.
- **Workflow:** desde novembro de 2026 a IA trabalha numa branch por tema e abre uma **Pull Request**; o Noé testa (deploy de pré-visualização/produção na Vercel) e faz o merge. PRs #1 a #37 já na `main`. É uma PWA com service worker — se uma correção parecer não ter efeito mesmo depois de deploy, suspeitar de cache do service worker antes de mais nada (Application → Service Workers → Unregister, e/ou Clear site data).
- **Documentação:** a referência é `DEV_GUIDE.md` e `CONTEXT_FOR_AI.md` **na raiz**. As cópias antigas que havia em `src/components/` foram apagadas.
