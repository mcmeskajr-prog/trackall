import { stripLabel } from "../lib/progress";
import { useMemo, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { MEDIA_TYPES, STATUS_OPTIONS, mediaLabel } from "../config/constants";
import { findLibraryEntry } from "../lib/mediaIds";
import { gradientFor } from "../lib/utils";

import { VirtualGrid } from "../components/VirtualGrid";
import { LibGroupedList } from "../components/LibGroupedList";

import { CoverImg } from "../components/CoverImg";
import { LibFilterSheet } from "../components/LibFilterSheet";
import { LibShelves } from "../components/LibShelves";

// ─── Vista da Biblioteca ───
// Estado (filtros, ordenação, modo de vista) vive no TrackAll; items/filteredLib/sortedLib são calculados lá.
export function LibraryView({ view, setView, items, filteredLib, sortedLib, library, activeTab, setActiveTab, filterStatus, setFilterStatus, filterRating = null, setFilterRating, libSearch, setLibSearch, libSort, setLibSort, libViewMode, setLibViewModePersist, searchQuery, doSearch, setSelectedItem, filterMinRating = 0, setFilterMinRating = () => {}, filterGenre = null, setFilterGenre = () => {}, onChangeStatus = () => {}, onAdd = () => {} }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
  const { lang, useT } = useLang();
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Telemóvel: «list» passa a «prateleiras» · PC: «prateleiras» cai em «list»
  const mode = isMobileDevice ? (libViewMode === "list" ? "shelves" : libViewMode === "large" || libViewMode === "medium" ? "grid" : libViewMode) : libViewMode === "large" ? "grid" : libViewMode;
  const activeFilters = (filterStatus !== "all" ? 1 : 0) + (filterMinRating > 0 ? 1 : 0) + (filterGenre ? 1 : 0) + (libSearch.trim() ? 1 : 0) + (filterRating !== null ? 1 : 0);
  const genres = useMemo(() => {
    const c = {};
    items.filter((i) => activeTab === "all" || i.type === activeTab).forEach((i) => (Array.isArray(i.genres) ? i.genres : []).forEach((g) => { c[g] = (c[g] || 0) + 1; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([g]) => g);
  }, [items, activeTab]);
  const clearFilters = () => { setFilterStatus("all"); setFilterMinRating(0); setFilterGenre(null); setLibSearch(""); if (setFilterRating) setFilterRating(null); };
  const addLabel = (() => { const t = MEDIA_TYPES.find((x) => x.id === activeTab); return activeTab === "all" || !t ? (lang === "en" ? "Add" : "Adicionar") : `${lang === "en" ? "Add" : "Adicionar"} ${mediaLabel(t, lang)}`; })();
  return (
    <div style={{ display: view === "library" ? "block" : "none" }}>
        {/* ── LIBRARY ── */}
          <div style={{ padding: isMobileDevice ? "16px 12px" : "24px 28px" }}>

            {(
              <>
                {/* Título: título + Filtros + vistas · separadores de texto */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <h2 style={{ fontSize: isMobileDevice ? 26 : 28, fontWeight: 800 }}>{useT("library")}</h2>
                  <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
                    <button type="button" onClick={() => setFiltersOpen(true)} aria-label={lang === "en" ? "Filters" : "Filtros"} style={{ position: "relative", width: 40, height: 40, borderRadius: 11, border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0"}`, background: activeFilters > 0 ? (darkMode ? "rgba(255,255,255,0.14)" : "#e2e8f0") : (darkMode ? "rgba(255,255,255,0.05)" : "#f8fafc"), color: darkMode ? "#e6edf3" : "#0f172a", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
                      {activeFilters > 0 && <span style={{ position: "absolute", right: -5, top: -5, minWidth: 17, height: 17, borderRadius: 9, background: accent, color: "#fff", fontSize: 10.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px", boxSizing: "border-box" }}>{activeFilters}</span>}
                    </button>
                    <div style={{ display: "flex", gap: 2, padding: 2, borderRadius: 12, border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0"}`, background: darkMode ? "rgba(255,255,255,0.05)" : "#f8fafc" }}>
                      {[
                        { id: "grid", d: <g><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></g> },
                        { id: "medium", pc: true, d: <g><rect x="3" y="4" width="5" height="7" rx=".9" /><rect x="9.5" y="4" width="5" height="7" rx=".9" /><rect x="16" y="4" width="5" height="7" rx=".9" /><rect x="3" y="13" width="5" height="7" rx=".9" /><rect x="9.5" y="13" width="5" height="7" rx=".9" /><rect x="16" y="13" width="5" height="7" rx=".9" /></g> },
                        { id: "compact", d: <g><rect x="3" y="3" width="4.5" height="4.5" rx=".8" /><rect x="9.8" y="3" width="4.5" height="4.5" rx=".8" /><rect x="16.5" y="3" width="4.5" height="4.5" rx=".8" /><rect x="3" y="9.8" width="4.5" height="4.5" rx=".8" /><rect x="9.8" y="9.8" width="4.5" height="4.5" rx=".8" /><rect x="16.5" y="9.8" width="4.5" height="4.5" rx=".8" /><rect x="3" y="16.5" width="4.5" height="4.5" rx=".8" /><rect x="9.8" y="16.5" width="4.5" height="4.5" rx=".8" /><rect x="16.5" y="16.5" width="4.5" height="4.5" rx=".8" /></g> },
                        { id: "shelves", d: <path d="M4 9h16M4 20h16M7 9V4h3v5M12 9V5h3v4M4 20v-3M20 20v-3" /> },
                        { id: "list", pc: true, d: <path d="M4 6h16M4 12h16M4 18h16" /> },
                      ].filter((m) => isMobileDevice ? !m.pc : true).sort((x, y) => isMobileDevice ? 0 : ["grid", "medium", "compact", "list", "shelves"].indexOf(x.id) - ["grid", "medium", "compact", "list", "shelves"].indexOf(y.id)).map((m) => (
                        <button key={m.id} type="button" onClick={() => setLibViewModePersist(m.id)} aria-label={m.id} style={{ width: 34, height: 34, borderRadius: 9, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, background: mode === m.id ? (darkMode ? "rgba(255,255,255,0.14)" : "#e2e8f0") : "transparent", color: mode === m.id ? (darkMode ? "#fff" : "#0f172a") : "#8b949e" }}>
                          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{m.d}</svg>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="sx-tabs" style={{ display: "flex", overflowX: "auto", scrollbarWidth: "none", borderBottom: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0"}`, margin: `10px ${isMobileDevice ? -12 : -28}px 0`, padding: `0 ${isMobileDevice ? 12 : 28}px` }}>
                  {MEDIA_TYPES.map((t) => {
                    const isActive = activeTab === t.id;
                    const count = t.id === "all" ? items.length : items.filter((i) => i.type === t.id).length;
                    if (count === 0 && !isActive) return null;
                    return (
                      <button key={t.id} type="button" onClick={() => { setActiveTab(t.id); setFilterGenre(null); if (view === "search" && searchQuery.trim()) doSearch(searchQuery, t.id); }}
                        style={{ flex: "none", background: "none", border: "none", borderBottom: `2px solid ${isActive ? accent : "transparent"}`, padding: "10px 2px", marginRight: 20, fontFamily: "inherit", fontSize: 14, fontWeight: 800, cursor: "pointer", color: isActive ? (darkMode ? "#fff" : "#0f172a") : "#7d8895", whiteSpace: "nowrap" }}>
                        {mediaLabel(t, lang)}<span style={{ fontWeight: 700, color: "#6b7683", marginLeft: 5, fontSize: 12 }}>{count}</span>
                      </button>
                    );
                  })}
                </div>
                <div style={{ height: 14 }} />
              </>
            )}

            {/* Layout: sidebar desktop / stack mobile */}
            <div className="lib-layout">

              {/* MAIN CONTENT */}
              <div style={{ flex: 1, minWidth: 0 }}>

                {filterRating !== null && setFilterRating && (
                  <button onClick={() => setFilterRating(null)} style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 10, padding: "5px 12px", borderRadius: 8, border: `1px solid ${accent}`, background: `${accent}22`, color: accent, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700 }}>
                    {filterRating === "rated" ? (lang === "en" ? "Rated only" : "Só avaliados") : `★ ${filterRating}`} <span aria-hidden="true">✕</span>
                  </button>
                )}

                {sortedLib.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "60px 0", color: "#484f58" }}>
                    <div style={{ fontSize: 60, marginBottom: 16 }}>📭</div>
                    <p style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "#8b949e" }}>{lang === "en" ? "Nothing here yet" : "Nada aqui ainda"}</p>
                    <p style={{ fontSize: 14, marginBottom: 20 }}>{lang === "en" ? "Use search to add media!" : "Usa a pesquisa para adicionar mídias!"}</p>
                    <button className="btn-accent" style={{ padding: "12px 24px" }} onClick={() => { setView("search"); }}>{useT("search")}</button>
                  </div>
                ) : mode === "shelves" ? (
                  <LibShelves items={sortedLib} library={library} onOpen={setSelectedItem} onChangeStatus={onChangeStatus}
                    onSeeAll={(st) => { setFilterStatus(st); setLibViewModePersist("grid"); }}
                    onSeeType={(t) => { setActiveTab(t); setLibViewModePersist("grid"); }} />
                ) : mode === "list" ? (
                  <LibGroupedList
                    items={sortedLib}
                    library={library}
                   
                   
                    onOpen={setSelectedItem}
                  />
                ) : mode === "compact" ? (
                  <div style={{ display: "grid", gridTemplateColumns: isMobileDevice ? "repeat(4, minmax(0, 1fr))" : "repeat(auto-fill, minmax(90px, 1fr))", gap: isMobileDevice ? 5 : 6 }}>
                    {sortedLib.map(item => {
                      const libItem = findLibraryEntry(library, item.id, item.type)?.item;
                      const coverSrc = libItem?.customCover || item.cover || item.thumbnailUrl;
                      const status = STATUS_OPTIONS.find(s => s.id === libItem?.userStatus);
                      return (
                        <div key={item.id} className="recent-card" onClick={() => setSelectedItem(item)} style={{ cursor: "pointer", position: "relative" }}>
                          <div style={{ width: "100%", aspectRatio: "2/3", borderRadius: 3, overflow: "hidden", position: "relative", background: gradientFor(item.id) }}>
                            {coverSrc && <CoverImg src={coverSrc} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                            {status && status.id !== "completo" && status.id !== filterStatus && (
                              <span style={{ position: "absolute", top: 3, right: 3, minWidth: 16, height: 16, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, background: `${status.color}e6`, color: "white", borderRadius: 2, padding: "0 4px", fontWeight: 700, boxShadow: "0 1px 3px rgba(0,0,0,0.45)" }}>
                                {status.emoji || (status.id === "planejado"
                                  ? <svg width="8" height="10" viewBox="0 0 8 10" fill="currentColor" aria-hidden="true"><path d="M0 0h8v10L4 7.2 0 10z" /></svg>
                                  : <svg width="8" height="9" viewBox="0 0 8 9" fill="currentColor" aria-hidden="true"><path d="M0 0h3v9H0zM5 0h3v9H5z" /></svg>)}
                              </span>
                            )}
                            {stripLabel(libItem) && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "12px 4px 3px", background: "linear-gradient(transparent, rgba(0,0,0,0.78))", fontSize: 9.5, fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>{stripLabel(libItem)}</div>}
                            <div className="recent-hover-overlay no-tc" style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)", opacity: 0, transition: "opacity 0.2s", display: "flex", alignItems: "flex-end", padding: "20px 5px 5px" }}>
                              <p style={{ fontSize: 9, color: "white", fontWeight: 700, lineHeight: 1.2, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{item.title}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <VirtualGrid
                    key={`${filterStatus}-${activeTab}-${libSort}-${mode}-${filterRating}-${filterMinRating}-${filterGenre}`}
                    items={sortedLib}
                    library={library}
                    onOpen={setSelectedItem}
                    accent={accent}
                    columns={typeof window !== 'undefined' && window.innerWidth < 480 ? 3 : 5}
                    size={mode === "large" ? "large" : mode === "medium" ? "medium" : "normal"}
                    hideInfo={false}
                    hideStatusId={filterStatus !== "all" ? filterStatus : undefined}
                    info="titleYear"
                    infoSize={isMobileDevice || mode === "medium" ? "sm" : undefined}
                    showStrip
                  />
                )}
                {isMobileDevice && sortedLib.length > 0 && mode !== "shelves" && (
                  <button type="button" onClick={() => onAdd(activeTab)} style={{ marginTop: 10, width: mode === "compact" ? "calc(25% - 4px)" : "calc(33.3% - 7px)", aspectRatio: "2/3", borderRadius: 3, border: `1.5px dashed ${darkMode ? "rgba(255,255,255,0.22)" : "#cbd5e1"}`, background: "transparent", color: "#8b949e", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, padding: 6, textAlign: "center" }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                    {addLabel}
                  </button>
                )}
              </div>
            </div>
          </div>

          {filtersOpen && (
            <LibFilterSheet onClose={() => setFiltersOpen(false)} count={filteredLib.length} onClear={clearFilters} activeCount={activeFilters}
              filterStatus={filterStatus} setFilterStatus={setFilterStatus} libSort={libSort} setLibSort={setLibSort}
              filterMinRating={filterMinRating} setFilterMinRating={setFilterMinRating} filterGenre={filterGenre} setFilterGenre={setFilterGenre}
              libSearch={libSearch} setLibSearch={setLibSearch} genres={genres} />
          )}
    </div>
  );
}
