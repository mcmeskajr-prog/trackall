import { useEffect, useRef, useState } from "react";
import { STATUS_OPTIONS, statusLabel, getMediaTypeLabel } from "../config/constants";
import { findLibraryEntry } from "../lib/mediaIds";
import { gradientFor } from "../lib/utils";
import { CoverImg } from "./CoverImg";
import { useLang } from "../contexts/LangContext";
import { useTheme } from "../contexts/ThemeContext";

// Vista «Prateleiras»: uma fila por estado, capas a deslizar, tábua por baixo.
// Toque abre o item · toque longo (telemóvel) muda-lhe o estado · «Ver tudo» abre a fila em grelha.
// Com um só estado filtrado a vista ganha mais prateleiras: uma por tipo, ou — se só há um tipo — uma parede de filas com tábua em cada.
// PC: ao passar o rato a capa sobe e mostra título e ano.
const ORDER = ["assistindo", "completo", "planejado", "pausado", "dropado"];
const PER_SHELF = 30;

export function LibShelves({ items, library, onOpen, onSeeAll, onSeeType, onChangeStatus }) {
  const { darkMode, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const [menuFor, setMenuFor] = useState(null);
  const press = useRef({ t: null, fired: false });

  const W = isMobileDevice ? 98 : 124, H = isMobileDevice ? 147 : 186, GAP = isMobileDevice ? 10 : 14;
  const wallRef = useRef(null);
  const [wallW, setWallW] = useState(0);
  useEffect(() => {
    const el = wallRef.current; if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setWallW(el.clientWidth)); ro.observe(el); setWallW(el.clientWidth);
    return () => ro.disconnect();
  });

  const fg = darkMode ? "#e6edf3" : "#0f172a";
  const muted = darkMode ? "#8b949e" : "#57606a";
  const groups = ORDER.map((id) => ({ s: STATUS_OPTIONS.find((o) => o.id === id), list: items.filter((i) => i.userStatus === id) })).filter((g) => g.s && g.list.length > 0);
  const noStatus = items.filter((i) => !ORDER.includes(i.userStatus));
  if (noStatus.length) groups.push({ s: { id: "other", label: "Outros", labelEn: "Other" }, list: noStatus });

  // Um só estado em foco → mais prateleiras em vez de uma fila única
  const single = groups.length === 1 ? groups[0] : null;
  let shelves = groups.map(({ s, list }) => ({ key: s.id, title: statusLabel(s, lang), list, onAll: s.id !== "other" ? () => onSeeAll(s.id) : null }));
  let wall = null;
  if (single) {
    const byType = {};
    single.list.forEach((i) => { (byType[i.type] = byType[i.type] || []).push(i); });
    const types = Object.keys(byType).sort((a, b) => byType[b].length - byType[a].length);
    if (types.length > 1) shelves = types.map((t) => ({ key: t, title: getMediaTypeLabel(t, lang), list: byType[t], onAll: onSeeType ? () => onSeeType(t) : null }));
    else { shelves = []; wall = single.list; }
  }

  const start = (item) => { press.current.fired = false; clearTimeout(press.current.t); press.current.t = setTimeout(() => { press.current.fired = true; setMenuFor(item); if (navigator.vibrate) navigator.vibrate(15); }, 450); };
  const cancel = () => clearTimeout(press.current.t);

  const renderCover = (item) => {
    const lib = findLibraryEntry(library, item.id, item.type)?.item;
    const src = lib?.customCover || item.cover || item.thumbnailUrl;
    return (
      <div key={item.id} className="shelf-cover" style={{ flex: "none", width: W, cursor: "pointer", WebkitTouchCallout: "none", userSelect: "none" }}
        onPointerDown={() => start(item)} onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onPointerMove={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => { if (press.current.fired) { press.current.fired = false; return; } onOpen(item); }}>
        <div className="shelf-cover-in" style={{ width: W, height: H, borderRadius: 3, overflow: "hidden", position: "relative", background: gradientFor(item.id), boxShadow: "0 6px 14px rgba(0,0,0,0.4)" }}>
          {src && <CoverImg src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
          {lib?.userRating > 0 && <span style={{ position: "absolute", left: 4, bottom: 4, fontSize: 10, background: "rgba(0,0,0,0.78)", color: "#f59e0b", borderRadius: 3, padding: "1px 5px", fontWeight: 800 }}>★ {lib.userRating}</span>}
          <div className="shelf-hover" style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "26px 7px 6px", background: "linear-gradient(transparent, rgba(0,0,0,0.88))", color: "#fff", pointerEvents: "none" }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, lineHeight: 1.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.title}</div>
            {item.year && <div style={{ fontSize: 10.5, opacity: 0.75, marginTop: 1 }}>{item.year}</div>}
          </div>
        </div>
      </div>
    );
  };
  const plank = <div style={{ height: 7, background: darkMode ? "linear-gradient(#262c36,#12161c)" : "linear-gradient(#d9d3c8,#c4bdb0)", borderTop: `1px solid ${darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)"}`, boxShadow: "0 8px 14px rgba(0,0,0,0.35)" }} />;
  const pad = isMobileDevice ? 14 : 4;
  const head = (title, count, onAll) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: `0 ${pad}px`, marginBottom: 10 }}>
      <span style={{ fontSize: 16, fontWeight: 800, color: fg }}>{title}<span style={{ color: muted, fontWeight: 700, marginLeft: 7, fontSize: 13 }}>{count}</span></span>
      {onAll && <button type="button" onClick={onAll} style={{ background: "none", border: "none", color: muted, fontFamily: "inherit", fontSize: 13, cursor: "pointer", padding: 2 }}>{en ? "See all ›" : "Ver tudo ›"}</button>}
    </div>
  );
  // Parede: com um só tipo e um só estado, todas as capas em filas com tábua
  const cols = Math.max(1, Math.floor((wallW + GAP) / (W + GAP)));
  const rows = wall ? Array.from({ length: Math.ceil(wall.length / cols) }, (_, r) => wall.slice(r * cols, r * cols + cols)) : [];

  return (
    <div ref={wallRef} style={{ margin: isMobileDevice ? "0 -12px" : 0 }}>
      <style>{`@media (hover:hover){ .shelf-cover-in{ transition: transform .16s ease, box-shadow .16s ease; } .shelf-cover:hover .shelf-cover-in{ transform: translateY(-6px) scale(1.04); box-shadow: 0 14px 26px rgba(0,0,0,.6); } .shelf-hover{ opacity:0; transition: opacity .16s ease; } .shelf-cover:hover .shelf-hover{ opacity:1; } } @media (hover:none){ .shelf-hover{ display:none; } }`}</style>
      {shelves.map(({ key, title, list, onAll }) => (
        <div key={key} style={{ marginTop: 22 }}>
          {head(title, list.length, onAll)}
          <div style={{ display: "flex", gap: GAP, overflowX: "auto", padding: `10px ${pad}px 12px`, margin: "-10px 0 0", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
            {list.slice(0, PER_SHELF).map((item) => renderCover(item))}
            {list.length > PER_SHELF && onAll && (
              <button type="button" onClick={onAll} style={{ flex: "none", width: W, height: H, borderRadius: 3, border: `1px dashed ${darkMode ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.25)"}`, background: "none", color: muted, fontFamily: "inherit", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>+{list.length - PER_SHELF}<br />{en ? "See all" : "Ver tudo"}</button>
            )}
          </div>
          {plank}
        </div>
      ))}
      {wall && rows.map((r, i) => (
        <div key={i} style={{ marginTop: i === 0 ? 22 : 18 }}>
          {i === 0 && head(statusLabel(single.s, lang), wall.length, null)}
          <div style={{ display: "flex", gap: GAP, padding: `10px ${pad}px 12px`, margin: "-10px 0 0" }}>
            {r.map((item) => renderCover(item))}
          </div>
          {plank}
        </div>
      ))}

      {menuFor && (
        <>
          <div onClick={() => setMenuFor(null)} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)" }} />
          <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 1001, background: darkMode ? "#12161c" : "#fff", borderRadius: "20px 20px 0 0", borderTop: `1px solid ${darkMode ? "rgba(255,255,255,0.12)" : "#e2e8f0"}`, padding: "14px 18px calc(18px + env(safe-area-inset-bottom))" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: fg, marginBottom: 4 }}>{menuFor.title}</div>
            <div style={{ fontSize: 12.5, color: muted, marginBottom: 12 }}>{en ? "Change status" : "Mudar estado"}</div>
            {STATUS_OPTIONS.map((o) => (
              <button key={o.id} type="button" onClick={() => { onChangeStatus(menuFor.id, o.id); setMenuFor(null); }} style={{ display: "block", width: "100%", textAlign: "left", padding: "13px 4px", background: "none", border: "none", borderTop: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0"}`, color: menuFor.userStatus === o.id ? muted : fg, fontFamily: "inherit", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                {statusLabel(o, lang)}{menuFor.userStatus === o.id ? "  ✓" : ""}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
