// Folha do log rápido (botão +). Antes inline no App.jsx.
import { useEffect } from 'react';
import { MEDIA_TYPES, mediaLabel } from '../config/constants';
import { TypeIcon } from "./TypeIcon";
import { gradientFor } from '../lib/utils';
import { findLibraryEntry } from '../lib/mediaIds';

export function LogSheet({ setLogOpen, setLogQuery, setLogResults, isMobileDevice, darkMode, accent, lang, setQuickSearchType, quickSearchType, useT, logInputRef, logQuery, logSearching, logResults, setLogPendingItem, library, saveLog }) {
  // Esc fecha a folha (só existe montada enquanto está aberta)
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { setLogOpen(false); setLogQuery(""); setLogResults([]); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setLogOpen, setLogQuery, setLogResults]);

  return (
    <>
      <div onClick={() => { setLogOpen(false); setLogQuery(""); setLogResults([]); }} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: isMobileDevice ? 39 : 90 }} />
      <div style={{ position: "fixed", bottom: isMobileDevice ? 0 : "auto", top: isMobileDevice ? "auto" : "50%", left: isMobileDevice ? 0 : "50%", right: isMobileDevice ? 0 : "auto", transform: isMobileDevice ? "none" : "translate(-50%, -50%)", width: isMobileDevice ? "auto" : 480, zIndex: isMobileDevice ? 40 : 100, background: darkMode ? `radial-gradient(circle at 85% 0%, ${accent}1f, transparent 45%), #0e1014` : "#ffffff", borderRadius: isMobileDevice ? "24px 24px 0 0" : 24, border: `1px solid ${darkMode ? "rgba(255,255,255,0.12)" : "#e2e8f0"}`, borderBottom: isMobileDevice ? "none" : undefined, padding: isMobileDevice ? "12px 16px calc(84px + env(safe-area-inset-bottom))" : "20px 20px 14px", boxShadow: "0 30px 80px rgba(0,0,0,0.6)", maxHeight: "70vh", overflowY: "auto" }}>
        {/* Handle */}
        {isMobileDevice && <div style={{ width: 36, height: 4, background: "rgba(255,255,255,0.18)", borderRadius: 99, margin: "0 auto 14px" }} />}
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "#8b949e", marginBottom: 12 }}>{lang === "en" ? "Quick log" : "Log rápido"}</div>
        {/* Type filter pills */}
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8, scrollbarWidth: "none", marginBottom: 10 }}>
          {[{ id: null, icon: "🔍", label: "Todos" }, ...MEDIA_TYPES.filter(t => t.id !== "all")].map(t => (
            <button key={t.id || "all"} onClick={() => setQuickSearchType(t.id)} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 4, padding: "7px 13px", borderRadius: 8, background: quickSearchType === t.id ? `${accent}26` : "transparent", border: `1px solid ${quickSearchType === t.id ? accent : (darkMode ? "rgba(255,255,255,0.12)" : "#e2e8f0")}`, color: quickSearchType === t.id ? (darkMode ? "#fca5a5" : accent) : (darkMode ? "#aab4c0" : "#64748b"), cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 600, WebkitTapHighlightColor: "transparent" }}>
              <span><TypeIcon id={t.id} /></span> {mediaLabel(t, lang) || useT("all")}
            </button>
          ))}
        </div>
        <div style={{ position: "relative" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={darkMode ? "#6e7681" : "#94a3b8"} strokeWidth="2" strokeLinecap="round" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input ref={logInputRef} type="search" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" name="trackall-quick-search" data-form-type="other" data-lpignore="true" value={logQuery} onChange={e => setLogQuery(e.target.value)}
            placeholder={quickSearchType ? `${lang === "en" ? "Search" : "Pesquisar"} ${(() => { const m = MEDIA_TYPES.find(t => t.id === quickSearchType); return m ? mediaLabel(m, lang) : ""; })()}...` : (lang === "en" ? "Search any title..." : "Pesquisar qualquer título...")}
            style={{ width: "100%", padding: "14px 16px 14px 42px", borderRadius: 14, background: darkMode ? "rgba(255,255,255,0.05)" : "#f8fafc", border: `1px solid ${darkMode ? "rgba(255,255,255,0.12)" : "#e2e8f0"}`, color: darkMode ? "#e6edf3" : "#0d1117", fontFamily: "inherit", fontSize: 15, outline: "none", boxSizing: "border-box", transition: "border-color 0.15s, box-shadow 0.15s" }}
            onFocus={e => { e.currentTarget.style.borderColor = accent; e.currentTarget.style.boxShadow = `0 0 0 3px ${accent}26`; }}
            onBlur={e => { e.currentTarget.style.borderColor = darkMode ? "rgba(255,255,255,0.12)" : "#e2e8f0"; e.currentTarget.style.boxShadow = "none"; }} />
        </div>
        {logSearching && <p style={{ fontSize: 12, color: "#484f58", marginTop: 10 }}>{useT("searching")}</p>}
        {!logQuery && !logSearching && (
          <p style={{ fontSize: 12, color: "#6e7681", marginTop: 12, textAlign: "center" }}>{lang === "en" ? "Type to search · tap to log, or Complete for a quick one" : "Escreve para pesquisar · toca para registar, ou Concluir para um toque"}</p>
        )}
        {logResults.length > 0 && (
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
            {logResults.map(item => (
              <div key={item.id} onClick={() => {
                // abre o ecrã «Registar» (nada é gravado até carregar em Guardar)
                setLogOpen(false); setLogQuery(""); setLogResults([]); setLogPendingItem(item);
              }} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 2px", borderBottom: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0"}`, cursor: "pointer" }}>
                {(item.cover || item.thumbnailUrl)
                  ? <img src={item.cover || item.thumbnailUrl} alt="" style={{ width: 36, height: 50, objectFit: "cover", borderRadius: 3, flexShrink: 0 }} />
                  : <div style={{ width: 36, height: 50, borderRadius: 3, background: gradientFor(item.id), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}><TypeIcon id={item.type} /></div>
                }
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 14, fontWeight: 700, color: darkMode ? "#e6edf3" : "#0d1117", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</p>
                  <p style={{ fontSize: 11, color: "#8b949e", marginTop: 2 }}>{MEDIA_TYPES.find(t => t.id === item.type)? mediaLabel(MEDIA_TYPES.find(t=>t.id===item.type), lang) : ''}{item.year ? ` · ${item.year}` : ""}</p>
                </div>
                {(() => {
                  const ex = findLibraryEntry(library, item.id, item.type)?.item;
                  if (ex?.userStatus === "completo") return <span style={{ fontSize: 12, color: "#8b949e", fontWeight: 700, flexShrink: 0 }}>{lang === "en" ? "Logged" : "Registado"}</span>;
                  return <button type="button" onClick={(e) => { e.stopPropagation(); setLogOpen(false); setLogQuery(""); setLogResults([]); saveLog(item, { status: "completo", rating: 0, at: Date.now(), note: "", again: false }); }}
                    style={{ flexShrink: 0, padding: "7px 12px", borderRadius: 6, background: "transparent", border: `1px solid ${darkMode ? "rgba(255,255,255,0.18)" : "#cbd5e1"}`, color: darkMode ? "#e6edf3" : "#0f172a", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}>{lang === "en" ? "Complete" : "Concluir"}</button>;
                })()}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
