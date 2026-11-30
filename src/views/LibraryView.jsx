import { useMemo, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { MEDIA_TYPES, STATUS_OPTIONS, mediaLabel, statusLabel } from "../config/constants";
import { findLibraryEntry } from "../lib/mediaIds";
import { gradientFor } from "../lib/utils";
import { MediaCard } from "../components/MediaCard";
import { VirtualGrid } from "../components/VirtualGrid";
import { LibGroupedList } from "../components/LibGroupedList";
import { TypeIcon } from "../components/TypeIcon";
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
  const mode = isMobileDevice ? (libViewMode === "list" ? "shelves" : libViewMode === "large" ? "grid" : libViewMode) : (libViewMode === "shelves" ? "list" : libViewMode);
  const activeFilters = (filterStatus !== "all" ? 1 : 0) + (filterMinRating > 0 ? 1 : 0) + (filterGenre ? 1 : 0) + (libSearch.trim() ? 1 : 0) + (filterRating !== null ? 1 : 0);
  const genres = useMemo(() => {
    if (!isMobileDevice) return [];
    const c = {};
    items.filter((i) => activeTab === "all" || i.type === activeTab).forEach((i) => (Array.isArray(i.genres) ? i.genres : []).forEach((g) => { c[g] = (c[g] || 0) + 1; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([g]) => g);
  }, [items, activeTab, isMobileDevice]);
  const clearFilters = () => { setFilterStatus("all"); setFilterMinRating(0); setFilterGenre(null); setLibSearch(""); if (setFilterRating) setFilterRating(null); };
  const addLabel = (() => { const t = MEDIA_TYPES.find((x) => x.id === activeTab); return activeTab === "all" || !t ? (lang === "en" ? "Add" : "Adicionar") : `${lang === "en" ? "Add" : "Adicionar"} ${mediaLabel(t, lang)}`; })();
  return (
    <div style={{ display: view === "library" ? "block" : "none" }}>
        {/* ── LIBRARY ── */}
          <div style={{ padding: isMobileDevice ? "16px 12px" : "24px 28px" }}>

            {isMobileDevice ? (
              <>
                {/* Telemóvel: título + Filtros + vistas · separadores de texto */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <h2 style={{ fontSize: 26, fontWeight: 800 }}>{useT("library")}</h2>
                  <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
                    <button type="button" onClick={() => setFiltersOpen(true)} aria-label={lang === "en" ? "Filters" : "Filtros"} style={{ position: "relative", width: 40, height: 40, borderRadius: 11, border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0"}`, background: activeFilters > 0 ? (darkMode ? "rgba(255,255,255,0.14)" : "#e2e8f0") : (darkMode ? "rgba(255,255,255,0.05)" : "#f8fafc"), color: darkMode ? "#e6edf3" : "#0f172a", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
                      {activeFilters > 0 && <span style={{ position: "absolute", right: -5, top: -5, minWidth: 17, height: 17, borderRadius: 9, background: accent, color: "#fff", fontSize: 10.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px", boxSizing: "border-box" }}>{activeFilters}</span>}
                    </button>
                    <div style={{ display: "flex", gap: 2, padding: 2, borderRadius: 12, border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0"}`, background: darkMode ? "rgba(255,255,255,0.05)" : "#f8fafc" }}>
                      {[
                        { id: "grid", d: <g><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></g> },
                        { id: "compact", d: <g><rect x="3" y="3" width="4.5" height="4.5" rx=".8" /><rect x="9.8" y="3" width="4.5" height="4.5" rx=".8" /><rect x="16.5" y="3" width="4.5" height="4.5" rx=".8" /><rect x="3" y="9.8" width="4.5" height="4.5" rx=".8" /><rect x="9.8" y="9.8" width="4.5" height="4.5" rx=".8" /><rect x="16.5" y="9.8" width="4.5" height="4.5" rx=".8" /><rect x="3" y="16.5" width="4.5" height="4.5" rx=".8" /><rect x="9.8" y="16.5" width="4.5" height="4.5" rx=".8" /><rect x="16.5" y="16.5" width="4.5" height="4.5" rx=".8" /></g> },
                        { id: "shelves", d: <path d="M4 9h16M4 20h16M7 9V4h3v5M12 9V5h3v4M4 20v-3M20 20v-3" /> },
                      ].map((m) => (
                        <button key={m.id} type="button" onClick={() => setLibViewModePersist(m.id)} aria-label={m.id} style={{ width: 34, height: 34, borderRadius: 9, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, background: mode === m.id ? (darkMode ? "rgba(255,255,255,0.14)" : "#e2e8f0") : "transparent", color: mode === m.id ? (darkMode ? "#fff" : "#0f172a") : "#8b949e" }}>
                          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{m.d}</svg>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="sx-tabs" style={{ display: "flex", overflowX: "auto", scrollbarWidth: "none", borderBottom: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0"}`, margin: "10px -12px 0", padding: "0 12px" }}>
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
            ) : (
              <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <h2 style={{ fontSize: 22, fontWeight: 900 }}>{useT("library")}</h2>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {/* Search input */}
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", color: "#484f58", fontSize: 12, pointerEvents: "none", zIndex: 1 }}>🔍</span>
                  <input
                    className="glass-ctl"
                    value={libSearch}
                    onChange={e => setLibSearch(e.target.value)}
                    placeholder={useT("filterPlaceholder")}
                    style={{ padding: "6px 10px 6px 28px", fontSize: 13, width: isMobileDevice ? 110 : 160, borderRadius: 8 }}
                  />
                  {libSearch && <button onClick={() => setLibSearch("")} style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "#484f58", cursor: "pointer", fontSize: 14, lineHeight: 1 }}>✕</button>}
                </div>
                {/* Type counters — PC only */}
                {!isMobileDevice && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, overflowX: "auto", scrollbarWidth: "none", flex: 1, minWidth: 0 }}>
                    {MEDIA_TYPES.slice(1).filter(t => filteredLib.some(i => i.type === t.id)).map(t => (
                      <span key={t.id} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 2 }}>
                        <span style={{ fontSize: 13 }}><TypeIcon id={t.id} /></span>
                        <span style={{ color: darkMode ? "#8b949e" : "#64748b", fontWeight: 700, fontSize: 11 }}>{filteredLib.filter(i => i.type === t.id).length}</span>
                      </span>
                    ))}
                    <span style={{ flexShrink: 0, color: darkMode ? "#484f58" : "#94a3b8", fontSize: 11, marginLeft: 2 }}>· {filteredLib.length}</span>
                  </div>
                )}
                <div className="glass-ctl" style={{ display: "flex", borderRadius: 8, padding: 2 }}>
                  {[{id:"grid",icon:"▦"}, ...(isMobileDevice ? [] : [{id:"large",icon:"◻"}]), {id:"list",icon:"☰"}, {id:"compact",icon:isMobileDevice ? "▩" : "⊟"}].map(m => (
                    <button key={m.id} onClick={() => setLibViewModePersist(m.id)} title={m.id === "compact" ? (isMobileDevice ? "4 colunas" : "Compacto") : m.id === "large" ? "Grande" : undefined} style={{ width: 28, height: 26, borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 14, background: mode === m.id ? (darkMode ? "#30363d" : "#fff") : "transparent", color: mode === m.id ? accent : "#8b949e", transition: "all 0.15s" }}>{m.icon}</button>
                  ))}
                </div>
              </div>
            </div>

            <div className="tabs-scroll tabs-compact" style={{ marginBottom: 14 }}>
              {MEDIA_TYPES.map((t) => {
                const isActive = activeTab === t.id;
                const count = t.id === "all" ? items.length : items.filter((i) => i.type === t.id).length;
                return (
                  <button key={t.id} title={mediaLabel(t, lang)} className={`tab-btn${isActive ? " active" : ""}${count === 0 && !isActive ? " empty" : ""}`} onClick={() => {
                      setActiveTab(t.id);
                      if (view === "search" && searchQuery.trim()) doSearch(searchQuery, t.id);
                    }}>
                    <TypeIcon id={t.id} /> <span className="tab-label">{mediaLabel(t, lang)}</span>
                    <span style={{ background: isActive ? "rgba(255,255,255,0.25)" : (darkMode ? "#30363d" : "#e2e8f0"), color: isActive ? "white" : "#8b949e", borderRadius: 8, padding: "1px 6px", fontSize: 10, fontWeight: 700 }}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

              </>
            )}

            {/* Layout: sidebar desktop / stack mobile */}
            <div className="lib-layout">

              {/* SIDEBAR — desktop only */}
              <aside className="lib-sidebar">
                <p style={{ fontSize: 11, fontWeight: 800, color: "#484f58", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>{useT("status")}</p>
                {[{ id: "all", emoji: "▤", label: "Todos", color: accent }, ...STATUS_OPTIONS].map((s) => (
                  <button key={s.id} onClick={() => setFilterStatus(s.id)} style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 10px", borderRadius: 8, border: "none", textAlign: "left",
                    background: filterStatus === s.id ? `${s.color}18` : "transparent",
                    color: filterStatus === s.id ? s.color : "#8b949e",
                    borderLeft: filterStatus === s.id ? `3px solid ${s.color}` : "3px solid transparent",
                    cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: filterStatus === s.id ? 700 : 500,
                    marginBottom: 2,
                  }}>
                    <span>{s.emoji}</span> {s.id === "all" ? useT("all") : statusLabel(s, lang)}
                    <span style={{ marginLeft: "auto", fontSize: 11, color: filterStatus === s.id ? s.color : "#484f58" }}>
                      {s.id === "all" ? filteredLib.length : items.filter(i => i.userStatus === s.id && (activeTab === "all" || i.type === activeTab)).length}
                    </span>
                  </button>
                ))}
                <div style={{ height: 1, background: "#21262d", margin: "12px 0" }} />
                <p style={{ fontSize: 11, fontWeight: 800, color: "#484f58", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>{lang === "en" ? "Sort" : "Ordenar"}</p>
                {[{id:"date",label: lang === "en" ? "Date" : "Data"},{id:"title",label:"A–Z"},{id:"rating",label:"★ Rating"}].map(s => (
                  <button key={s.id} onClick={() => setLibSort(s.id)} style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 10px", borderRadius: 8, border: "none", textAlign: "left",
                    background: libSort === s.id ? `${accent}18` : "transparent",
                    color: libSort === s.id ? accent : "#8b949e",
                    borderLeft: libSort === s.id ? `3px solid ${accent}` : "3px solid transparent",
                    cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: libSort === s.id ? 700 : 500,
                    marginBottom: 2,
                  }}>
                    {s.label}
                  </button>
                ))}
              </aside>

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
                    onSeeAll={(st) => { setFilterStatus(st); setLibViewModePersist("grid"); }} />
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
                            {status && !(filterStatus === "completo" && status.id === "completo") && <span style={{ position: "absolute", top: 3, right: 3, fontSize: 9, background: `${status.color}cc`, color: "white", borderRadius: 2, padding: "1px 4px", fontWeight: 700 }}>{status.emoji}</span>}
                            {libItem?.userRating > 0 && <span style={{ position: "absolute", bottom: 3, left: 3, fontSize: 9, background: "rgba(0,0,0,0.85)", color: "#f59e0b", borderRadius: 2, padding: "1px 4px", fontWeight: 700 }}>★{libItem.userRating}</span>}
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
                    size={mode === "large" ? "large" : "normal"}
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

          {isMobileDevice && filtersOpen && (
            <LibFilterSheet onClose={() => setFiltersOpen(false)} count={filteredLib.length} onClear={clearFilters} activeCount={activeFilters}
              filterStatus={filterStatus} setFilterStatus={setFilterStatus} libSort={libSort} setLibSort={setLibSort}
              filterMinRating={filterMinRating} setFilterMinRating={setFilterMinRating} filterGenre={filterGenre} setFilterGenre={setFilterGenre}
              libSearch={libSearch} setLibSearch={setLibSearch} genres={genres} />
          )}
    </div>
  );
}
