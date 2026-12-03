// Barra lateral do PC (antes inline no App.jsx).
import { SidebarSearch } from './SidebarSearch';
import { MEDIA_TYPES, mediaLabel } from '../config/constants';
import { TypeIcon } from './TypeIcon';

export function DesktopSidebar({ library, useT, lang, sbMode, sbDark, accent, view, goTab, activeTab, doSearch, setSearchQuery, setView, setLogOpen, setActiveTab, profile }) {
  const libByType = Object.values(library);
  const navItems = [
    { id: "home", icon: "⌂", label: useT("home") },
    { id: "library", icon: "▤", label: useT("library") },
    { id: "explore", icon: "✦", label: lang === "en" ? "Explore" : "Explorar" },
    { id: "profile", icon: "◉", label: useT("profile") },
  ];
  return (
    <aside className={`desktop-sidebar sb-${sbMode}`}>
      {/* Logo */}
      <div style={{ padding: "20px 16px 12px", borderBottom: `1px solid ${sbDark ? "#21262d" : "#e2e8f0"}`, marginBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, background: `linear-gradient(135deg, ${accent}, ${accent}99)`, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 900, color: "white", flexShrink: 0 }}>T</div>
          <span style={{ fontSize: 20, fontWeight: 900, color: sbDark ? "#e6edf3" : "#0d1117", letterSpacing: "-0.5px" }}>TrackAll</span>
        </div>
      </div>

      {/* Nav principal */}
      <div style={{ padding: "4px 0" }}>
        {navItems.map((n) => (
          <button key={n.id} className={`ds-nav-btn${view === n.id ? " active" : ""}`}
            onClick={() => goTab(n.id)}
            style={view === n.id ? { background: `${accent}1a`, color: accent } : {}}>
            <span className="ds-icon" style={view === n.id ? { color: accent } : {}}>{n.icon}</span>
            {n.label}
          </button>
        ))}
        {/* Amigos */}
        <button className={`ds-nav-btn${view === "friends" ? " active" : ""}`}
          onClick={() => goTab("friends")}
          style={view === "friends" ? { background: `${accent}1a`, color: accent } : {}}>
          <span className="ds-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="9" cy="7" r="3.5" fill={view === "friends" ? accent : (sbDark ? "#8b949e" : "#64748b")} />
              <circle cx="17" cy="8" r="2.8" fill={view === "friends" ? accent : (sbDark ? "#8b949e" : "#64748b")} opacity="0.7" />
              <path d="M2 19c0-3.3 3.1-6 7-6s7 2.7 7 6" stroke={view === "friends" ? accent : (sbDark ? "#8b949e" : "#64748b")} strokeWidth="1.8" fill="none" strokeLinecap="round" />
              <path d="M17 13c2.2 0.4 4 2.2 4 4.5" stroke={view === "friends" ? accent : (sbDark ? "#8b949e" : "#64748b")} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
            </svg>
          </span>
          {useT("friends")}
        </button>
        <SidebarSearch accent={accent} darkMode={sbDark} activeTab={activeTab} doSearch={doSearch} setSearchQuery={setSearchQuery} setView={setView} useT={useT} />
      </div>

      {/* Botão + Log Rápido */}
      <div style={{ padding: "8px 8px 4px" }}>
        <button onClick={() => { setLogOpen(v => !v); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", borderRadius: 10, border: `1px solid ${accent}44`, background: `${accent}12`, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: accent, transition: "all 0.15s" }}
          onMouseEnter={e => { e.currentTarget.style.background = `${accent}22`; }}
          onMouseLeave={e => { e.currentTarget.style.background = `${accent}12`; }}>
          <span style={{ fontSize: 18 }}>+</span> {useT("quickLog")}
        </button>
      </div>

      {/* Biblioteca por tipo */}
      {libByType.length > 0 && (
        <>
          <p className="ds-section" style={{ marginTop: 6, paddingBottom: 6 }}>{useT("library")}</p>
          {MEDIA_TYPES.slice(1).filter(t => libByType.some(i => i.type === t.id)).map((t, tIdx) => {
            const cnt = libByType.filter(i => i.type === t.id).length;
            const isActive = view === "library" && activeTab === t.id;
                    
            return (
              <div key={t.id} className="ds-type-item" onClick={() => { setView("library"); setActiveTab(t.id); }}
                style={{ background: isActive ? `${accent}18` : undefined, borderRadius: 8, color: isActive ? accent : (sbDark ? "#8b949e" : "#64748b") }}>
                <span style={{ display: "flex", alignItems: "center", width: 18, flexShrink: 0, color: isActive ? accent : (sbDark ? "#8b949e" : "#64748b") }}><TypeIcon id={t.id} size={16} /></span>
                <span style={{ flex: 1, color: isActive ? accent : (sbDark ? "#c9d1d9" : "#374151"), fontWeight: isActive ? 700 : 500, fontSize: 13 }}>{mediaLabel(t, lang)}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: isActive ? accent : "#484f58" }}>{cnt}</span>
              </div>
            );
          })}
          <div style={{ height: 12 }} />
        </>
      )}

      {/* Avatar + nome em baixo */}
      <div style={{ marginTop: "auto", padding: "14px 12px 16px", borderTop: `1px solid ${sbDark ? "#21262d" : "#e2e8f0"}` }}>
        <div onClick={() => setView("profile")} role="button" tabIndex={0} onKeyDown={e => { if (e.key === "Enter") setView("profile"); }}
          style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer", padding: 10, borderRadius: 4, border: `1px solid ${view === "profile" ? accent + "88" : (sbDark ? "#21262d" : "#e2e8f0")}`, background: view === "profile" ? `${accent}14` : "transparent", transition: "background 0.15s, border-color 0.15s" }}
          onMouseEnter={e => { e.currentTarget.style.background = `${accent}14`; e.currentTarget.style.borderColor = `${accent}66`; }}
          onMouseLeave={e => { e.currentTarget.style.background = view === "profile" ? `${accent}14` : "transparent"; e.currentTarget.style.borderColor = view === "profile" ? `${accent}88` : (sbDark ? "#21262d" : "#e2e8f0"); }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", overflow: "hidden", background: `linear-gradient(135deg, ${accent}, ${accent}66)`, border: `2px solid ${accent}`, boxShadow: `0 0 0 3px ${accent}26`, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {profile.avatar ? <img src={profile.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 22 }}>👤</span>}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p style={{ fontSize: 15, fontWeight: 800, color: sbDark ? "#e6edf3" : "#0d1117", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{profile.name || (lang === "en" ? "User" : "Utilizador")}</p>
            <p style={{ fontSize: 11.5, color: "#8b949e", marginTop: 1 }}>{Object.keys(library).length} {useT("inLibraryCount")}</p>
          </div>
          <span style={{ color: sbDark ? "#484f58" : "#94a3b8", fontSize: 16 }}>›</span>
        </div>
      </div>
    </aside>
  );
}
