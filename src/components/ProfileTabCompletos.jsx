import { useState } from "react";
import { gradientFor } from "../lib/utils";
import { MEDIA_TYPES, mediaLabel } from "../config/constants";
import { TypeIcon } from "./TypeIcon";
import { CoverImg } from "./CoverImg";

// Completos por tipo. «collapsible»: secção no fundo do perfil — só mostra os tipos (com contagem)
// e abre a lista do tipo em que carregas; carregar outra vez fecha.
export function ProfileTabCompletos({ items, library, accent, darkMode, isMobileDevice, lang, onOpen, collapsible = false }) {
  const en = lang === "en";
  const completados = items.filter(i => i.userStatus === "completo").sort((a,b) => (b.addedAt||0) - (a.addedAt||0));
  const [typeFilter, setTypeFilter] = useState(collapsible ? null : "all");
  const [sortMode, setSortMode] = useState("date");
  const open = typeFilter !== null;
  const filtered = !open ? [] : completados
    .filter(i => typeFilter === "all" || i.type === typeFilter)
    .sort((a,b) => sortMode === "rating" ? (b.userRating||0)-(a.userRating||0) : sortMode === "title" ? (a.title||"").localeCompare(b.title||"") : (b.addedAt||0)-(a.addedAt||0));
  const muted = darkMode ? "#8b949e" : "#64748b";
  const bd = darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.16)";
  const types = [{ id: "all", label: en ? "All" : "Todos" }, ...MEDIA_TYPES.slice(1).filter(t => completados.some(i => i.type === t.id) || (!collapsible && items.some(i => i.type === t.id)))];
  const countOf = (id) => id === "all" ? completados.length : completados.filter(i => i.type === id).length;
  return (
    <div style={{ padding: collapsible ? 0 : (isMobileDevice ? "16px 12px" : "24px 32px") }}>
      {collapsible && <div style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", fontWeight: 800, color: muted, marginBottom: 10 }}>{en ? "Completed" : "Completos"} · {completados.length}</div>}
      <div style={collapsible ? { display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${isMobileDevice ? 150 : 170}px, 1fr))`, gap: 8, marginBottom: open ? 16 : 0 } : { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: open ? 14 : 0 }}>
        {types.map(t => {
          const on = typeFilter === t.id;
          return (
            <button key={t.id} onClick={() => setTypeFilter(collapsible && on ? null : t.id)} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: collapsible ? "0 12px" : "6px 11px", minHeight: collapsible ? 42 : undefined, borderRadius: 8, border: `1px solid ${on ? accent : bd}`, background: on ? `${accent}22` : "transparent", color: on ? accent : muted, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700 }}>
              {t.id !== "all" && <TypeIcon id={t.id} />}{t.id === "all" ? t.label : mediaLabel(t, lang)}
              {collapsible && <span style={{ marginLeft: "auto", opacity: 0.65, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{countOf(t.id)}</span>}
            </button>
          );
        })}
      </div>
      {open && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <p style={{ fontSize: 13, color: muted, margin: 0 }}>{filtered.length} {en ? "completed" : "completos"}</p>
            <div style={{ display: "flex", gap: 6 }}>
              {[{id:"date",label:en?"Date":"Data"},{id:"title",label:"A–Z"},{id:"rating",label:"★"}].map(s => (
                <button key={s.id} onClick={() => setSortMode(s.id)} style={{ padding: "4px 10px", borderRadius: 6, border: `1px solid ${sortMode===s.id?accent:bd}`, background: sortMode===s.id?`${accent}22`:"transparent", color: sortMode===s.id?accent:muted, cursor: "pointer", fontFamily: "inherit", fontSize: 11, fontWeight: 700 }}>{s.label}</button>
              ))}
            </div>
          </div>
          {filtered.length === 0 ? (
            <p style={{ textAlign: "center", padding: "28px 0", color: muted, fontSize: 14 }}>{typeFilter !== "all" ? (en ? "Nothing completed in this type yet" : "Ainda nada completo neste tipo") : (en ? "No completed items yet" : "Ainda sem itens completos")}</p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${isMobileDevice ? 96 : 110}px, 1fr))`, gap: 10 }}>
              {filtered.map(item => {
                const cover = item.customCover || item.cover || item.thumbnailUrl;
                return (
                  <div key={item.id} onClick={() => onOpen && onOpen(item)} style={{ cursor: "pointer" }}>
                    <div className="ec-card" style={{ aspectRatio: "2/3", borderRadius: 3, overflow: "hidden", background: gradientFor(item.id), position: "relative" }}>
                      {cover && <CoverImg src={cover} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={e => e.currentTarget.style.display="none"} />}
                      {item.userRating > 0 && <div style={{ position: "absolute", bottom: 4, left: 4, background: "rgba(0,0,0,0.85)", borderRadius: 5, padding: "1px 5px", fontSize: 10, color: "#f59e0b", fontWeight: 800 }}>★{item.userRating}</div>}
                    </div>
                    <p style={{ fontSize: 10.5, color: muted, margin: "4px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</p>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
