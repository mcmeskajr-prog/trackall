// Barra inferior do telemóvel (antes inline no App.jsx).


export function BottomNav({ useT, view, goTab, accent, setLogOpen, logOpen, lang }) {
  return (
    <nav className="bottom-nav">
      {[
        { id: "home", icon: "⌂", label: useT("home") },
        { id: "library", icon: "▤", label: useT("library") },
      ].map((n) => (
        <button key={n.id} className={`nav-btn${view === n.id ? " active" : ""}`} onClick={() => goTab(n.id)} style={{ color: view === n.id ? accent : undefined }}>
          <span style={{ fontSize: 22 }}>{n.icon}</span>
          {n.label}
        </button>
      ))}

      {/* Botão + central flutuante */}
      <button className="nav-center-btn" onClick={() => { setLogOpen(v => !v); goTab("home"); }}>
        <div style={{
          width: 46, height: 46,
          borderRadius: 13,
          background: accent,
          display: "flex", alignItems: "center", justifyContent: "center",
          transform: logOpen ? "rotate(45deg)" : "rotate(0deg)",
          transition: "transform 0.2s ease",
        }}>
          <span style={{ fontSize: 28, color: "white", lineHeight: 1, fontWeight: 300, marginTop: -2 }}>+</span>
        </div>
      </button>

      <button className={`nav-btn${view === "friends" ? " active" : ""}`} onClick={() => goTab("friends")} style={{ color: view === "friends" ? accent : undefined }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ display: "block" }}>
          <circle cx="9" cy="7" r="3.5" fill={view === "friends" ? accent : "#8b949e"} />
          <circle cx="17" cy="8" r="2.8" fill={view === "friends" ? accent : "#8b949e"} opacity="0.7" />
          <path d="M2 19c0-3.3 3.1-6 7-6s7 2.7 7 6" stroke={view === "friends" ? accent : "#8b949e"} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M17 13c2.2 0.4 4 2.2 4 4.5" stroke={view === "friends" ? accent : "#8b949e"} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
        </svg>
        {useT("friends")}
      </button>
      <button className={`nav-btn${view === "profile" ? " active" : ""}`} onClick={() => goTab("profile")} style={{ color: view === "profile" ? accent : undefined }}>
        <span style={{ fontSize: 22 }}>◉</span>
        {lang === "en" ? "Profile" : "Perfil"}
      </button>
    </nav>
  );
}
