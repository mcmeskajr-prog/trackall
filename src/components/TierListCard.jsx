import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { gradientFor } from "../lib/utils";
import { TIER_LEVELS } from "../config/constants";

// Cartão da galeria: mosaico com os melhores itens + título, autor, itens e gostos
export function TierListCard({ tl, onOpen, onLike, liked, currentUserId, onDelete }) {
  const { accent, darkMode: pageDark, panelDark, panelBg, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const darkMode = panelBg ? (panelDark ?? pageDark) : pageDark;
  const all = TIER_LEVELS.flatMap(t => (tl.tiers[t.id] || []).map(i => ({ ...i, _tier: t })));
  const RH = isMobileDevice ? 38 : 44; // altura de cada linha de tier
  const author = tl.profiles ? (tl.profiles.username || tl.profiles.name) : null;
  const glass = darkMode ? "linear-gradient(160deg, rgba(255,255,255,0.07), rgba(255,255,255,0.015)), rgba(12,14,18,0.6)" : "rgba(255,255,255,0.85)";
  const border = darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0";

  return (
    <div onClick={() => onOpen(tl)} style={{ background: panelBg || glass, backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", border: `1px solid ${border}`, borderRadius: 12, overflow: "hidden", cursor: "pointer", display: "flex", flexDirection: "column", transition: "transform 0.15s, border-color 0.15s" }}
      onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.borderColor = `${accent}88`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = "none"; e.currentTarget.style.borderColor = border; }}>
      <style>{`
        .tlc-c { transition: filter .16s ease; }
        .tlc-row > .tlc-c { flex: 1 1 0; min-width: 7px; max-width: var(--tw); overflow: hidden; }
        .tlc-row > .tlc-c:last-child { flex: 0 0 var(--tw); }
        .tlc-c img { width: var(--tw); height: 100%; object-fit: cover; display: block; }
        @media (hover:hover) { .tlc-wrap:hover .tlc-c:not(:hover) { filter: brightness(.6); } }
      `}</style>
      {/* Uma linha por tier, com as capas encostadas (em leque quando são muitas): nunca corta nada */}
      <div className="tlc-wrap" style={{ display: "flex", flexDirection: "column", gap: 5, padding: isMobileDevice ? 10 : 12, background: darkMode ? "rgba(0,0,0,0.25)" : "#eef1f5" }}>
        {all.length === 0 ? (
          <div style={{ height: RH * 3, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30 }}>🏆</div>
        ) : TIER_LEVELS.map(t => {
          const list = tl.tiers[t.id] || [];
          return (
            <div key={t.id} style={{ display: "flex", alignItems: "stretch", gap: 6, height: RH, opacity: list.length ? 1 : 0.35 }}>
              <div style={{ width: 22, flexShrink: 0, borderRadius: 3, background: t.color, color: "#fff", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{t.id}</div>
              <div className="tlc-row" style={{ "--tw": `${Math.round(RH * 2 / 3)}px`, flex: 1, minWidth: 0, display: "flex", gap: 3, alignItems: "stretch" }}>
                {list.map(item => {
                  const cover = item.customCover || item.cover || item.thumbnailUrl;
                  return (
                    <div key={item.id} className="tlc-c" title={item.title} style={{ borderRadius: 3, background: gradientFor(item.id), boxShadow: `0 0 0 1px ${t.color}55` }}>
                      {cover && <img src={cover} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = "none"; }} />}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ padding: "12px 14px 14px", display: "flex", flexDirection: "column", gap: 7 }}>
        <p style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.2, color: darkMode ? "#e6edf3" : "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tl.title}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: darkMode ? "#8b949e" : "#64748b" }}>
          {author && <><span style={{ width: 18, height: 18, borderRadius: 99, background: `linear-gradient(135deg, ${accent}, #3a1212)`, flexShrink: 0 }} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{author}</span><span>·</span></>}
          <span style={{ whiteSpace: "nowrap" }}>{all.length} itens</span>
          <span style={{ flex: 1 }} />
          <button onClick={e => { e.stopPropagation(); onLike && onLike(tl.id); }} style={{ display: "flex", alignItems: "center", gap: 4, background: liked ? `${accent}22` : "transparent", border: `1px solid ${liked ? accent : border}`, borderRadius: 8, padding: "3px 9px", color: liked ? accent : (darkMode ? "#8b949e" : "#64748b"), cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "inherit" }}>
            {liked ? "♥" : "♡"} {tl.likes_count || 0}
          </button>
          {currentUserId === tl.user_id && onDelete && (
            <button onClick={e => { e.stopPropagation(); onDelete(tl.id); }} title={lang === "en" ? "Delete" : "Apagar"} aria-label={lang === "en" ? "Delete" : "Apagar"} style={{ background: "none", border: "none", color: "#6e7681", cursor: "pointer", fontSize: 13, padding: "2px 3px", lineHeight: 1 }}>🗑</button>
          )}
        </div>
      </div>
    </div>
  );
}
