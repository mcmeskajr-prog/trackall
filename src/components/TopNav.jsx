// Barra de topo (antes inline no App.jsx).
import { TopSearchInput } from './TopSearchInput';

export function TopNav({ navScrolled, activeDarkMode, activeBgColor, activeBgImage, isMobileDevice, view, profile, mobileSearchOpen, setView, accent, goTab, lang, setMobileSearchOpen, searchQuery, setSearchQuery, doSearch, activeTab }) {
  return (
  <nav className="top-nav-bar" style={{ background: navScrolled ? (activeDarkMode ? `color-mix(in srgb, ${activeBgColor} ${activeBgImage ? 55 : 90}%, transparent)` : `rgba(255,255,255,${activeBgImage ? 0.7 : 0.92})`) : "transparent", backdropFilter: navScrolled && activeBgImage ? "blur(16px)" : "none", WebkitBackdropFilter: navScrolled && activeBgImage ? "blur(16px)" : "none", borderBottom: `1px solid ${navScrolled ? (activeDarkMode ? "rgba(255,255,255,0.05)" : "#e2e8f0") : "transparent"}`, padding: "0 16px", display: "flex", alignItems: "center", gap: 12, height: 56, position: "sticky", top: 0, zIndex: 40, ...(isMobileDevice && view === "profile" && profile?.banner && !profile?.hideBannerMobile ? { display: "none" } : {}) }}>
    {!(isMobileDevice && mobileSearchOpen) && (
      <button onClick={() => setView("home")} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 34, height: 34, background: `linear-gradient(135deg, ${accent}, ${accent}99)`, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 900, color: "white" }}>T</div>
        <span style={{ fontSize: 18, fontWeight: 900, color: activeDarkMode ? "#e6edf3" : "#0d1117", letterSpacing: "-0.5px" }}>TrackAll</span>
      </button>
    )}

    {isMobileDevice && !mobileSearchOpen ? (
      <>
        <div style={{ flex: 1 }} />
        <button onClick={() => goTab("explore")} aria-label={lang === "en" ? "Explore" : "Explorar"}
          style={{ width: 38, height: 38, borderRadius: 12, border: `1px solid ${view === "explore" ? accent : (activeDarkMode ? "rgba(255,255,255,0.10)" : "#e2e8f0")}`, background: activeDarkMode ? "rgba(255,255,255,0.04)" : "transparent", color: view === "explore" ? accent : (activeDarkMode ? "#aab4c0" : "#475569"), display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", marginRight: -4, flex: "none" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>
        </button>
        <button onClick={() => setMobileSearchOpen(true)} aria-label={lang === "en" ? "Search" : "Pesquisar"}
          style={{ width: 38, height: 38, borderRadius: 12, border: `1px solid ${activeDarkMode ? "rgba(255,255,255,0.10)" : "#e2e8f0"}`, background: activeDarkMode ? "rgba(255,255,255,0.04)" : "transparent", color: activeDarkMode ? "#c9d1d9" : "#334155", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
      </>
    ) : (
    <div style={{ flex: 1 }}>
      <div style={{ position: "relative" }}>
        <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#484f58", fontSize: 14, display: "flex" }}>
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.5"/><line x1="10.5" y1="10.5" x2="14" y2="14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
        </span>
        <TopSearchInput
          value={searchQuery}
          onValue={setSearchQuery}
          autoFocus={isMobileDevice && mobileSearchOpen}
          onSubmit={(q) => { doSearch(q, activeTab); setMobileSearchOpen(false); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }}
          onEscape={() => setMobileSearchOpen(false)}
          placeholder={lang === "en" ? "Search..." : "Pesquisar..."}
          style={{ width: "100%", padding: "9px 36px 9px 36px", fontSize: 13 }}
        />
        {searchQuery && (
          <span
            onClick={() => { doSearch(searchQuery, activeTab); setMobileSearchOpen(false); }}
            style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", cursor: "pointer", color: "#8b949e", fontSize: 16, padding: "2px 6px", borderRadius: 6, background: "#21262d" }}
          >⏎</span>
        )}
      </div>
    </div>
    )}
    {isMobileDevice && mobileSearchOpen && (
      <button onClick={() => setMobileSearchOpen(false)} style={{ background: "none", border: "none", color: activeDarkMode ? "#aab4c0" : "#475569", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", padding: "6px 2px" }}>{lang === "en" ? "Cancel" : "Cancelar"}</button>
    )}

    {/* Avatar */}
    {!(isMobileDevice && mobileSearchOpen) && (<button onClick={() => setView("profile")} style={{ background: "none", border: "none", cursor: "pointer" }}>
      <div style={{ width: 34, height: 34, borderRadius: 999, overflow: "hidden", background: `linear-gradient(135deg, ${accent}, ${accent}66)`, border: `2px solid ${view === "profile" ? accent : "transparent"}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {profile.avatar
          ? <img src={profile.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 16 }}>👤</span>}
      </div>
    </button>)}
  </nav>
  );
}
