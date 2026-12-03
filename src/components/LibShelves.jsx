import { useRef, useState } from "react";
import { STATUS_OPTIONS, statusLabel } from "../config/constants";
import { findLibraryEntry } from "../lib/mediaIds";
import { gradientFor } from "../lib/utils";
import { CoverImg } from "./CoverImg";
import { useLang } from "../contexts/LangContext";
import { useTheme } from "../contexts/ThemeContext";

// Vista «Prateleiras» (telemóvel): uma fila por estado, capas a deslizar, tábua por baixo.
// Toque abre o item · toque longo muda-lhe o estado · «Ver tudo» abre a fila em grelha.
const ORDER = ["assistindo", "completo", "planejado", "pausado", "dropado"];
const PER_SHELF = 30;

export function LibShelves({ items, library, onOpen, onSeeAll, onChangeStatus }) {
  const { darkMode } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const [menuFor, setMenuFor] = useState(null);
  const press = useRef({ t: null, fired: false });

  const fg = darkMode ? "#e6edf3" : "#0f172a";
  const muted = darkMode ? "#8b949e" : "#57606a";
  const groups = ORDER.map((id) => ({ s: STATUS_OPTIONS.find((o) => o.id === id), list: items.filter((i) => i.userStatus === id) })).filter((g) => g.s && g.list.length > 0);
  const noStatus = items.filter((i) => !ORDER.includes(i.userStatus));
  if (noStatus.length) groups.push({ s: { id: "other", label: "Outros", labelEn: "Other" }, list: noStatus });

  const start = (item) => { press.current.fired = false; clearTimeout(press.current.t); press.current.t = setTimeout(() => { press.current.fired = true; setMenuFor(item); if (navigator.vibrate) navigator.vibrate(15); }, 450); };
  const cancel = () => clearTimeout(press.current.t);

  return (
    <div style={{ margin: "0 -12px" }}>
      {groups.map(({ s, list }) => (
        <div key={s.id} style={{ marginTop: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "0 14px", marginBottom: 10 }}>
            <span style={{ fontSize: 16, fontWeight: 800, color: fg }}>{statusLabel(s, lang)}<span style={{ color: muted, fontWeight: 700, marginLeft: 7, fontSize: 13 }}>{list.length}</span></span>
            {s.id !== "other" && <button type="button" onClick={() => onSeeAll(s.id)} style={{ background: "none", border: "none", color: muted, fontFamily: "inherit", fontSize: 13, cursor: "pointer", padding: 2 }}>{en ? "See all ›" : "Ver tudo ›"}</button>}
          </div>
          <div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "0 14px 12px", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
            {list.slice(0, PER_SHELF).map((item) => {
              const lib = findLibraryEntry(library, item.id, item.type)?.item;
              const src = lib?.customCover || item.cover || item.thumbnailUrl;
              return (
                <div key={item.id} style={{ flex: "none", width: 98, cursor: "pointer", WebkitTouchCallout: "none", userSelect: "none" }}
                  onPointerDown={() => start(item)} onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onPointerMove={cancel}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => { if (press.current.fired) { press.current.fired = false; return; } onOpen(item); }}>
                  <div style={{ width: 98, height: 147, borderRadius: 3, overflow: "hidden", position: "relative", background: gradientFor(item.id), boxShadow: "0 6px 14px rgba(0,0,0,0.4)" }}>
                    {src && <CoverImg src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                    {lib?.userRating > 0 && <span style={{ position: "absolute", left: 4, bottom: 4, fontSize: 10, background: "rgba(0,0,0,0.78)", color: "#f59e0b", borderRadius: 3, padding: "1px 5px", fontWeight: 800 }}>★ {lib.userRating}</span>}
                  </div>
                </div>
              );
            })}
          </div>
          {/* A tábua da prateleira */}
          <div style={{ height: 7, background: darkMode ? "linear-gradient(#262c36,#12161c)" : "linear-gradient(#d9d3c8,#c4bdb0)", borderTop: `1px solid ${darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)"}`, boxShadow: "0 8px 14px rgba(0,0,0,0.35)" }} />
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
