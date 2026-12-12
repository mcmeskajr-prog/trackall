# 📘 TrackAll — Developer Guide

> **Última atualização:** 2026-11-24 (Explorar, Visual Novels, Home «sharp», Livros/Comics, landing nova, sessão só neste dispositivo, recorte de imagem; antes: 2026-11-06 arrumação do código; 2026-10-26 perfil de amigo igual ao próprio)
> **Estado:** App estável. `App.jsx` ~3040 linhas. 137 testes (14 ficheiros). Trabalho feito por **branches + Pull Requests** no GitHub (PR #1 a #10 já na `main`).

---

## 🎯 Visão Geral

**TrackAll** é uma aplicação web para tracking de media (anime, manga, séries, filmes, jogos, **visual novels**, livros, manhwa, light novels, comics).

- **Stack:** React + Vite + Supabase
- **Deploy:** Vercel (via GitHub)
- **Língua:** PT/EN (i18n via `translations.js`)
- **PWA:** instalável, com service worker; fundo escuro desde o 1.º frame (ver secção PWA)
- **Estado:** `App.jsx` ~2400 linhas (CollectionViewer, TierListEditor, TierListViewer, LogScreen, SidebarSearch, GlobalStyles, DesktopSidebar, TopNav, BottomNav e LogSheet já extraídos para `components/`; dados de demo em `config/demoData.js`)

---

## ⚠️ Contrato entre módulos — lições da refatorização (2026-09-01)

A separação do `App.jsx` monolítico em `config/` e `lib/` introduziu 4 bugs em produção, todos pela mesma causa raiz: **um módulo novo foi escrito a partir do que "fazia sentido" ou do que o `DEV_GUIDE.md` dizia, sem confirmar contra as chamadas reais já existentes no `App.jsx`.** Regras para não repetir:

1. **`App.jsx` é a fonte da verdade, não este guia.** Antes de implementar ou alterar qualquer função em `config/` ou `lib/`, corre `grep -n "nomeDaFuncao(" src/App.jsx` e lê **todos** os call sites — assinatura de argumentos e forma do valor devolvido. Só depois escreve a função. Este guia deve ser atualizado a seguir, nunca ao contrário.
2. **Nunca assumir nomes de colunas do Supabase.** Confirma no dashboard (ou no SQL editor) antes de escrever `.eq()`/`.or()`. Um nome de coluna errado dá erro 400 que não aparece como crash imediato — só quebra silenciosamente mais tarde num `useMemo` que espera dados que nunca chegaram.
3. **Qualquer wrapper que leia uma tabela em forma de "biblioteca" (`library`, e no futuro semelhantes) tem de devolver exatamente a forma que o resto da app espera** — neste caso um objeto `{ [id]: item }`, nunca o array de linhas do Supabase. Verifica isso com `Object.entries`/`Object.values` nos consumidores antes de decidir a forma de retorno.
4. **Se o `DEV_GUIDE.md` lista uma função que não está exportada** (aconteceu com `normalizeMediaItem`, documentada mas nunca implementada), trata isso como um bug a corrigir, não como documentação a ignorar — procura todos os usos antes de assumir que "não é preciso".
5. **Depois de qualquer alteração a `config/supabase.js` ou `lib/mediaIds.js`, testar manualmente o fluxo completo**, não só o que motivou a alteração: login → biblioteca carrega com capas e tipos corretos → adicionar item → dar rating → remover item → pedidos de amizade. Estes 5 pontos cobrem quase todos os call sites críticos destes dois ficheiros.

6. **Mudanças de UI: confirmar no telemóvel *e* no PC.** Várias correções falharam à primeira por só se testar um dos lados (hover cortado = snap + overflow; modal cortado = stacking context). Ver "Padrões de UI".

---

## 📁 Estrutura do Projeto

TrackAll/
- DEV_GUIDE.md (este ficheiro)
- index.html
- package.json
- vite.config.js
- public/ (favicon, manifest, sw.js, etc.)
- src/
  - App.jsx (componente principal)
  - main.jsx
  - translations.js
  - config/
    - constants.js (MEDIA_TYPES, STATUS, TIERS, COLORS)
    - theme.js (ACCENT_PRESETS, BG_PRESETS, color utils)
    - supabase.js (cliente Supabase + wrapper supa)
  - lib/
    - mediaIds.js (normalização de IDs)
    - consumptionTime.js (lógica "Quando Consumir?")
  - api/ (Fase 2 — anilist.js, tmdb.js, igdb.js, books.js, comicvine.js, details.js, recommendations.js, smartSearch.js)
  - components/ (ActionIcon, AppearanceSettings, AuthScreen, CollectionCard, CollectionModal, CollectionViewer, CoverEditModal, CoverImg, CropModal, DetailModal, FeaturedPickerModal, FeedTab, FriendsView, LandingPage, LetterboxdImportModal, LibGroupedList, MediaCard, MihonImportModal, Notification, PaperbackImportModal, ProfileCard, ProfileEstatisticas, ProfileStats, ProfileTabCompletos, ProfileTabDiario, ProfileView, RatingOverlay, RecentSection, RecoCarousel, SidebarSearch, Skeleton, StarRating, TierListCard, TierListEditor, TierListViewer, TiltCard, TypeIcon, VirtualGrid)
  - contexts/ (ThemeContext: useTheme/useAccent/useDarkMode/useIsMobile; LangContext: useLang)
  - components/ novos: GoodreadsImportModal, NotesImportModal, AniListImportModal, Sakura, ProfileFavsMobile
  - lib/ (inclui utils.js, importParsers.js, **bootCache.js**, **imageStore.js**, **libraryDiff.js**, **anilistImport.js**, **notesImport.js**, **goodreadsImport.js**, **lazyNamed.js**)
  - views/ (HomeView, LibraryView, SearchView — estado fica no TrackAll, a vista recebe props)
  - **Atualização 2026-11-06:**
    - views/home/ — a `HomeView` só compõe blocos: `HomeHero`, `HomeStatsStrip`, `HomeQuickPicks`, `HomeEmpty`, `HomeRows` (Completados + feed de amigos), `HomeWhenToConsume`, `HomeGraveyard`, `HomeInsights`, `HomeRecos`, `homeUtils.js`
    - components/ novos desde a última listagem: `ProfileSettings` (separador Definições), `ProfileMenu`, `ProfileActivity`, `ProfileFavsMobile`, `PersonalizeMobile`, `FriendProfile`, `FriendAvatar`, `HomeFriendsFeed`, `PwaHints`, `CompletedPanel`, `ContextBridges`, `TopSearchInput`, `WallpaperLayer`, `BannerEditor`, `BannerHero`, `ColorPicker`
    - lib/ novos: `uiPrefs.js`, `imageCheck.js`, `exportData.js`, `errorReporting.js`, `friendHighlights.js`, `revisions.js`, `bannerColors.js`, `contrast.js`

  - **Atualização 2026-11-24:**
    - views/: `ExploreView` (separador Explorar). `views/home/` ganhou `HomeSection` e `useHomePicks` (escolha do destaque); `FeaturedCardPC` e `DiaryRecent` em `components/`.
    - api/ novos: `explore.js` (Explorar), `vndb.js` (Visual Novels); `books.js` (Open Library/Hardcover) e `comicvine.js` com funções testadas (`*.test.js`).
    - components/ novos: `LandingSections` (blocos «What makes us different»), `MalImportModal`, `ProfileHeaderPC`, `BannerFraming`.
    - lib/ novos: `malImport.js` (+ teste), `usePersistedState.js`, `legibility.test.js`.
    - `worker/worker.js`: cópia versionada do Worker (v7.2 + rota `/vndb`). **Não é publicada pela Vercel** — ver «Cloudflare Worker».
    - As cópias antigas de `DEV_GUIDE.md` e `CONTEXT_FOR_AI.md` que havia em `src/components/` foram apagadas: a referência é só a da **raiz**.

---

## 🧩 Módulos — Fase 1 (Concluída)

### `src/config/constants.js`
**O que contém:**
- `MEDIA_TYPES` — Array de todos os tipos de media suportados (id, label PT/EN, ícone)
- `STATUS_OPTIONS` — Estados possíveis (assistindo, completo, planejado, dropado, pausado)
- `TIER_LEVELS` — Níveis S/A/B/C/D com cores
- `TYPE_COLORS` — Mapa de cor por tipo de media
- `MONTH_PT` / `MONTH_EN` — Meses abreviados
- `mediaLabel(m, lang)` — Retorna label no idioma correto
- `getMediaTypeLabel(type, lang)` — Label de um tipo específico
- `statusLabel(s, lang)` — Label de um status específico

**Quando editar:**
- Adicionar novo tipo de media → adicionar entrada em `MEDIA_TYPES` + cor em `TYPE_COLORS`
- Mudar cores dos tiers → editar `TIER_LEVELS`
- Adicionar novo status → editar `STATUS_OPTIONS`

---

### `src/config/theme.js`
**O que contém:**
- `ACCENT_PRESETS` — 8 cores de destaque pré-definidas (Laranja, Roxo, Ciano, Rosa, Verde, Azul, Amarelo, Vermelho)
- `BG_PRESETS` — 8 fundos pré-definidos (4 escuros + 4 claros)
- `isColorDark(hex)` — Detecta se uma cor hex é escura ou clara (luminância)
- `accentShade(hex, shiftDeg)` — Gera variação da cor com rotação de matiz
- `accentVariant(hex, index)` — Gera 6 variações subtis (hue ±10°, brilho ±8%)

**Quando editar:**
- Adicionar nova cor de destaque → adicionar em `ACCENT_PRESETS`
- Adicionar novo fundo → adicionar em `BG_PRESETS`
- Ajustar algoritmo de cor → editar as funções

---

### `src/config/supabase.js`
**O que contém:**
- `supabase` — Cliente oficial do Supabase (SDK)
- `supa` — Wrapper com métodos de alto nível:
  - **Auth:** `signUp`, `signIn`, `signOut` (**só neste dispositivo**: `auth.signOut({ scope: "local" })`; o padrão do Supabase é global e fechava a sessão no telemóvel ao sair no PC), `getSession`
  - **Profile:** `getProfile`, `upsertProfile`, `updateUsername`
  - **Library:** `getLibrary`, `upsertLibraryItem`, `deleteLibraryItem`
  - **Favorites:** `updateFavorites`
  - **Friends:** `searchUsers`, `sendFriendRequest`, `acceptFriendRequest`, `declineFriendRequest`, `removeFriend`, `getFriendships`, `getFriendLibrary`, `getFriendProfile`
  - **Tier Lists:** `getPopularTierlists`, `getUserTierlists`, `createTierlist`, `updateTierlist`, `deleteTierlist`, `toggleTierlistLike`, `getUserLikes`
  - **Collections:** `getUserCollections`, `createCollection`, `updateCollection`, `deleteCollection`, `toggleCollectionLike`, `getUserCollectionLikes`

**Quando editar:**
- Mudar URL/Key do Supabase → editar `SUPABASE_URL` / `SUPABASE_KEY` no topo
- Adicionar nova tabela → adicionar método em `supa`
- Mudar schema → atualizar queries nos métodos
- **Confirmar sempre os nomes reais das colunas no dashboard do Supabase antes de escrever `.eq()`/`.or()`** — a tabela `friendships` usa `requester_id`/`addressee_id`, não `user_id`/`friend_id`; assumir nomes "óbvios" já causou um 400 silencioso em produção.
- `getLibrary(userId)` **tem de devolver um objeto `{ [media_id]: item }`**, nunca o array de linhas cru do Supabase — todo o resto da app (`items`, `saveLibrary`, `findLibraryEntry`) assume essa forma.

---

### `src/lib/mediaIds.js`
**O que contém (assinaturas reais, confirmadas contra as chamadas em `App.jsx` — ver ⚠️ abaixo):**
- `normalizeMediaId(id, type)` — Normaliza IDs (lowercase, remove espaços e chars especiais). `type` existe só por compatibilidade com as chamadas, não afeta o resultado.
- `mediaIdCandidates(id, type)` — Recebe um **id + type** (não um objeto `item`!) e devolve um array de IDs candidatos, para procurar correspondências na biblioteca.
- `findLibraryEntry(library, id, type)` — Procura um item na biblioteca (`library` é sempre um objeto `{ [id]: item }`). Devolve **`{ key, item }`** ou `null` — nunca o item "nu".
- `normalizeMediaItem(item)` — Recebe um item vindo de uma API externa e garante `id`/`type`/`title`/`cover` preenchidos, preservando os restantes campos. Usado em `addToLibrary`, `toggleFavorite`, `toggleHallOfFame`, log rápido.

**Quando editar:**
- Mudar lógica de matching → editar `normalizeMediaId`
- Adicionar novo campo de ID → editar `mediaIdCandidates`
- **Antes de mudar qualquer assinatura aqui, corre `grep -n "findLibraryEntry(\|mediaIdCandidates(\|normalizeMediaId(\|normalizeMediaItem(" src/App.jsx`** e confirma que todas as chamadas continuam compatíveis — este ficheiro já esteve completamente dessincronizado do `App.jsx` (ver secção ⚠️).

---

### `src/lib/consumptionTime.js`
**O que contém:**
- `getConsumptionTime(item)` — Determina slot ideal (hoje / fim de semana / férias) baseado no tipo de media e status "planejado"

**Quando editar:**
- Mudar lógica de slots → editar a função
- Adicionar novo tipo de media → adicionar regra no `if/else`

---

## 🧩 Módulos — Fase 2 (Concluída)

Todas as chamadas a APIs externas saíram do `App.jsx` para `src/api/`. Ordem de extração (por dependência — os últimos dependem dos primeiros):

### `src/api/anilist.js`
- `searchAniList(query, type, workerUrl, format?, country?)` — pesquisa anime/manga/manhwa/light novels
- `fetchAniListSafe(urls, body)` — tenta várias URLs (direta + proxy) em paralelo, devolve o primeiro resultado válido. **Exportada e usada diretamente** noutros módulos (`recommendations.js`) e no `App.jsx` (queries GraphQL à medida — modal de personagens, export Mihon), não só internamente.
- `fetchTrendingAnime(workerUrl)`, `fetchTrendingManga(workerUrl)`

### `src/api/tmdb.js`
- `searchTMDB(query, type, key, workerUrl)` — `type` é `"filmes"` ou `"series"`
- `fetchTrendingMovies(tmdbKey, workerUrl)`, `fetchTrendingSeries(tmdbKey, workerUrl)`

### `src/api/igdb.js`
- `searchIGDB(query, workerUrl)`, `searchSteam(query)` (fallback quando IGDB não encontra nada), `fetchTrendingGames(workerUrl)`
- Contém localmente os helpers `SC`/`SB` (URLs de capa/backdrop Steam) — só usados aqui, não exportados

### `src/api/books.js`
- `searchGoogleBooks(query, workerUrl)`

### `src/api/comicvine.js`
- `searchComicVine(query, workerUrl)`

### `src/api/details.js`
- `fetchMediaDetails(item, tmdbKey, workerUrl)` — deteta a fonte pelo prefixo do `item.id` (`tmdb-`, `igdb-`, `gb-`, `cv-`, `al-`) e busca detalhes extra (elenco, temporadas, trailers, etc.). O maior ficheiro de `api/`, mas autocontido — sem dependências de outros módulos de `api/`.

### `src/api/recommendations.js`
- `fetchPersonalizedRecos(library, workerUrl)` — usa a biblioteca do utilizador como "seed" para recomendações. Importa `fetchAniListSafe` de `anilist.js` em vez de duplicar.

### `src/api/smartSearch.js`
- `smartSearch(query, mediaType, keys)` — escolhe a API certa consoante `mediaType` e trata o cache
- `CACHE` (Map) e `cacheKey(q, type)` — **exportados**, porque o `App.jsx` apaga entradas do cache diretamente (`CACHE.delete(cacheKey(q, type))`) ao trocar de tipo de pesquisa, para forçar resultados frescos

### `src/lib/utils.js` (criado durante a Fase 2)
- `shuffle(arr)` — partilhado por `anilist.js`, `tmdb.js` e `igdb.js` (as suas funções de "trending"); não pertence a nenhum ficheiro específico, por isso ficou aqui em vez de duplicado

**Quando editar qualquer ficheiro de `api/`:**
- Confirmar sempre call sites no `App.jsx` com `grep` antes de mudar uma assinatura (ver regra 1 da secção ⚠️ acima)
- Se uma função for usada por mais do que um ficheiro de `api/`, importar entre eles (ex: `recommendations.js` → `anilist.js`) em vez de duplicar
- Validar sintaxe com `esbuild` antes de entregar (`esbuild.transformSync(código, { loader: 'jsx' })`), não confiar em contagem manual de chavetas/parênteses

---

### `src/translations.js`
**O que contém:**
- `STRINGS` — Objeto com todas as strings PT e EN
- `t(key, lang)` — Função de tradução
- `detectLang()` — Deteta idioma do browser
- `saveLang(lang)` — Guarda preferência em localStorage
- `_globalLang` — Variável global de idioma atual

**Quando editar:**
- Adicionar nova string → adicionar em `STRINGS.pt` e `STRINGS.en`
- Corrigir tradução → editar a string correspondente

---

### `src/App.jsx`
**O que contém:**
- Componente principal da aplicação
- Todos os Contexts (Theme, Lang)
- Lógica de routing/views
- Modais e interações
- **Estado atual:** ~3040 linhas (orquestração: estado global, auth/arranque, sincronização da biblioteca, navegação, gesto de deslizar entre separadores)

**Quando editar:**
- Só editar diretamente se for lógica de orquestração
- Nova feature → criar componente/hook/view separado e importar

---

### 👤 Perfil — redesign v2 (desktop e telemóvel concluídos)
Layout desktop (separador Perfil, `ProfileView.jsx`):
- Linha de cima: `ProfileCard` (330px, estica até ao fundo da 2.ª fila do Hall of Fame) + coluna da direita com `ProfileStats` e o Hall of Fame (5 por linha, 2 filas).
- Largura total: filtros partilhados → Recentes → Favoritos (uma fila por tipo, 6 posters + "+N ver todos") → cartões Tier Lists / Minhas Listas → Top géneros.
Layout telemóvel (só `isMobileDevice`; o PC não muda):
- `ProfileCard` compacto numa linha (avatar, nome, editar, sair) → `ProfileStats` com 3 mosaicos + distribuição → **Hall of Fame** → filtros → Recentes (4 por linha) → Favoritos (fila de scroll horizontal por tipo, posters leves de 82px, **máx. 24 por tipo**, sem `TiltCard`/sombras; imagens `loading="lazy"`) → Tier Lists / Listas (2 cartões).
- **Hall of Fame no telemóvel (2026-10):** carrossel de **2 filas** (`.hscroll` com `display:grid; grid-template-rows: repeat(2,auto); grid-auto-flow: column; grid-auto-columns: clamp(104px,29vw,128px)`), capas 2:3 com `CoverImg`, nota (★) no canto e título em gradiente por baixo; **máximo 10** (`hallOfFame.slice(0,10)`, contador "x/10"). Vêem-se ~6–8 sem scroll e a coluna seguinte espreita. Se o item em destaque estiver no Hall of Fame fica com contorno + etiqueta "DESTAQUE" (já **não** é antecipado/duplicado no início da lista — isso fazia passar de 10 itens).
- Separadores: Perfil, Completos, Tier Lists, Listas, Diário, **Definições**.

**Legibilidade em fundos claros e painéis (2026-10):**
- `App.jsx` calcula `panelDark` (o painel é escuro ou claro *depois* de misturar `panelBg`+`panelOpacity` sobre o fundo da página; mistura em **sRGB** com `hexRgb/relLum/isDarkLum/overlayAlpha` de `lib/contrast.js` — em luminância linear errava para painéis escuros a 80 % sobre branco). Vai no `ThemeContext` ao lado de `darkMode` (que continua a ser o da **página**).
- Regra: componentes que desenham **sobre um painel** usam `const darkMode = panelDark ?? pageDark` (`ProfileCard`, `ProfileStats` no cartão mobile, `ProfileEstatisticas`, `TierListCard`, `ProfileActivity`, `ProfileTabDiario`, `AppearanceSettings` via `panelDM` no `ProfileView`). **Exceção:** as *pills* do `ProfileStats` no PC seguem `pageDark` (por decisão: ficam brancas em fundo branco).
- Não alterar o comportamento global de cartões/abas para todos os wallpapers: casos especiais viram **opção, desligada por defeito**. Exemplo: "Fundo das abas" (`TABS_BG_KEY` em `AppearanceSettings.jsx`, só aparece com wallpaper no PC) → `tabsGlass` no `ProfileView`.
- Decoração: a higanbana do `ProfileCard` (PC) é uma máscara CSS (`src/assets/higan-line.webp`) pintada com a cor de destaque, `zIndex:-1` dentro de um contentor `isolation:isolate`, com `mask-image` em degradê — passa **por trás** do texto e nunca é cortada de repente.

Componentes:
- `ProfileCard.jsx`: desktop com item em destaque (`TiltCard`, `hiRes()`), troca de destaque, editar e sair; ramo próprio compacto no telemóvel (com variante de banner). **Partilhado com o perfil de amigo**: sem `onEdit`/`onSignOut`/`onPickFeatured` esconde os botões e o aviso "escolhe um destaque" (só leitura). A prop `profile` usa `{ name, bio, banner, hideBannerMobile }` (camelCase — mapear a partir das colunas `snake_case` de `profiles`).
- `ProfileStats.jsx`: números, barra por tipo, estados e histograma de **20 barras (meias estrelas)**. **Interativo**: a prop `onFilter({type,status,rating,sort})` abre a Biblioteca já filtrada (`openLibraryFiltered` no `App.jsx`; `filterRating` = `null | "rated" | nota`; a Biblioteca mostra um chip "★ 8.5 ✕" para limpar).
- `FeaturedPickerModal.jsx`, `ProfileTabDiario.jsx` (v2), `Sakura` (local do ProfileView).
- `Skeleton.jsx`: `Skeleton`, `PosterGridSkeleton`, `AppSkeleton` (ecrã de arranque com barra lateral/inferior + forma da Home; respeita `prefers-reduced-motion`). Usado no arranque (`authLoading`) e na pesquisa.
- `StarRating.jsx`: arrastar pelas estrelas (metade esquerda = meia estrela), botões − / +, tocar na nota atual limpa, vibração 8ms, guarda **ao largar**. `variant="stars"|"bar"`; se omitido, lê `localStorage.trackall_rating_style` (evento `trackall-rating-style` atualiza ao vivo).

Definições (separador "Definições" do Perfil):
- Navegação: Aparência · Importar · APIs · Geral · Zona de perigo (os modais de importação vivem fora do separador Perfil).
- `AppearanceSettings.jsx`: 5 estilos prontos (Carmim, Meia-noite, Oceano, Floresta, Claro), cor de destaque, fundo (cor PC/mobile, imagem, escurecer, desfoque, parallax), painéis (cor + transparência), texto (contraste), barra lateral, dispositivos separados, estrelas/barra, temas guardados — com pré-visualização ao vivo. Todas as opções antigas foram mantidas.
- **Painéis**: `ThemeContext` expõe `panelBg` (CSS pronto, ou `null` = automático). Aplicado em `ProfileCard`, `ProfileStats`, `ProfileTabDiario`, painéis da Home e `TierListCard`. Novos painéis devem usar `const { panelBg } = useTheme()` → `background: panelBg || <default>`.

Regras e dados:
- O filtro `favFilter` filtra Recentes e Favoritos ao mesmo tempo.
- Limites: Hall of Fame **10**; Favoritos **7 por tipo** (`MAX_FAVORITES_PER_TYPE` em `config/limits.js`; favoritos que já excedam continuam visíveis até serem removidos).
- **Persistência do Hall of Fame (importante):** guarda-se em `library` na linha `__hall_of_fame__` como `{ hall, featured }`, mais cópia local por utilizador (`trackall_hall_of_fame_<id>`, `trackall_featured_<id>`). `loadUserData` junta as fontes (BD, coluna `profiles`, localStorage) e fica com a lista **mais completa**; só se grava depois de carregado (`hallRef.loaded`) através de `persistHall` — nunca gravar `hall: []` por omissão. `saveLibrary` ignora ids que começam por `__`.
- **Sincronização da biblioteca:** `saveLibrary` faz diff por item (`libraryRef`), escreve em fila (`saveQueueRef`) e mostra aviso se falhar. `upsertLibraryItem` tenta upsert por `(user_id, media_id)` e cai para update/insert; `deleteLibraryItem` lança erro.
- Sem barras de cor nos posters (a cor do tipo só aparece em gráficos).
- O botão × de remover favorito é `.fav-rm` (hover, só desktop).

Desenhos de referência: artifact "TrackAll Perfil Redesign" (Claude Design): "FINAL v2", "Estrelas", "Definições · Aparência", "Perfil telemóvel · novo".

Backlog do Perfil: usar o mesmo "destaque dentro do Hall of Fame" no PC; redesenhar Tier Lists e Listas (personagens + itens manuais); redesenhar o modal de detalhe; rever o Perfil inteiro no telemóvel (distribuição e estatísticas ainda pensadas para PC); faixa de **Conquistas** por baixo do Hall of Fame (ver secção Conquistas); remover `compressBanner` e restos do banner.

---

### 🧡 Hall of Fame × Favoritos (2026-10-28)
- **Nunca repetidos:** um item no Hall of Fame não pode ser favorito. `toggleFavorite` recusa (aviso) se o item está no HoF; `toggleHallOfFame` **move** o item: se era favorito, sai dos favoritos ao entrar no HoF. `DetailModal` desativa o botão de favorito ("Já está no Hall of Fame"). Itens que já estavam nos dois **não** são limpos automaticamente (pendente: limpeza única).
- **Ecrã da pilha de favoritos (telemóvel)** — `TypeSheet` em `ProfileFavsMobile.jsx`: 1.º item em cartão grande ("DESTAQUE", capa 132×198) + grelha de 2 colunas com as restantes (número, título, nota); se o nº de capas da grelha é ímpar, a última fica centrada (sem fila órfã). Reordenar: arrastar o ≡ (`useDragReorder` com `handle`, usa `elementFromPoint`, por isso funciona em grelha).
- **Nota no HoF do telemóvel:** pílula pequena (9 px) com a flor `Sakura` (`components/Sakura.jsx`, partilhada com o PC), canto superior direito.
- **Limite do Hall of Fame:** 10 (5 × 2), escrito diretamente no código (`toggleHallOfFame`, `HofGridMobile`, `ProfileView`, `FriendProfile`, `DetailModal`). Sem ficheiro de limites para o Hall of Fame; só `MAX_FAVORITES_PER_TYPE` está em `config/limits.js`. 8 e 6 foram estudados no canvas e **não adotados**.

## 🚀 Arranque, dados e sincronização

**Fluxo de arranque (`App.jsx`):**
1. `authLoading === true` → mostra `AppSkeleton` (forma da Home, barra lateral/inferior).
2. Com sessão: lê a **cópia local** `cacheGet("boot_<userId>")` (`lib/bootCache.js`, IndexedDB `trackall_cache`/`kv`, falha sempre em silêncio). Se existir `{v:1, lib}` com itens → abre **logo** com perfil (leve, do servidor, timeout 8 s) + biblioteca da cópia; em segundo plano `fetchHeavyData` traz biblioteca + Hall of Fame frescos e `applyUserData` atualiza por baixo (`setDataFresh(true)`).
3. Sem cópia (1.º arranque / cache limpa) → `loadUserData` espera até 30 s no esqueleto; se falhar mostra erro e recupera sozinho se os dados chegarem.
- A cópia é regravada depois de cada alteração (`scheduleBootCache`, debounced) e `cacheClearAll()` corre no logout. **Esqueletos só aparecem no 1.º carregamento sem cópia** — com cópia a app nunca mostra o ecrã de esqueleto.
- **Tema sem "flash" (2026-10-26):** a chave `localStorage` `trackall_boot_theme` guarda só cores (`accent, bgColor, bgColorMobile, sidebarColor, panelBg, panelOpacity, bgSeparateDevices`; ~200 B) — escrita por um `useEffect` no `App.jsx` (só com sessão) e limpa no logout. Os `useState` do tema arrancam com ela (`_bt`) e o `index.html` lê-a num script síncrono para pintar o fundo antes do React. Não inclui wallpaper (imagem) de propósito. O 1.º arranque num dispositivo novo usa os valores por defeito.
- `fetchLibrary` exclui a linha especial `__hall_of_fame__`; qualquer id que comece por `__` é ignorado pelo `saveLibrary`.
- `dataFresh` = dados confirmados do servidor. Operações perigosas (migração de imagens, reparações) só correm com `dataFresh === true`, nunca com dados só vindos da cópia local.

**`saveLibrary(lib)`:** atualiza `libraryRef` + estado, agenda cópia local e escreve no Supabase **em fila** (`saveQueueRef`) fazendo diff item a item contra o estado anterior (upsert dos alterados, delete dos removidos). Se falhar mostra aviso "Não foi possível sincronizar". Repor um item removido = `saveLibrary({ ...libraryRef.current, [key]: item })` (o diff volta a fazer o upsert).

**Imagens (`lib/imageStore.js`):** capas personalizadas, fundos e avatar **nunca** ficam em base64 na BD. `persistImage(dataUrl)` envia para o bucket `profile-images` (nome = SHA-1 do conteúdo → a mesma imagem nunca é enviada duas vezes); se falhar mantém o base64 e a **migração única** (`migrateImages`, flag `trackall_img_migrated_<uid>` = `"2"`) tenta mais tarde. O bucket `covers` já não é usado (pode ser apagado).

**Aviso com ação (`Notification.jsx`):** `showNotif(msg, cor, action?)` — `action = { label, onClick }` mostra um botão e prolonga o aviso para 6,5 s. Usado no **"Removido · Desfazer"** (`removeFromLibrary`): repõe o item na biblioteca (não repõe Hall of Fame/favoritos). No telemóvel o aviso fica em baixo, acima da barra de navegação; no PC no canto superior direito. Um temporizador único (`notifTimerRef`) evita que um aviso antigo apague o novo.

---

## 📱 Telemóvel e PWA

**Detetar telemóvel:** `isMobileDevice` no `App.jsx` é **reativo** (`matchMedia('(max-width: 767px)')`), por isso muda ao redimensionar/rodar. Ainda há código que lê `window.innerWidth` uma só vez (gesto de deslizar, alguns handlers) — se mexeres nisso, passa para `isMobileDevice`.
**Ver o telemóvel no PC:** Chrome/Edge → F12 → ícone "Toggle device toolbar" (Ctrl+Shift+M) → escolher um dispositivo. Para toque real (gestos) usar o modo de dispositivo, não só redimensionar a janela.

**Barras (topo e fundo):** a `.bottom-nav` é uma barra **flutuante em vidro** (cantos 26px, margem 12px, `backdrop-filter: blur(18px)`, sombra) com o «+» central integrado (quadrado arredondado 46×46, sem sombra, roda 45° com o menu aberto). A barra do topo é transparente no topo e vidro depois de deslizar. `mixHex` calcula a cor da meta `theme-color` (a barra de estado do sistema). O helper `mkNavBg` foi removido (estava sem uso).
**Pesquisa no topo (mobile):** `mobileSearchOpen` — por omissão só uma lupa 38×38; ao tocar, a barra abre por cima do logo/avatar com autoFocus, Enter pesquisa, Esc/"Cancelar" fecha. No PC/tablet a barra de pesquisa continua sempre visível.
**Gesto de deslizar entre separadores** (`MAIN_SWIPE_VIEWS = home, library, friends, profile`, só `canUseMainSwipe`): o conteúdo (`mainSwipeContentRef`, `translate3d`) acompanha o dedo; o "peek" (`mainSwipePeekRef`) é agora um **indicador pequeno** (ícone + nome do destino) centrado no espaço revelado, que aparece/cresce com a distância; a página que sai perde até 50 % de opacidade. **Já não há cortina preta** a tapar o fundo. `applyMainSwipeStyle(offset, transition)` controla ambos; ao terminar repõe `opacity:1`. Scroll horizontal dentro da página (filas, chips) **bloqueia** o gesto (`isMainSwipeBlockedTarget`, `hasHorizontalScrollableParent`).

**Filas de scroll horizontal (`.hscroll` e `.recents-row`):** `overflow-x:auto; overscroll-behavior-x:contain; -webkit-overflow-scrolling:touch; scrollbar-width:none`; no telemóvel `scroll-snap-type: x proximity` com `scroll-snap-align:start` nos filhos, `scroll-padding-inline` igual ao padding da fila e um esbatido (`mask-image`) nas pontas. Usar `className="hscroll"` em qualquer fila nova (os filhos não encolhem: `.hscroll > * { flex:none }`).

**PWA — arranque sem barras brancas:** o `index.html` tem `<style>html,body,#root{background:#0d1117;min-height:100%}` e `color-scheme: dark` **inline no `<head>`**, para o fundo ser escuro desde o 1.º frame (antes do CSS do React). `theme-color` e `manifest.json` (`theme_color` e `background_color`) = `#0d1117`; `viewport-fit=cover`. O splash do Android usa `background_color` do manifest + ícone; se o ícone tiver margens claras, aparecem — usar um ícone **maskable** com fundo escuro até às bordas. Ao mudar manifest/ícones, a PWA instalada só apanha a alteração depois de **desinstalar e reinstalar** (ou limpar dados do site). Se uma correção não aparecer, suspeitar do **service worker** antes de tudo.

---

## 🎨 Padrões de UI (ler antes de mexer no visual)

- **Hover de cartões (tokens únicos):** 180 ms, `cubic-bezier(.2,.8,.2,1)`, `translateY(-4px) scale(1.03)`, anel `0 0 0 1px ${accent}88, 0 18px 30px -12px ${accent}80`. Seletores usam `> div:first-child` em `.recent-card` / `.fav-card-wrap` (o hover é na capa, não no texto). Desligado em toque (`@media (hover:none)`) e com `prefers-reduced-motion`.
- **Filas com `overflow-x:auto` cortam sombras/scale** (e `overflow-y` passa a `auto` também). Solução: padding à volta + margem negativa igual (`.recents-row` na Home: `padding:12px 12px 20px; margin:-8px -12px -10px`) e brilho mais curto dentro da fila. **Nunca** usar `scroll-snap-type: x mandatory` em filas com padding: o snap alinha o 1.º item à borda e **esconde o padding** (era a causa do "hover cortado junto à barra lateral"). Usar `proximity` + `scroll-padding-inline` = padding (no PC o snap está desligado para a roda do rato deslizar continuamente).
- **Roda do rato / trackpad (2026-11-22):** o scroll vertical **já não é convertido em horizontal** nas filas (o antigo `_wheelOk` foi removido do `App.jsx`: apanhava o trackpad e atrapalhava descer a página). As filas deslizam com o gesto horizontal normal, shift+roda ou arrastar. **Não voltar a pôr** um handler `wheel` que desvie o scroll vertical.
- **Modais/overlays:** `createPortal(..., document.body)` sempre. `DetailModal` também passou a portal (z-index 160 tem de vencer `.bottom-nav` z 50; com o `transform` do conteúdo principal o `position:fixed` fica dentro de outro stacking context e a barra de ações ficava cortada pela navegação).
- **Esqueletos:** `Skeleton` / `SkeletonStyles` (shimmer, respeita reduced-motion) em `Skeleton.jsx`; `CoverImg` (esqueleto por capa + fade; o pai tem `position:relative`; usa a classe `.sk-cover` definida no CSS do `App.jsx`) em MediaCard, ProfileView, RecentSection, ProfileTabCompletos, LibraryView; `RecoCarousel` mostra esqueleto de 8 capas **só quando `loading` e ainda sem itens** (1.º carregamento); com dados já na lista mostra-os mesmo durante um refresh.
- **Ícones:** `TypeIcon` (SVG de linha por tipo de media, herda `currentColor` e `1em`) e `ActionIcon({name:'heart'|'star'|'note'|'trash', size, filled, slash, stroke})` (`slash` = risco por cima quando a ação está indisponível, ex.: Hall of Fame cheio). **Não usar emojis** em UI nova.
- **Modal de detalhe no telemóvel:** barra A (classificação sempre visível para mudar na hora) + botões só-ícone `flex:1`, altura 42, `aria-label`/`aria-pressed`, animação `ta-pop` ao ativar; Favorito e Hall of Fame com o mesmo ícone do PC e risco quando cheio (HoF 10 / favoritos 7 por tipo).
- **Painéis:** `const { panelBg } = useTheme()` → `background: panelBg || <default>`.
- **Estilo visual aceite:** limpo e bonito, **não** exagerado; acento único (vermelho/carmim por defeito); cantos 12–18 px; vidro fosco leve. Evitar cores por nível/tipo a mais.

---

## 🗺️ Estado atual e roadmap

**Fase atual:** o Noé aponta pequenos detalhes de UI/UX um a um (PC e telemóvel). Feito em 2026-10: hover da Home sem corte, HoF mobile (2 filas, máx. 10), barras escuras, lupa de pesquisa, filas com scroll melhorado, gesto de deslizar sem cortina, arranque da PWA sem barras brancas, "Desfazer" ao remover, esqueletos por capa e nos carrosséis de recomendações.

**Ordem acordada a seguir (atualizada em 2026-10-28):**
1. **Testar no telemóvel** o que foi entregue (importadores, ecrã da pilha de favoritos, regra Hall of Fame/favoritos, flor no HoF).
2. **Desempenho e fluidez** (PC e telemóvel): medir primeiro (Lighthouse/Performance do Chrome, perfil de re-renders), depois otimizar — ver "Ideias de desempenho" abaixo.
3. **Checklist para partilhar** (abaixo).
4. **Hall of Fame com 8 ou 6 itens** — maquete no canvas ("HofTamanho"); decidir depois de testar. Hoje é 10 (5×2).
5. **Ligar itens antigos** (`pb-`/`mihon-`/`lb-`) às APIs e, depois, MyAnimeList.
6. **Conquistas** (por último; vão demorar).

**Ideias de desempenho (por medir):** extrair `ThemeProvider` do `App.jsx` (menos re-renders globais); `React.lazy` para vistas/modais pesados; `saveLibrary` em lote (importações grandes gravam uma a uma no Supabase); virtualização/`content-visibility` nas listas grandes; imagens (tamanho/`loading=lazy`/cache); medir o telemóvel real, não só o PC.

**Conquistas (desenho feito, código por fazer):** 16 conquistas × 3 níveis, todas **calculadas a partir da biblioteca já carregada**; guardar só o nível mais alto atingido numa linha especial da `library` (id `__achievements__`, excluída do `fetchLibrary`, tal como `__hall_of_fame__`) e toast ao desbloquear. Faixa de 117 px por baixo do Hall of Fame alinhada com o fundo do cartão de perfil; galeria completa em modal (PC) / bottom sheet (telemóvel) com filtros. Símbolos de linha tipo Lucide fixos, **número do nível num badge** (a separação entre níveis é no símbolo, não em cores), acento único, nomes **em inglês** bons (a confirmar com o Noé). Desenhos no canvas Claude Design ("ConquistasFaixa/Galeria/Mobile").

**"+1 ep" (opcional, no fim):** a app **não guarda progresso** por item (só `lastChapter` de texto vindo do Paperback). O AniList devolve `chapters` **só quando a obra terminou** (em publicação vem `null`); episódios de séries/animes também podem faltar. Se avançar: campo novo `progress`, mostrar só "Cap. 12 +" em itens "assistindo", **sem barra nem total**, e manter o modal leve.

**Próximos passos combinados (2026-10-28):** desempenho/otimização (ver «Desempenho e carregamento») → checklist para partilhar → Conquistas por último. Hall of Fame fica com 10 (8 e 6 estudados e guardados como alternativa).

**Ideias guardadas:** importar do MAL (XML/Jikan) e função "Ligar" itens antigos às APIs; aviso "nova versão disponível"; imagem "resumo do ano"; paleta Ctrl+K; code splitting (`React.lazy`); pequenos testes automáticos.

**Antes de partilhar com outras pessoas (checklist):**
- [x] Exportar os meus dados (JSON) — `lib/exportData.js`, botão em Definições → Geral.
- [x] Apagar conta + política de privacidade — função `delete_my_account` (`docs/supabase_delete_account.sql`, corre uma vez no Supabase) e `public/privacy.html`; botão na «Zona de perigo».
- [ ] Limites de upload no Storage (tamanho/tipo por utilizador). **Adiado pelo Noé.** `lib/imageCheck.js` já existe (`pickImage`); falta ligá-lo a `CoverEditModal`, `PersonalizeMobile` e `supa.uploadImage`, e pôr limites no bucket.
- [ ] Verificar termos **comerciais** do TMDB (atribuição, uso não-comercial) e do plano **Vercel Hobby** (uso não-comercial) antes de aceitar doações/planos.
- [~] Monitorização de erros: `lib/errorReporting.js` está ligado no `App.jsx`; só envia para o Sentry se existir `VITE_SENTRY_KEY` (Vercel → Environment Variables). RLS revista em 2026-10-26.
- **Capacidade estimada** (free tier): ~50–200 utilizadores ativos; o gargalo é a instância gratuita do Supabase (CPU/ligações e cópias pesadas na BD); depois o Worker (100k pedidos/dia) e as APIs externas.

---

## 🧰 Workflow de trabalho com a IA

- **Desde novembro de 2026:** a IA trabalha diretamente no repositório (`mcmeskajr-prog/trackall`) numa **branch por tema** (ex.: `explorar`, `visual-novels`, `landing-novo`) e abre uma **Pull Request**; o Noé testa e faz o merge. Cada PR diz o que mudou e o que **não** foi verificado. Antes entregavam-se ficheiros soltos com o caminho de destino — já não se usa.
- **Antes de abrir a PR:** `npm test`, `npx vite build` e, para mudanças de UI, ver no browser (PC e telemóvel). Para sintaxe/imports: `npx eslint --no-eslintrc -c .eslintrc.json --ext .jsx,.js <ficheiros>` (`no-undef` ativo).
- **O que a IA não consegue verificar daqui:** chamadas reais às APIs (a sandbox não chega à rede externa) e dispositivos reais. Fica dito na PR, para o Noé testar depois do deploy da Vercel.
- **Memória e idioma:** responder sempre em português de Portugal.
- **Desenhos:** propostas visuais no canvas Claude Design (artifact "TrackAll Perfil Redesign"); o Noé escolhe antes de se implementar.
- **Regras do Noé:** estilo «limpo mas bonito»; sem mudar comportamentos para todos — casos especiais viram **opção, desligada por defeito**; dizer sempre o que não foi verificado; quando ele pede uma opinião, responder antes de fazer; nunca lhe pedir que cole chaves/segredos.
- **Testar o telemóvel:** DevTools do browser em modo dispositivo (ver secção Telemóvel). Para a PWA instalada, reinstalar.
- **Falsos alarmes do hook «commits por enviar»:** confirmar com `git ls-remote origin <branch>` contra `git rev-parse --short <branch>`.

---

## 👥 Amigos e Feed (reescrito em 2026-10-16)

**Causa de "não funcionava há muito tempo":** `supa.getFriendLibrary` devolvia o **array de linhas cru** (`[{media_id,data}]`) em vez de `{ [id]: item }` — o feed e o perfil do amigo faziam `Object.values` e ficavam sempre vazios (é a regra 3 do contrato acima). Além disso `sendFriendRequest/accept/decline` escreviam numa tabela `friend_requests` que ninguém lia, e `getFriendships` não trazia os perfis (`requester`/`addressee`), por isso `getFriendInfo` dava `undefined`.

**Modelo de dados:** tabela única `friendships { id, requester_id, addressee_id, status: 'pending'|'accepted' }`. Recusar/cancelar = **apagar a linha**. `getFriendships(userId)` devolve as linhas já com `requester`/`addressee` (perfis leves `id, username, name, avatar, accent`, numa 2.ª consulta `profiles.in(...)`, sem depender de FKs). `searchUsers` usa `username`/`name` (não `avatar_url`). Todas as funções **lançam erro** (a UI mostra aviso/retry em vez de falhar em silêncio).
- `getFriendLibrary(id)` → `{ [media_id]: item }` sem linhas `__*`. `getFriendHall(id)` → `{hall, featured}` (linha `__hall_of_fame__`). `getFriendData(id)` junta perfil + biblioteca + Hall of Fame (fallback `profiles.hall_of_fame`).
- `getFriendsActivity(ids)`: **uma só consulta** para todos os amigos, só campos leves (`data->>title`, …), só `completo`/`assistindo`, ordenada por `data->>addedAt` desc, limite 150; ignora `customCover` em base64. Se o servidor rejeitar filtro/ordem por JSON, cai para uma consulta simples + filtro no cliente.

**UI:** `FriendsView` (separadores Feed · Amigos · Procurar · Pedidos com contagem; pesquisa com debounce; aceitar/recusar/cancelar; reatualiza ao voltar à app), `FeedTab` (filtros por estado e tipo, secções por dia — Hoje/Ontem/Esta semana…, vários títulos seguidos do mesmo amigo no mesmo dia = um cartão com capas, "também completaste" quando está na tua biblioteca, esqueletos, estados vazio/erro, cache em memória 90 s), `FriendProfile` (**desde 2026-10-26 tem o mesmo esqueleto do perfil próprio**, ver abaixo; cartão com banner/avatar/bio + **afinidade** = 100 − diferença média das notas nos títulos avaliados por ambos (≥3), Estatísticas, Hall of Fame (2 filas no telemóvel), "Completos por ambos", Favoritos por tipo, Completados/Em curso, separadores Completos/Diário; usa a **cor de destaque do amigo** via `ThemeContext.Provider`), `FriendAvatar` (inicial se não houver imagem).
- **Perfil de amigo = perfil próprio (2026-10-26):** no PC, separador Perfil = `ProfileCard` (330px) + pílula de afinidade na coluna esquerda; à direita `ProfileStats`, Hall of Fame (5 colunas, `--hof-h`, `TiltCard`) e `ProfileActivity`; por baixo, largura total: `RecentSection`, Favoritos (uma fila por tipo, `MAX_FAVORITES_PER_TYPE`), "Completos por ambos" e `ProfileEstatisticas`. Telemóvel: cabeçalho com o mesmo `ProfileCard`; o resto mantém o formato anterior. Separadores do amigo: Perfil · Completos · Diário.
- **Tema imersivo do amigo:** `FriendProfile` chama `setFriendTheme({ bgColor, bgImage (só PC), overlay, blur, panelBg, panelOpacity, accent })` (vem no `ThemeContext`) e limpa no `return`. No `App.jsx` o estado é `friendThemeRaw`; **`friendTheme = view === "friends" ? friendThemeRaw : null`** — as vistas ficam montadas em segundo plano (`display:none`), por isso sem esta condição o tema do amigo ficava preso ao ir para o teu Perfil. As variáveis `active*` (fundo, wallpaper, overlay, painéis, `activeDarkMode`) usam o tema do amigo; o telemóvel só leva as **cores** (sem wallpaper, por peso).
- **Barra lateral / barra inferior não seguem o tema do amigo:** `ownDarkRef` guarda o `activeDarkMode` próprio (atualiza só quando `!friendTheme`) e `ownDark` decide o CSS da `.desktop-sidebar` e da `.bottom-nav`. A regra `!activeDarkMode` que forçava a barra branca já não é aplicada pelo fundo do amigo.
- Ao abrir um título de um amigo no `DetailModal`, **retiram-se os campos pessoais dele** (`stripPersonal`: estado, nota, data…) para não aparecerem como teus.
- Pendente: ponto/contagem de pedidos na navegação principal; reações/comentários no feed (precisam de tabela nova); privacidade por item (público/amigos).

---

## 🔐 Segurança e RLS (auditoria de 2026-10-26)

Todas as tabelas de `public` têm RLS ligado. O que foi corrigido e as regras a manter:
- **Chaves pessoais fora de `profiles`:** `tmdb_key`, `worker_url` e `drive_client_id` vivem em **`profile_private`** (RLS: só o próprio, `auth.uid() = id`). `supa.getProfile` junta as duas tabelas; `supa.upsertProfile` separa os campos privados (lista `PRIVATE`). As colunas antigas foram apagadas de `profiles`. **Regra:** `profiles` é legível por outros (política "Profiles are publicly readable"), por isso **nunca** pôr lá segredos; o perfil de amigo usa `FRIEND_PROFILE_COLS` (lista explícita), nunca `select *`.
- **Amizades:** `friendships_insert_own` só deixa inserir com `status='pending'` e `requester_id = auth.uid()`; `friendships_update_own` só deixa o destinatário passar de `pending` para `accepted`; o trigger `friendships_freeze` impede alterar `requester_id`/`addressee_id`. Antes, dava para inserir já como `accepted` e ler a biblioteca de qualquer pessoa (a política `Friends can read library` confia em `status='accepted'`).
- **Convites aplicados no servidor:** o `signUp` envia `options.data.invite_code`; o trigger `enforce_invite` (AFTER INSERT em `auth.users`, `security definer`) consome o código em `invite_codes` ou aborta o registo (o Supabase mostra "Database error saving new user", traduzido no `supa.signUp`). A tabela `invite_codes` já **não tem políticas** (ninguém a lê pelo browser). Códigos novos criam-se à mão no painel.
- **Pendente:** login com Google criaria contas sem código (o trigger bloquearia; ajustar quando for feito); `profiles` ainda legível sem login (passar a `authenticated` depois de confirmar que o registo não precisa de a ler); `tierlists` legíveis por qualquer utilizador autenticado (intencional: partilháveis); privacidade por item (público/amigos).
- **Antes de mexer em RLS:** ver as políticas com `select * from pg_policies where schemaname='public'` e confirmar que `relrowsecurity` está `true` na tabela.

---

## 🧪 Testes (desde 2026-10-26)

- **Vitest 0.34.6** (devDependency; é a versão compatível com o Vite 4 — o Vitest mais recente exige Vite ≥ 6; **não** usar `--force`). Correr: `npm test` (= `vitest run`). Os `.test.js` não entram no bundle.
- Ficheiros em `src/lib/`: `libraryDiff.test.js` (o que escrever/apagar no Supabase), `mediaIds.test.js` (`findLibraryEntry`, normalização), `contrast.test.js` (cores/contraste), `importParsers.test.js` (Letterboxd), `anilistImport.test.js`, `notesImport.test.js`, `goodreadsImport.test.js`, `malImport.test.js`, `revisions.test.js`, `legibility.test.js`; em `src/api/`: `books.test.js`, `comicvine.test.js`, `explore.test.js`, `vndb.test.js`. **137 testes em 14 ficheiros** (2026-11-24).
- `src/lib/libraryDiff.js`: `diffLibrary(prev, next) → { upserts, deletes }`, usado pelo `saveLibrary` do `App.jsx`. Nunca apaga ids que começam por `__`. **Regra:** lógica nova que se queira testar extrai-se para uma função pura em `src/lib/` (sem React, sem Supabase).
- Correr `npm test` antes de cada push que mexa em `lib/`, sincronização ou importação. Ao corrigir um bug de lógica, escrever primeiro o teste que o reproduz.
- `npm audit` mostra avisos nas dependências de desenvolvimento (Vitest/esbuild antigos); não correr `npm audit fix --force`. Resolvem-se ao subir o Vite.

---

## 📥 Importações (desde 2026-10-27)

Origens: **AniList** (utilizador público, GraphQL), **Colar uma lista** (notas, sem IA), **Goodreads** (CSV), Letterboxd (CSV), Mihon e Paperback (backups). Menu: Perfil → Definições → Importar.

**Regra de ouro:** um item importado deve ficar **ligado às APIs** (ids `al-anime-N`, `tmdb-…`, `gb-…`, …), para ter banner, descrição e personagens. Os ids `pb-`, `mihon-`, `lb-` (importações antigas) ficam isolados — nada disso se repete nas importações novas. Plano futuro: função "Ligar" para os itens antigos e fazer o Letterboxd/Mihon/Paperback resolverem para ids de API.

- **Sem data não há Diário:** o Diário mostra `completo` + `addedAt`. Itens importados sem data de conclusão ficam **sem `addedAt`** (nunca a data de hoje). Datas parciais contam como sem data.
- **Marca do lote:** cada item novo leva `importedFrom` (`anilist:<utilizador>`, `notas`, `goodreads`) e `importedAt`. Permite limpar/auditar um lote mais tarde. Os importadores antigos não têm marca.
- **Desfazer:** `importAniList` / `importNotes` / `importGoodreads` (em `App.jsx`) guardam `before = libraryRef.current` e a notificação chama `saveLibrary(before)`. Ignoram o que já existe (`findLibraryEntry`). Nada é gravado antes de o utilizador confirmar na pré-visualização.
- **Funções puras em `src/lib/`** (testadas), com a pesquisa **injetada** (`search`) para não depender de rede nos testes:
  - `anilistImport.js` — `toAppRating` (nota 0–10 → meias estrelas), `fuzzyDateToMs`, `mapAniListEntry/Lists`, pedido GraphQL.
  - `notesImport.js` — `parseNotes` (`Título - 9 - completo`, cabeçalhos de secção, checkboxes), `similarity`, `pickMatch` (`ok` se ≥0.9 e folga ≥0.1; `none` se <0.5; senão `ask`), `rankOptions` (melhor de **cada tipo** primeiro, para o anime não ficar escondido atrás de livros), `resolveNotes`, `toLibraryItem`.
  - `goodreadsImport.js` — `parseCSV` (aspas/quebras de linha), `cleanIsbn` (`="978…"`), `cleanTitle` (tira "(Série, #1)"), prateleira → estado (`read`→completo, `currently-reading`→assistindo, `to-read`→planejado), nota ×2, `Date Read` → `addedAt` **só em completo**. `resolveGoodreads`: ISBN no Google Books (validado com a semelhança do título; se devolver outro livro cai para título+autor), depois `pickMatch`.
- **Modais:** `AniListImportModal`, `NotesImportModal`, `GoodreadsImportModal` (passos entrada → a procurar com barra de progresso → revisão). Na revisão das notas: estado editável por linha e "Estado de todos", "Procurar outro título" por linha, "Ver mais" para as opções. No Goodreads: ligados entram por defeito; **incertos/não encontrados ficam de fora** (opção "Incluir" nos incertos).
- **Limites conhecidos:** a pesquisa do AniList tem rate-limit (concorrência 2 + "Tentar outra vez os que faltam"); importações grandes sincronizam com o Supabase **uma a uma** (podem levar minutos); pré-visualização mostra 80 linhas (as restantes seguem as mesmas regras).
- **Armadilha:** `smartSearch` guarda resultados em cache por `tipo::pesquisa`; o `Auto` das notas pesquisa em 6 tipos por linha — preferir escolher o tipo em listas grandes.

---

## ⚡ Desempenho e carregamento (desde 2026-10-28)

- **Code splitting (`React.lazy`):** `src/lib/lazyNamed.js` → `lazyNamed(() => import("./X"), "X")` (os nossos componentes são exports nomeados) e `prefetchIdle(...)`. Carregados só quando são precisos: no `App.jsx` — `DetailModal`, `TierListEditor/Viewer`, `CollectionViewer/Modal`, `FriendsView`, `RatingOverlay`, `LandingPage`, `AuthScreen`; no `ProfileView.jsx` — `CropModal`, `FeaturedPickerModal` e os 6 modais de importação.
- **Regra:** cada uso tem de estar dentro de `<Suspense fallback={null}>` **local** (junto ao componente). Nunca pôr um `Suspense` à volta da app inteira: ao carregar um pedaço novo o React esconderia a app toda. Landing/Auth usam um fundo escuro simples como fallback (sem flash branco).
- Depois do login, `prefetchIdle` descarrega o `DetailModal` em segundo plano (browser parado) para o primeiro clique num item ser instantâneo.
- **Para um componente novo pesado e condicional (modal, editor, ecrã raro):** usar `lazyNamed` + `Suspense`. Não usar em coisas que aparecem logo no arranque (a Home, o menu, o cartão de perfil).
- **Contextos estáveis:** `components/ContextBridges.jsx` (`ThemeBridge`, `LangBridge`) dão `useMemo` aos valores dos contextos. Têm de ser componentes à parte porque o `App` tem um `return` antecipado (`authLoading`) e não pode ter hooks depois dele.
- **Pesquisa no topo:** `components/TopSearchInput.jsx` guarda o texto localmente e só atualiza o `searchQuery` do `App` com debounce de 220 ms (escrever já não re-renderiza a app toda).
- **Vistas que só montam na 1.ª visita:** no `App.jsx`, `seen = useRef({home:true})` + `seen.current[view] = true`. Pesquisa, Biblioteca, Amigos, Perfil e Coleção só montam quando abertas pela primeira vez e depois ficam montadas (escondidas com `display:none`). Uma vista nova pesada deve seguir o mesmo padrão. Efeito medido no Lighthouse: pequeno (o TBT não mexeu).
- **`vite.config.js`:** `manualChunks` separa `react` e `supabase`. `ProfileView` também é lazy.
- **Service worker (`public/sw.js`, v2):** o `clone()` da resposta tem de ser **síncrono** (`putSafe`); fazê-lo dentro de um `.then` dava «Response body is already used» (34 erros na consola). Fontes Google passaram a ficar em cache. Mudar a versão do `CACHE` limpa o cache antigo.
- **Fontes:** carregadas UMA vez no `index.html`, sem bloquear o 1.º desenho (`media="print" onload="this.media='all'"`). Não voltar a pôr `@import` do Google Fonts em componentes (eram 3 e duplicavam pedidos).
- **Medições (Lighthouse mobile, Edge, 2026-10-31):** build principal 758 → 573 kB (gzip 212 → 166). Score 71, FCP 0,9 s, LCP 2,6 s, CLS ~0, Speed Index 2,4 s, **TBT ~1 500 ms** (o ponto fraco). Trabalho na thread principal ~5 s: Style & Layout 1,56 s, Other 1,64 s, execução de scripts 1,29 s, parse só 6 ms → o custo é CSS/layout, não JS.
- **Próximo passo de desempenho (em pausa):** gravar Performance no Edge (CPU 4×, reload) e ver «Recalculate Style» / «Elements affected» para achar o culpado (suspeitos: `backdrop-filter`/`blur`, `transition: all`, animações, nº de cartões na Home). LCP: capa do «Melhor para hoje» sem `fetchpriority="high"`.
- **Ideias por fazer:** extrair `ThemeProvider` do `App.jsx`; `memo` nos cartões e `content-visibility: auto`; importações grandes em lotes no Supabase; imagens com tamanhos certos (`srcset`).

---

## 🆕 Ronda de 1 de novembro de 2026 (perfil, Home, registo rápido)

- **Perfil no telemóvel:** `components/ProfileMenu.jsx` (⚙ discreto com menu: Editar perfil / Personalizar / Terminar sessão) substitui a linha de botões no `ProfileCard`. Ordem: Hall of Fame → **Recentes / Em curso** (sem esconder/mostrar; `RecentSection` tem a prop `inlineTitle`) → Atividade → Favoritos. No perfil do amigo: Completados/Em curso logo a seguir ao Hall of Fame.
- **Pilhas de favoritos (telemóvel):** `Stack` mostra sempre as 7 capas (`STEP = 0.30`, cada uma parcialmente tapada pela seguinte).
- **Hall of Fame:** sem bordas nas capas (só o item em destaque leva contorno de 2 px). Não voltar a pôr anel por fora (ficava escondido em capas claras).
- **DetailModal:** bloqueia o scroll da página por trás (`body.overflow` no `useEffect`), `overscrollBehavior: contain`, e as abas Info/Cast/Media já não fazem scroll lateral.
- **Feed dos amigos na Home** (`components/HomeFriendsFeed.jsx`, depois da secção «Completados» da `HomeView`): faixa de capas com nota, quem e quando, etiqueta ♥/🌸 (via `lib/friendHighlights.js`: favoritos em `profiles.favorites`, Hall of Fame na linha `__hall_of_fame__`; se as regras do Supabase não deixarem ler, só perde as etiquetas). Carrega ~0,9 s depois do arranque e guarda cópia em memória 2 min. Só a **capa** tem hover (a classe `recent-card` fica no contentor da capa, não no cartão todo); o título só aparece no hover. Avatar/nome abrem o perfil do amigo: `App.openFriendRequest` → `FriendsView` (props `openFriendRequest`, `onOpenFriendHandled`).
- **Revisões («Completar outra vez»):** `lib/revisions.js` (`addRevision`, `revisionsOf`, `expandDiary`, testes em `revisions.test.js`). Guardadas em `item.revisions = [{ at, rating? }]`; a entrada original (`addedAt`) não muda; a nota atual passa a ser a da última revisão. **Os números do perfil contam títulos**; só o Diário (`ProfileTabDiario`, linhas com etiqueta «2.ª vez») e a sequência contam as vezes.
- **Datas:** `App.updateDate(id, at)` (`at = null` → «Sem data», nunca põe hoje sozinho) e `App.addRewatch`. UI: `components/CompletedPanel.jsx` (na barra do `DetailModal` quando o item está completo).
- **Log rápido (botão +):** `RatingOverlay.jsx` é agora o ecrã «Guardar»: estrelas, **Quando** (Hoje/Ontem/data/Sem data) e **Destacar** (♥/🌸). Se o título já estava completo mostra «Completar outra vez» (não toca na data original; acrescenta revisão). `onDone(rating, extra)`; `extra = null` quando se salta/cancela.
- **Desempenho (31 out):** ver secção «Desempenho e carregamento» (SW v2, fontes num pedido, `ContextBridges`, vistas montadas na 1.ª visita, baseline Lighthouse 71). Profile de «Recalculate Style» fica para depois.
- **Ideias descartadas por agora:** mais modos de ver favoritos no telemóvel (D–L no canvas «FavsMais»); HoF 8/6 só se ele pedir.

---

## 🆕 Ronda de 2 a 6 de novembro de 2026 (log rápido, personalização, conta, arrumação)

**Log rápido e detalhes**
- *(substituído em 3 dez 2026 por `LogScreen.jsx`, ver a ronda de 25 nov a 3 dez)* `RatingOverlay.jsx` = `RatingOverlayInner` + `RatingBoundary` (error boundary: se algo falhar chama `onDone(0, null)` em vez de deixar ecrã branco). Está importado estaticamente (sem `lazy`/`Suspense`) para abrir logo; no `App.jsx` o menu abre primeiro e o `updateStatus`/`addToLibrary` corre 60 ms depois.
- **Desfazer:** `updateStatus` e o log rápido mostram toast com «Desfazer» (`logPrevRef` guarda a entrada anterior; apaga `canonicalId` e repõe `prev.key`).
- `api/details.js`: `fetchMediaDetails` tem cache em memória (Map por id, máx. 80, nunca guarda `null`) e `prefetchMediaDetails(item)`; `MediaCard` pré-carrega ao passar o rato (180 ms) / `onTouchStart`.
- **Jogos (IGDB):** `bannerImage` = `t_1080p` da 1.ª arte (`artworks[0]`) ou, na falta, de um screenshot; o `DetailModal` usa `detailExtra.bannerImage || item.backdrop`. O Worker tem de deixar passar o endpoint de `screenshots`.
- `components/PwaHints.jsx` (aviso «sem ligação» + convite a instalar, uma vez) e `lib/errorReporting.js` (guarda os últimos erros em `window.__trackallErrors`; Sentry opcional).
- **Service worker v2.1 (`public/sw.js`):** pedidos de imagem com `req.mode === 'cors'` **passam direto** (não entram na cache). Uma resposta opaca em cache partia leituras de canvas (ex.: extrair cor da capa). Experiências de cor da capa/brilho/desfoque foram removidas a pedido do Noé.

**Personalização (PC)**
- `lib/uiPrefs.js`: `useUiPref(key)` (localStorage + evento `trackall-ui-pref`; **por dispositivo, não vai para a conta**). Chaves: `trackall_sidebar_mode` (auto | glass | solid | clear), `trackall_sidebar_glass` (0–100), `trackall_top_accent` (profile | all | none).
- **Barra lateral:** em «auto» fica vidro quando há imagem de fundo e sólida sem imagem. `sbMode`/`sbDark` (no `App.jsx`) decidem fundo, desfocagem, borda e **a cor do texto da própria barra** (`sbDark`), que já não depende do `darkMode` global. A regra CSS «barra branca quando `!ownDark`» só se aplica em `solid` sem cor própria.
- **Cor de destaque no topo:** brilho (`appBgPaint`) só no Perfil e no telemóvel; nas restantes abas, uma linha fina de 2 px (`.top-accent-line`, à direita da barra). `none` desliga tudo.
- **Hall of Fame com poucos itens (PC):** ≤ 5 itens ficam centrados com tamanho fixo (não encolhem); `FriendProfile` segue a mesma regra.
- **`AppearanceSettings`:** ordem Estilo → Fundo (com aviso de legibilidade e botão «Corrigir») → Painéis (opacidade visível) → Barra lateral (só PC) → Cor de destaque → Avançado (recolhido) → Os meus estilos; a pré-visualização mostra uma mini barra lateral.

**Conta e Supabase (ver CONTEXT_FOR_AI)**
- Registo: com confirmação de e-mail ligada, `signUp` devolve `user` **sem** `session`; o `AuthScreen` só entra se houver sessão (senão mostra «confirma o teu e-mail»). Em Supabase → Authentication → URL Configuration, o **Site URL** tem de ser o do Vercel (não `localhost:3000`).
- `supa.upsertProfile` usa `update(...).select('id')` e lança erro se não atualizar nada (antes falhava em silêncio).
- Triggers em `auth.users`: `on_auth_user_created` (`handle_new_user`) e `enforce_invite` (valida `invite_codes`).

**Arrumação do código (2026-11-06)**
- `HomeView` → `views/home/*` (um ficheiro por secção; `RowSection` deixou de ser recriado a cada render). `ProfileView` perdeu ~260 linhas: o separador Definições vive em `ProfileSettings.jsx`, que recebe `{...props}` do `ProfileView` + o estado que fica lá (`settingsSection`, `setShow*` dos modais de importação, `personalizeProps`, `panelDM`, `computedPanelBg`). `exporting`, `confirmDelete` e `deleting` passaram para o `ProfileSettings` (reiniciam ao sair do separador).
- `FeedTab` usa o `timeAgo` de `lib/friendHighlights.js` (havia uma cópia). Removidos `getLastBackup`/`markBackup` (lembrete de cópia de segurança foi retirado).
- **Como se prova que uma extração não muda nada:** fazer `renderToStaticMarkup` do componente antes e depois (React 18 + `react-dom/server`, com os contextos e stubs dos módulos) e comparar o HTML — foi assim que se validaram a Home e o Perfil. Complementa o ESLint (`no-undef`).
- **Decisão do Noé (2026-11-05):** a Home e o Perfil no PC **ficam como estão**; as propostas de reorganização (coluna lateral na Home, cartão fixo/4 separadores no Perfil) foram rejeitadas. Não voltar a propor sem ele pedir.

---

## 🆕 Ronda de 9 a 24 de novembro de 2026

**Home «sharp» (13–15 nov, PR #1)**
- Topo v3: números ao lado da saudação, filtro em separadores, destaque sem caixa (banner em fade pelos 4 lados com a cor da obra, inclinação ao rato **só na capa**, sem zoom para manter a nitidez). Fallback de banner via Kitsu; sinopses sem HTML.
- `views/home/useHomePicks.js`: escolha do destaque; itens **sem nota** usam a média dos planeados menos 0,5. Notas sempre na mesma escala; feed de amigos com no máx. 2 por amigo e sem informação repetida (só avatar/ícone junto ao nome; nota do amigo no hover).
- Perfil e Biblioteca mais sóbrios; capas com cantos quadrados (3 px). O editor de banner mostra só o dispositivo atual. `npm run dev` **não** regista service worker.

**Livros e Comics (15–17 nov, PR #2) — Worker v7.0 a v7.2**
- Livros: Google Books + **Open Library** (sem chave) + **Hardcover** (segredo `HARDCOVER_TOKEN`, limitador de 45 pedidos/min) completam sinopse, géneros, nota 0–10 e série (`enrichBook`, `mergeBookExtras` em `api/books.js`). A pesquisa por autor é automática (`parseAuthorQuery`); o autor é clicável no detalhe.
- Comics (`api/comicvine.js`, `cleanVolumes`): a pesquisa devolve só **séries** (sem arcos); junta volumes só com o **mesmo nome e ano**, os maiores primeiro; o detalhe usa as rotas `/comicvine-volume` e `/comicvine-arc` (personagens, criadores e sinopse vêm da 1.ª edição).
- Worker: CORS com lista (`ALLOWED_ORIGIN` separado por vírgulas) e localhost sempre aceite.
- **Feed dos amigos** ignora itens sem `addedAt` na consulta (ocupavam o topo e deixavam o feed vazio).
- **Isolamento entre contas:** deixa de ler Hall of Fame/destaque antigos sem utilizador; ao terminar sessão limpa os dados pessoais locais. A versão do build (`__APP_BUILD__`) aparece nas Definições.

**Leitura sobre wallpaper (17 nov, PR #3):** ao carregar uma imagem clara ou contrastada (`needsLegibility` em `lib/contrast.js`), os painéis passam a fundo escuro opaco para o texto ler-se (com «Desfazer»). Guardado em **`profiles.legible_panels`** (por conta); ligável em Aparência e no ecrã de personalização do telemóvel. **Requer a coluna `legible_panels` (boolean) em `profiles`.**

**Traduções e conta (18 nov, PR #4):** ~100 textos em português que apareciam na versão inglesa foram corrigidos (`translations.js`: cada string tem de estar no bloco certo, `pt` ou `en`). Apagar conta: remove primeiro as imagens pela API do Storage e só depois chama a função do servidor; se falhar, **não** termina sessão e mostra o erro (esta ação mantém de propósito o `supabase.auth.signOut()` global). `public/privacy.html` foi reescrita (responsável, base legal, serviços como Hardcover, Open Library e OMDb; seletor EN/PT).

**Ajustes de telemóvel (21 nov, PR #5):** pílulas com etiquetas curtas; banner do destaque a 140 px com pega sobreposta; barra única no detalhe (estado, nota, favorito, mais) com a data de «completo» sempre visível; leque de favoritos simétrico para qualquer número e mais espaçado; frase do destaque sob o título; avatar + nota do amigo no feed.

**Explorar (21–22 nov, PR #6 e #7) — `views/ExploreView.jsx` + `api/explore.js`**
- Separador novo (✦ «Explorar», com atalho no topo do telemóvel): grelha por tipo com **ordenação** (Em alta, Populares, Mais bem avaliados, Novos), **ano**, **estado** (só nos tipos que o têm: `EXPLORE_HAS_STATUS`) e «Carregar mais» (24 por página). Cada página fica em cache de memória 5 min.
- Fontes por tipo: AniList (anime, manga, manhwa, light novels — filtros em `TYPE_RULES`), **TMDB** (séries e filmes: `buildTmdbRequest`/`mapTmdbMedia`), **IGDB** (jogos: `buildIgdbBody`/`mapIgdbGame`, via Worker `/igdb`) e **VNDB** (visual novels). `fetchExplore(opts, workerUrl)` despacha pelo tipo.
- Interação: hover com elevação e zoom da capa (`@media (hover:hover)`), entrada escalonada (`.xp-in`), esqueleto (`.xp-skel`) e pílula de tipos com deslize (`.xp-ind`); tudo respeita `prefers-reduced-motion`. **Decisão do Noé:** sem menu de adicionar nem pré-visualização rápida no Explorar (o clique abre o detalhe normal).
- A pesquisa na biblioteca conhece géneros/etiquetas (as «keyword chips» do detalhe são clicáveis e guardam as tags).
- **Vidro nos controlos (opção A):** classe global `.glass-ctl` (CSS do `App.jsx`) nos filtros do Explorar, no filtro e na alternância de vista da Biblioteca e nos campos de pesquisa.

**Visual Novels (22 nov, PR #8) — `api/vndb.js`**
- Tipo novo `visualnovels` (cor `#f43f5e`, ícone em `TypeIcon`). Ids da biblioteca: **`vndb-v<id>`**. Pesquisa, detalhe (duração, idiomas, plataformas) e separador no Explorar.
- API Kana do VNDB (`https://api.vndb.org/kana/vn`): leituras públicas **sem chave**; limites de 200 pedidos/5 min e ~1 s de execução por minuto; gratuito para uso **não comercial**. `vndbPost` chama **direto** e, se falhar, usa o Worker `/vndb` (cache de 5 min; erros `vndb-rate-limit` e `vndb-unavailable`). **Por verificar em produção:** se o VNDB aceita CORS a partir do domínio; se não aceitar, é preciso publicar o Worker com a rota `/vndb` (já está em `worker/worker.js`).
- Capas explícitas (`image.sexual >= 1.5`) **escondem-se** (`isExplicitCover`) e o Explorar exclui-as.
- Por verificar: visual novels em favoritos, estatísticas e Hall of Fame; termos do VNDB e do Hardcover antes de abrir ao público.

**Biblioteca e scroll (22 nov, PR #9):** no PC, os separadores de tipo ficam **compactos** (só o ativo mostra o nome; `.tabs-compact` a partir de 900 px, tooltip `title`, `.tab-btn.empty` a 50 %), para caberem todos sem scroll. Na vista compacta com o filtro «Completos» ligado o visto verde nas capas **não aparece** (é redundante). Ver também «Padrões de UI» (roda do rato).

**Landing nova (22 nov, PR #10) — `LandingPage.jsx` + `LandingSections.jsx`**
- Hero com capas de **vários tipos de mídia** em movimento (3 colunas rodadas 6°, animação `landDrift`; capas em proporção de póster 2:3, sem etiqueta de tipo). As capas vêm de `fetchExplore` (em alta) por tipo, no arranque; se falhar ficam gradientes (`COVER_SLOTS`/`COVER_HUE`). O `App.jsx` passa `workerUrl`.
- «What makes us different» (inglês e português): Import, Personalisation, Tier lists, Lists + grelha «Everything else». Botões «Começar»/«Get started» e «Ver demonstração» (sem pills). **Não usar «grátis para sempre».**
- Os textos dos blocos usam `T(en, pt)` em `LandingSections`; `landingStart` substitui `landingFree`.
- **Por verificar em produção:** capas reais na landing e algumas frases de marketing («Browse and like other people's lists», «Search 7 databases», «Quick log», «Sync your look between desktop and phone»).

**Sessão só neste dispositivo (22 nov):** `supa.signOut()` usa `scope: "local"`. **Por testar:** sair no PC com o telemóvel ligado.

**Recorte de imagens (22 nov) — `CropModal.jsx`:** o recorte do banner sai a 1600×800 em JPEG 97 %. Quando a imagem é ampliada, `renderCrop` reamostra **uma só vez a partir do original**, em passos de 2×, e aplica nitidez leve (`sharpen`, só com ampliação acima de 1,2×). Mostra aviso «imagem pequena» quando `scale > 1.25`. Não cria detalhe que a imagem não tem: o ideal é uma origem com **≥ 1600 px** de largura, na proporção 2:1.

**Decisões e backlog**
- Decisões: Hall of Fame = 10; favoritos = 7 por tipo; Home e Perfil no PC ficam como estão (ver 2026-11-05).
- Desenhado no canvas, por implementar: **ecrã de boas-vindas** único depois de criar conta («Do you already have lists elsewhere?» com botões de importação, «Start empty» e «Skip»; só contas novas) + até 3 dicas (Explorar, Biblioteca, Perfil; botão «Got it», guardadas na conta), **sem** opção nas Definições; e, na landing, um seletor «Try a look» com 4–6 looks feitos pelo Noé (à espera das capturas do perfil e da Home).
- Por fazer: testar a eliminação de conta com uma conta de teste; decidir o bucket `covers`; e-mail de contacto na política de privacidade e região do Supabase; perfil de amigo com separadores Listas/Tier Lists; teste real do importador do MAL; Hall of Fame com 8/6 (decisão); Conquistas (por último); termos do Hardcover/VNDB antes de ir a público; monitorização de erros (Sentry).

---

## 🆕 Ronda de 25 de novembro a 3 de dezembro de 2026 (Registar, estante, limpeza)

**Registar (PR #19, mobile + PC)** — `components/LogScreen.jsx` substitui `RatingOverlay.jsx` (apagado). Ecrã inteiro no telemóvel, diálogo de 520px no PC. Props `{item, existing, onSave, onClose, isFavorite, isHallOfFame, canHallOfFame}`; cabeçalho ✕ · «Registar» · ✓ Guardar (nada é gravado antes). Linhas: item, estado (segmentado), data (Hoje/Ontem/data/Sem data, só se completo), nota, nota pessoal (preenche o espaço livre no telemóvel), «Destacar» (Favorito/Hall of Fame) e o interruptor **«Já vi antes»** (só aparece se o item já estiver completo; começa ligado; grava como revisão no Diário). `onSave({status, rating, at, note, again, favorite, hof})` (`at` `undefined` = não mexer, `null` = sem data). O `saveLog(pending, ex)` do `App.jsx` calcula o item final, faz **um único** `saveLibrary`, mostra o toast com Desfazer e trata favorito/HoF. Tem `LogBoundary` (error boundary). A folha do log rápido (botão +) mostra «Concluir» (completa já) ou «Registado»; tocar na linha abre o Registar sem pré-gravar.

**Biblioteca como estante** — `views/LibraryView.jsx` (mobile **e** PC, a mesma estrutura): título, botão **Filtros**, seletor de vistas e separadores de tipo sublinhados com contagem (sem linha de resumo, sem barra lateral).
- `LibFilterSheet.jsx`: pesquisa, Estado, Ordenar, Género (6 + «Mais») e Nota mínima, com «Mostrar N» colado ao fundo (nunca flutuante). Telemóvel: folha que termina **acima** da barra de navegação (z-index 45/46, abaixo da `.bottom-nav`); PC: diálogo centrado de 520px. Renderiza em `createPortal`.
- `LibShelves.jsx` («Prateleiras»): agrupa por estado, fila horizontal de capas com «tábua»; «Ver tudo ›»; toque longo (450 ms) abre a folha de mudar estado.
- Vistas: telemóvel grelha / compacta / prateleiras (a antiga «lista» passa a prateleiras); PC grelha / compacta / lista / prateleiras (a vista «Grande» foi removida por ser igual à grelha — valores antigos guardados mapeiam para grelha). Novos estados opcionais `filterMinRating` e `filterGenre` (por defeito desligados; limpos em `openLibraryFiltered`). Tile tracejado «+ Adicionar» por baixo da grelha (só telemóvel).
- `LibGroupedList.jsx` (lista do PC): fundo segue `panelBg`/opacidade do painel (como `TierListCard`), mostra a **nota pessoal** numa linha e a **data de conclusão** (`completedAt`, senão `addedAt`) no fim.
- `MediaCard` aceita `hideInfo`; no PC, com um tipo escolhido nos separadores, a grelha não mostra a faixa de baixo.
- Perfil (telemóvel e amigos): capas do Hall of Fame/Favoritos com cantos de 3px (PR #20).

**Limpeza de código (branch `otimizacao-codigo`)**: removidos ~60 imports sem uso (sobretudo no `App.jsx`), o objeto `DB` (storage de artefacto), `DRIVE_SCOPES`, `mkNavBg`, `DEMO_FEED`, estados mortos (`homeCollapsedCurso`, `quickSearchOpen`, `showStats`, `shareCopied`, `appearSections`…), memos sem uso no `ProfileView` e blocos mortos no `FriendProfile` (`row`, `hofBlock`). `MediaCard` deixou de ter um `useState` de «imagem carregada» (causava um re-render por capa). O `MutationObserver` das filas com scroll agora agrupa por frame (`requestAnimationFrame`). **Como auditar:** `eslint` com `no-unused-vars`/`no-undef` (config só no scratchpad, não faz parte do repo) e `knip` para exports sem uso. **Partir o `App.jsx` (3021 → ~2400 linhas):** `GlobalStyles.jsx` (todo o CSS global; recebe só 17 valores de tema), `DesktopSidebar.jsx`, `TopNav.jsx`, `BottomNav.jsx`, `LogSheet.jsx` (agora fecha com Esc) e `config/demoData.js`. Cada componente recebe por props exatamente o que usava (estado e setters continuam no `App`), sem mudar comportamento. Foram extraídos com um script que deteta as variáveis livres (eslint `no-undef`) — repetir o método para o próximo bloco. **O que falta** para reduzir mais: tirar a lógica (efeitos/handlers) para hooks (`useLibrary`, `useQuickLog`, `useTheme…`), que mexe em estado partilhado e pede mais cuidado. Ficaram por tratar: exports sem uso em `lib/` e `api/` (28, inofensivos), props desestruturadas sem uso no `ProfileView`/`FriendsView`, e `__APP_BUILD__` (constante injetada pelo Vite, o lint é que não a conhece).

## 🧩 Hall of Fame, favoritos e ecrã da pilha (2026-10-28)

- **Limite do Hall of Fame:** 10 (5 × 2), escrito diretamente no código (`toggleHallOfFame`, `HofGridMobile`, `ProfileView`, `FriendProfile`, `DetailModal`). Sem ficheiro de limites para o Hall of Fame; só `MAX_FAVORITES_PER_TYPE` está em `config/limits.js`. 8 e 6 foram estudados no canvas e **não adotados**.
- **Hall of Fame e favoritos nunca se repetem:** `toggleFavorite` recusa um item que está no Hall of Fame; `toggleHallOfFame` ao adicionar um favorito **move-o** (sai dos favoritos). No `DetailModal` o botão de favorito fica desativado ("Já está no Hall of Fame"). Itens que já estavam nos dois antes desta regra não são mexidos.
- **Nota do Hall of Fame:** pílula com a flor `Sakura` (`components/Sakura.jsx`, partilhada PC/telemóvel); no telemóvel é pequena (9 px) e fica no canto superior direito.
- **Ecrã da pilha de favoritos (telemóvel, `TypeSheet` em `ProfileFavsMobile.jsx`):** o 1.º é um cartão grande ("DESTAQUE", capa 132×198) e os restantes uma grelha de 2 colunas (capas ~170 px) com posição e nota sobre a capa. Número ímpar na grelha → a última fica centrada (sem fila órfã). Reordenar: arrastar o ≡ (`useDragReorder` com `handle`) para cima de outra capa; funciona em grelha porque usa `elementFromPoint`.

---

## 🛠️ Como Adicionar Novo Conteúdo

### Adicionar novo tipo de media
1. Editar `src/config/constants.js`:
   - Adicionar entrada em `MEDIA_TYPES`
   - Adicionar cor em `TYPE_COLORS`
2. Atualizar `src/lib/consumptionTime.js` se necessário
3. Atualizar `src/translations.js` com as novas strings

### Adicionar nova API externa
1. Criar ficheiro em `src/api/nomeApi.js` (Fase 2)
2. Exportar funções de pesquisa
3. Importar em `App.jsx` e usar

### Adicionar novo componente UI
1. Criar ficheiro em `src/components/NomeComponent.jsx`
2. Exportar o componente
3. Importar em `App.jsx` ou noutro componente

### Adicionar nova view/página
1. Criar ficheiro em `src/views/NomeView.jsx`
2. Exportar o componente
3. Adicionar routing em `App.jsx`

---

##  Como Debugar

### Erros no terminal (Vite)
- Verificar imports (caminhos relativos corretos)
- Verificar exports nomeados vs default
- Correr `npm install` se faltar dependência

### Erros no browser (Console F12)
- Verificar se o módulo está a ser importado corretamente
- Verificar se as variáveis existem no escopo
- Usar `console.log()` para rastrear valores

### Erros de Supabase
- Verificar `SUPABASE_URL` e `SUPABASE_KEY` em `src/config/supabase.js`
- Verificar RLS policies no dashboard do Supabase
- Verificar se as tabelas existem com o schema correto

### Erros no Cloudflare Worker (trackall-proxy)
- Se um pedido a `trackall-proxy.mcmeskajr.workers.dev/...` (tmdb, books, igdb, anilist, comicvine) devolver **503** sem razao aparente e o resto da app estiver bem, e provavel um *cold start* do Worker (instancia inativa) ou instabilidade pontual na API de origem, nao um bug de codigo.
- Para ver os logs do Worker em tempo real (o Cloudflare Dashboard tem os Workers Logs desativados por defeito): no terminal, dentro da pasta do projeto do Worker, correr `npx wrangler tail trackall-proxy`, autenticar via OAuth no browser quando pedido, e refazer o pedido que estava a falhar na app. O stream mostra os pedidos a chegar ao Worker em tempo real.
- Muitas vezes, o simples facto de abrir o `wrangler tail` e repetir o pedido ja resolve (a instancia "acorda"). Se o 503 persistir mesmo com o tail aberto, ai sim o log mostra a causa real (erro na API de origem, variavel de ambiente em falta, etc.).


**Worker versionado:** `worker/worker.js` no repositório é só uma **cópia**; publicar = colar no Cloudflare (Workers → trackall-proxy → Edit code → Deploy) ou `npx wrangler deploy`. Rotas atuais: `/tmdb`, `/igdb`, `/igdb-query`, `/steam`, `/anilist`, `/vndb`, `/books`, `/openlibrary/search`, `/openlibrary/work`, `/hardcover/search`, `/comicvine`, `/comicvine-volume`, `/comicvine-arc`, `/comicvine-char`, `/omdb`, `/hltb`, `/health` (o cabeçalho do ficheiro ainda diz v7.2).

**IGDB (token automático):** o Worker renova o token sozinho com `IGDB_CLIENT_ID` + `IGDB_CLIENT_SECRET` (secrets do Cloudflare; client_credentials, cache em `caches.default`, repete o pedido se der 401). `/health` mostra `igdbAutoRefresh`. Publicar com `npx wrangler deploy` na pasta `trackall-worker` (precisa de `wrangler.toml` com `name = "trackall-proxy"`).

### Erros de build (produção)
- Correr `npm run build` localmente para testar
- Verificar warnings do Vite
- Verificar se há imports circulares

---

##  Como Otimizar

### Performance
- Usar `useMemo` para cálculos pesados
- Usar `useCallback` para funções passadas como props
- Lazy load de views com `React.lazy()` + `Suspense`
- Virtualizar listas longas (VirtualGrid)

### Bundle size
- Importar apenas o necessário de cada módulo
- Usar tree-shaking (Vite já faz isto automaticamente)
- Code splitting por route

### Cache
- API calls com cache (ver `CACHE` em `smartSearch`)
- LocalStorage para preferências do utilizador
- Service Worker para assets estáticos (PWA)

---

## 📋 Fases de Refatorização

### ✅ Fase 1 — Config e Lib (Concluída)
- [x] `src/config/constants.js`
- [x] `src/config/theme.js`
- [x] `src/config/supabase.js`
- [x] `src/lib/mediaIds.js`
- [x] `src/lib/consumptionTime.js`

### ✅ Fase 2 — APIs (Concluída)
- [x] `src/api/anilist.js`
- [x] `src/api/tmdb.js`
- [x] `src/api/igdb.js`
- [x] `src/api/books.js`
- [x] `src/api/comicvine.js`
- [x] `src/api/details.js`
- [x] `src/api/recommendations.js`
- [x] `src/api/smartSearch.js`

### ✅ Fase 3 — Componentes UI (Concluída)
- [x] `StarRating`, `Notification`, `MediaCard`, `VirtualGrid`, `TiltCard`, `TierListCard`, `CollectionCard`, `RecentSection`

### ✅ Fase 4 — Modais + Contexts (Concluída)
- [x] `DetailModal`, `CoverEditModal`, `CropModal`, `CollectionModal`, import modals (Mihon/Paperback/Letterboxd)
- [x] `ThemeContext`, `LangContext`
- [ ] Custom hooks (não criados; avaliar se compensa)

### ⏳ Fase 5 — Views (parcial)
- [x] `FriendsView`, `ProfileView`, `AuthScreen`, `LandingPage`, `FeedTab`, `ProfileTabCompletos`, `ProfileTabDiario`
- [x] Perfil v2: `ProfileCard`, `FeaturedPickerModal`, `ProfileStats`, Diário novo (ver secção "Perfil")
- [x] `HomeView`, `LibraryView`, `SearchView` em `src/views/` (+ `LibGroupedList` e `RecoCarousel` em components/)
- [x] `SidebarSearch`, `TierListEditor`, `TierListViewer`, `CollectionViewer`, `LogScreen` (antes `RatingOverlay`) extraídos para `components/`
- [x] (2026-11-06) `HomeView` partida em blocos (`views/home/`) e separador Definições extraído do `ProfileView` para `components/ProfileSettings.jsx` — **sem alterar o aspeto** (HTML renderizado idêntico antes/depois em 7 cenários da Home e 12 do Perfil)
- [ ] Custom hooks / dividir mais o `App.jsx` (arranque + sincronização da biblioteca seriam os próximos candidatos)

### 🧪 Verificação depois de extrair código
O esbuild só valida sintaxe e NÃO deteta imports em falta (causou um ecrã branco após o login). Correr sempre:
`npx eslint --no-eslintrc -c .eslintrc.json --ext .js,.jsx src` com `no-undef`, `react/jsx-uses-vars` e `react/jsx-no-undef` ativos, e exigir 0 erros.
Regras: modais novos usam `createPortal(..., document.body)` (ancestrais com `transform` quebram `position: fixed`); nunca chamar hooks depois de um `return` condicional.

---

## 📝 Convenções de Código

- **Ficheiros:** camelCase (`mediaIds.js`, `consumptionTime.js`)
- **Componentes:** PascalCase (`MediaCard.jsx`, `DetailModal.jsx`)
- **Exports:** nomeados (não default) para facilitar tree-shaking
- **Imports:** agrupados por tipo (config, lib, api, components)
- **Comentários:** em português, com separadores visuais (`// ─── Título ───`)
- **Commits:** formato `tipo: descrição` (ex: `refactor: extract constants`)

---

## 🚀 Comandos Úteis

```bash
# Desenvolvimento
npm run dev          # Inicia servidor de desenvolvimento (localhost:5173)

# Build
npm run build        # Build de produção (pasta dist/)
npm run preview      # Preview do build de produção

# Dependências
npm install          # Instala dependências
npm install <pkg>    # Instala novo pacote
npm uninstall <pkg>  # Remove pacote

# Git (via GitHub Desktop ou terminal)
git add .
git commit -m "mensagem"
git push

## 🤖 Track automático (4 a 12 de dezembro de 2026, PRs #24–#37)

Lê o que o Noé já regista noutros sítios e **propõe/aplica** mudanças na biblioteca, sem botões. Só mexe na conta configurada (`AUTOTRACK_USER_ID`), nunca num id vindo de fora.

**Caminhos**
- **Manga / manhwa / light novels:** Mihon → AniList → **GitHub Actions** (`.github/workflows/autotrack.yml`, corre `scripts/autotrack-run.mjs`) → Supabase → app. O AniList **bloqueia os IPs do Cloudflare** («manually blocked», 403), por isso a leitura do AniList tem de correr fora do Cloudflare.
- **Cron pontual:** o Cron do GitHub é «melhor esforço» (corre poucas vezes por dia). O Worker `trackall-autotrack` (Cloudflare, cron `0 * * * *`) **lança o workflow** pela API do GitHub (`worker/autotrack/dispatch.js`, segredo `GITHUB_TOKEN` fine-grained só com *Actions: read and write*; tem validade — anotar a data). `POST /dispatch` (Bearer `AUTOTRACK_TOKEN`) serve para testar. Passa `apply=1` se o Worker tiver `AUTOTRACK_APPLY=1`.
- **Jogos / visual novels:** extensão do **Playnite** (`playnite/TrackAllSync/`, PowerShell) → `POST /playnite` no Worker `trackall-autotrack` → Supabase. Playnite traz os metadados (addons Steam/VNDB/SteamGridDB); o Worker não consulta o IGDB. Menu «TrackAll: enviar jogos selecionados» (lotes de 10); config e log só no PC (`config.json`, `log.txt`, ignorados no git).

**Módulos (todos puros e testados)**
- `src/lib/anilistMap.js`: `ANILIST_QUERY`, `mapAniListEntry/Lists(…, { kinds })`. Com `kinds:true`: origem `KR` → `manhwa`, formato `NOVEL` → `lightnovels`, resto `manga`. **O id continua `al-manga-N`** (não duplica); o importador da app não usa `kinds`.
- `src/lib/autoTrack.js`: `planAniListSync` / `applyChanges`. `src/lib/playniteSync.js`: `planPlayniteSync` (id `vndb-vN` se VNDB, `steam-<appid>` se Steam, senão `pn-<id>`; jogo novo entra **Planejado** e passa a **Assistindo ao 1.200 s (20 min)** de tempo total; `completo` nunca é automático).
- `worker/autotrack/core.js` (`runSync`, `runPlaynite`), `index.js`, `dispatch.js`. Build: `npm run build:autotrack` → `worker/autotrack.bundle.js`, **colado à mão** no Cloudflare (Edit code → Deploy). Guia: `worker/AUTOTRACK.md`.

**Regras (não negociáveis):** nunca baixa estado; não toca em notas, favoritos, Hall of Fame nem na frase do destaque; só reage quando o estado **no AniList mudou** desde a última vez (`state.seen`), por isso não desfaz alterações manuais; **o que o utilizador apaga não volta**; título ambíguo → fila «Para decidir»; máx. 50 adições por corrida (`AUTOTRACK_MAX_ADDS`); pré-visualização por defeito, só escreve com `AUTOTRACK_APPLY=1`; capas do Playnite só para o Storage (`profile-images/<uid>/img-<sha1>.jpg`) e só o URL curto fica guardado; horas/capítulos viajam escondidos (`playSeconds`, `steamAppId`) e **não aparecem na interface**.

**Estado** (linha `__autotrack__` da tabela `library`): `{ seen, pnSeen, links, ignored, enabled, queue[], log[≤200], lastRun }`. Todos os carregadores (`getLibrary`, `fetchLibrary`) ignoram linhas com `__`.

**Chaves Supabase:** a chave nova `sb_secret_…` vai **só** no cabeçalho `apikey` (sem `Authorization`); a antiga `service_role` (JWT) em ambos. Ver `worker/autotrack/core.js`.

**Ecrã** (`components/AutoTrackSection.jsx`, secção «Track automático» nas Definições; só aparece depois da 1.ª corrida): interruptor `enabled`, fila «Para decidir» («É esta» / «Ignorar esta»), «Últimas mudanças» com **Desfazer** (obra nova → apaga; subida de estado → repõe; se foi mexida depois, pede confirmação). Texto simples, sem pills.

**Configuração (variáveis)** — GitHub (Variables): `AUTOTRACK_USER_ID`, `ANILIST_USER`, `SUPABASE_URL`, `AUTOTRACK_APPLY`; (Secret) `SUPABASE_SERVICE_KEY`. Cloudflare `trackall-autotrack`: `AUTOTRACK_USER_ID`, `ANILIST_USER`, `SUPABASE_URL`, `AUTOTRACK_APPLY`; segredos `SUPABASE_SERVICE_KEY`, `AUTOTRACK_TOKEN`, `GITHUB_TOKEN`. **Ao mudar de conta:** primeiro pôr `AUTOTRACK_APPLY=0` nos dois sítios (o Cron do GitHub e o do Cloudflare escreveriam logo), mudar o utilizador, correr o workflow à mão com `apply=0`, ver a pré-visualização e só depois `AUTOTRACK_APPLY=1`. Na primeira corrida numa conta nova, obras apagadas de propósito mas ainda no AniList voltam uma vez.

**Limitações:** manhua (origem CN) fica manga; obras já na biblioteca não mudam de tipo (só as novas); comics ocidentais não passam pelo AniList (manuais); o AniList só tem o que foi ligado no Mihon (rastreio por obra).

**Detalhe de jogos (PRs #33/#35):** jogos com id `pn-`/`steam-` procuram o IGDB só ao abrir o detalhe (`src/api/igdbResolve.js`: Steam App ID via `external_games`, depois **título exato**; sem adivinhar) para terem Media, Similares, developer e franquia, **sem mudar o id guardado**. Se o IGDB não os conhecer, usam a rota `GET /steam-app?appid=` do Worker `trackall-proxy` (screenshots, developer, géneros, plataformas; sem Similares nem trailers).

**Perfil (PRs #24/#34/#36):** frase do item em destaque editável com toque longo (450 ms) numa folha inferior (`ProfileCard`); sem linhas entre os stats; banner do telemóvel 184 px; o painel «Em curso» do PC (lista de 2 linhas) escolhe os mais recentes por `addedAt`; os cartões de Recentes e de Em curso (`RecentSection`, `ItemGrid`) usam cantos de 3 px como Hall of Fame/Favoritos, e no PC a fila de Em curso usa a mesma grelha de 7 colunas dos Recentes.
