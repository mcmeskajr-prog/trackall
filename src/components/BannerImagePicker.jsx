import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../contexts/ThemeContext";
import { fetchItemImages, searchTitlesForBanner } from "../api/bannerImages";

// Escolher a imagem do banner entre as imagens largas dos teus itens (Hall of Fame, favoritos) ou de qualquer título (Procurar).
// Nível 1: lista de itens, cada um com a sua melhor imagem. Nível 2: todas as imagens do item escolhido.
// Portal para o body: o ProfileView vive dentro de um ancestral com transform (ver DEV_GUIDE).

// No máximo 3 pedidos de imagens ao mesmo tempo, para não pedir tudo de uma vez ao abrir
const queue = []; let running = 0;
function limited(fn) {
  return new Promise((resolve) => { queue.push(() => fn().then(resolve, () => resolve([]))); pump(); });
}
function pump() {
  while (running < 3 && queue.length) { const job = queue.shift(); running++; job().finally(() => { running--; pump(); }); }
}

function ItemTile({ item, keys, onOpen, colors, en }) {
  const [imgs, setImgs] = useState(null);
  const ref = useRef(null);
  useEffect(() => {
    let alive = true;
    const el = ref.current;
    const start = () => limited(() => fetchItemImages(item, keys)).then((l) => { if (alive) setImgs(l); });
    if (!el || typeof IntersectionObserver === "undefined") { start(); return () => { alive = false; }; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => { alive = false; io.disconnect(); };
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const none = imgs && imgs.length === 0;
  return (
    <button ref={ref} type="button" disabled={none} onClick={() => onOpen(item, imgs)} aria-label={item.title}
      style={{ textAlign: "left", padding: 0, border: "none", background: "none", fontFamily: "inherit", color: "inherit", cursor: none ? "default" : "pointer", minWidth: 0 }}>
      <div style={{ position: "relative", boxSizing: "border-box", width: "100%", aspectRatio: "16 / 9", borderRadius: 8, overflow: "hidden", background: colors.tile, border: none ? `1px dashed ${colors.line}` : "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {imgs && imgs[0] && <img src={imgs[0].thumb} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
        {none && <span style={{ fontSize: 11.5, color: colors.muted, padding: "0 10px", textAlign: "center" }}>{en ? "No image available" : "Sem imagem disponível"}</span>}
        {!imgs && <span aria-hidden="true" className="sk-cover" />}
        {imgs && imgs.length > 1 && <span style={{ position: "absolute", right: 6, bottom: 6, padding: "2px 7px", borderRadius: 6, background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: 11, fontWeight: 700 }}>{imgs.length}</span>}
      </div>
      <div style={{ fontSize: 12, marginTop: 5, color: none ? colors.muted : colors.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.title}</div>
    </button>
  );
}

export function BannerImagePicker({ onClose, onPick, hallOfFame = [], favorites = [], tmdbKey, workerUrl, lang }) {
  const { accent, darkMode } = useTheme();
  const en = lang === "en";
  const keys = useMemo(() => ({ tmdb: tmdbKey, workerUrl }), [tmdbKey, workerUrl]);
  const colors = { text: darkMode ? "#e6edf3" : "#0f172a", muted: darkMode ? "#8b949e" : "#64748b", line: darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.15)", tile: darkMode ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.05)", panel: darkMode ? "#11161d" : "#ffffff" };
  const hof = useMemo(() => dedupe(hallOfFame).slice(0, 10), [hallOfFame]);
  const favs = useMemo(() => dedupe(favorites).slice(0, 40), [favorites]);
  const [tab, setTab] = useState(hof.length ? "hof" : favs.length ? "fav" : "search");
  const [open, setOpen] = useState(null); // { item, imgs }
  const [chosen, setChosen] = useState("");
  const [q, setQ] = useState(""), [results, setResults] = useState(null), [searching, setSearching] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { if (open) setOpen(null); else onClose(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const doSearch = async (e) => {
    e && e.preventDefault();
    const id = ++reqId.current;
    setSearching(true);
    const r = await searchTitlesForBanner(q, keys);
    if (id === reqId.current) { setResults(r); setSearching(false); }
  };
  const openItem = async (item, imgs) => {
    setChosen("");
    setOpen({ item, imgs: imgs || null });
    if (!imgs) { const l = await fetchItemImages(item, keys); setOpen((o) => (o && o.item.id === item.id ? { item, imgs: l } : o)); }
  };

  const tabBtn = (id, label) => (
    <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
      style={{ flex: 1, padding: "8px 0", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, background: tab === id ? accent : "transparent", color: tab === id ? "#fff" : colors.muted }}>{label}</button>
  );
  const grid = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "14px 12px" };
  const list = tab === "hof" ? hof : favs;
  const btn = { minHeight: 44, padding: "0 20px", borderRadius: 10, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer", border: `1px solid ${colors.line}`, background: "transparent", color: colors.text };

  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 190, background: "rgba(5,8,12,0.82)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label={en ? "Choose a banner image" : "Escolher imagem do banner"} onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 520, maxHeight: "92vh", display: "flex", flexDirection: "column", gap: 14, padding: 20, borderRadius: 20, background: colors.panel, color: colors.text, border: `1px solid ${colors.line}`, boxShadow: "0 24px 70px rgba(0,0,0,0.5)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {open && <button type="button" onClick={() => setOpen(null)} aria-label={en ? "Back" : "Voltar"} style={{ width: 40, height: 40, borderRadius: 10, border: `1px solid ${colors.line}`, background: "transparent", color: colors.text, cursor: "pointer", fontSize: 18, fontFamily: "inherit" }}>‹</button>}
          <div style={{ flex: 1, minWidth: 0, fontSize: 18, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{open ? open.item.title : (en ? "Choose an image" : "Escolher imagem")}</div>
          <button type="button" onClick={onClose} aria-label={en ? "Close" : "Fechar"} style={{ width: 40, height: 40, borderRadius: 10, border: `1px solid ${colors.line}`, background: "transparent", color: colors.text, cursor: "pointer", fontSize: 16, fontFamily: "inherit" }}>✕</button>
        </div>

        {!open && (
          <div role="group" style={{ display: "flex", gap: 4, padding: 4, borderRadius: 9, background: colors.tile, border: `1px solid ${colors.line}` }}>
            {tabBtn("hof", "Hall of Fame")}{tabBtn("fav", en ? "Favorites" : "Favoritos")}{tabBtn("search", en ? "Search" : "Procurar")}
          </div>
        )}

        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingRight: 2 }}>
          {open ? (
            open.imgs === null ? <div style={{ fontSize: 13, color: colors.muted, padding: 12 }}>{en ? "Loading images…" : "A carregar imagens…"}</div>
            : open.imgs.length === 0 ? <div style={{ fontSize: 13, color: colors.muted, padding: 12 }}>{en ? "No images available for this title." : "Sem imagens disponíveis para este título."}</div>
            : <div style={grid}>{open.imgs.map((im) => {
                const on = chosen === im.src;
                return (
                  <button key={im.src} type="button" aria-pressed={on} onClick={() => setChosen(im.src)} style={{ padding: 0, border: "none", background: "none", cursor: "pointer", minWidth: 0 }}>
                    <div style={{ aspectRatio: "16 / 9", borderRadius: 8, overflow: "hidden", background: colors.tile, boxShadow: on ? `0 0 0 2px ${colors.panel}, 0 0 0 4px ${accent}` : "none" }}>
                      <img src={im.thumb} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    </div>
                  </button>
                );
              })}</div>
          ) : tab === "search" ? (
            <div>
              <form onSubmit={doSearch} style={{ display: "flex", gap: 8 }}>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={en ? "Title (anime, film, series, game)" : "Título (anime, filme, série, jogo)"} aria-label={en ? "Search a title" : "Procurar um título"} autoFocus style={{ flex: 1, minWidth: 0, padding: "10px 14px", fontSize: 14 }} />
                <button type="submit" disabled={searching || q.trim().length < 2} style={{ ...btn, minHeight: 44, padding: "0 16px", opacity: searching || q.trim().length < 2 ? 0.5 : 1 }}>{searching ? "…" : (en ? "Search" : "Procurar")}</button>
              </form>
              {results && results.length === 0 && <div style={{ fontSize: 13, color: colors.muted, padding: "14px 4px" }}>{en ? "Nothing found." : "Nada encontrado."}</div>}
              {results && results.length > 0 && <div style={{ ...grid, marginTop: 14 }}>{results.map((it) => <ItemTile key={it.id} item={it} keys={keys} onOpen={openItem} colors={colors} en={en} />)}</div>}
              {!results && <div style={{ fontSize: 12.5, color: colors.muted, padding: "12px 4px", lineHeight: 1.55 }}>{en ? "Finds wide images (backdrops, artwork, screenshots) for any title, not only the ones you have." : "Encontra imagens largas (fundos, artwork, capturas) de qualquer título, não só dos que tens."}</div>}
            </div>
          ) : list.length === 0 ? (
            <div style={{ fontSize: 13, color: colors.muted, padding: 12 }}>{tab === "hof" ? (en ? "Your Hall of Fame is empty." : "O teu Hall of Fame está vazio.") : (en ? "You have no favorites yet." : "Ainda não tens favoritos.")}</div>
          ) : (
            <div style={grid}>{list.map((it) => <ItemTile key={it.id} item={it} keys={keys} onOpen={openItem} colors={colors} en={en} />)}</div>
          )}
        </div>

        {open && (
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" onClick={() => setOpen(null)} style={btn}>{en ? "Back" : "Voltar"}</button>
            <button type="button" disabled={!chosen} onClick={() => onPick(chosen)} style={{ ...btn, border: "none", background: accent, color: "#fff", fontWeight: 800, opacity: chosen ? 1 : 0.5, cursor: chosen ? "pointer" : "default" }}>{en ? "Use image" : "Usar imagem"}</button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

function dedupe(list) {
  const seen = new Set(), out = [];
  for (const it of list || []) { if (!it?.id || seen.has(it.id)) continue; seen.add(it.id); out.push(it); }
  return out;
}
