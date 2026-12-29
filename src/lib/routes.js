// O endereço reflete o separador atual: #/library, #/library/anime, #/profile, ...
// Só mexemos em hashes que começam por "#/" — outros (ex.: o link de recuperar palavra-passe do Supabase) não são nossos.
export const VIEW_SLUG = { home: "", search: "search", explore: "explore", library: "library", friends: "friends", profile: "profile" };
const SLUG_VIEW = Object.fromEntries(Object.entries(VIEW_SLUG).filter(([, s]) => s).map(([v, s]) => [s, v]));

// Tipos de media no endereço também em inglês (os ids internos são em português)
const TAB_SLUG = { filmes: "movies", jogos: "games", livros: "books", visualnovels: "visual-novels", lightnovels: "light-novels" };
const SLUG_TAB = Object.fromEntries(Object.entries(TAB_SLUG).map(([id, s]) => [s, id]));
const tabFromSlug = (s, tabIds) => { const id = SLUG_TAB[s] || s; return tabIds.includes(id) ? id : null; }; // aceita também os ids antigos (#/library/jogos)

// → { view, tab } se o hash for nosso (ou vazio = início); null se for de outra coisa.
export function parseRoute(hash, tabIds = []) {
  const h = String(hash || "");
  if (h === "" || h === "#" || h === "#/") return { view: "home", tab: null };
  if (!h.startsWith("#/")) return null;
  const [slug, sub] = h.slice(2).split("?")[0].split("/");
  const view = SLUG_VIEW[slug];
  if (!view) return null;
  if (view !== "library") return { view, tab: null };
  return { view, tab: (sub && tabFromSlug(sub, tabIds)) || "all" };
}

// → hash a mostrar ("" para o início) ou null se esta vista não tem endereço próprio (ex.: uma coleção aberta).
export function buildHash(view, tab) {
  if (!(view in VIEW_SLUG)) return null;
  const slug = VIEW_SLUG[view];
  if (!slug) return "";
  return view === "library" && tab && tab !== "all" ? `#/${slug}/${TAB_SLUG[tab] || tab}` : `#/${slug}`;
}
