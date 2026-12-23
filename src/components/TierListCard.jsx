import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { useState } from "react";
import { CoverFan } from "./CoverFan";
import { ConfirmDialog } from "./ConfirmDialog";
import { TIER_LEVELS } from "../config/constants";

// Cartão da galeria: mosaico com os melhores itens + título, autor, itens e gostos
export function TierListCard({ tl, onOpen, onLike, liked, currentUserId, onDelete }) {
  const { accent, darkMode: pageDark, panelDark, panelBg, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const [confirming, setConfirming] = useState(false);
  const darkMode = panelBg ? (panelDark ?? pageDark) : pageDark;
  const all = TIER_LEVELS.flatMap(t => (tl.tiers[t.id] || []).map(i => ({ ...i, _tier: t })));
  const counts = TIER_LEVELS.map(t => ({ t, n: (tl.tiers[t.id] || []).length })).filter(x => x.n > 0);
  const fanItems = all.map(i => ({ ...i, _color: i._tier.color }));
  const author = tl.profiles ? (tl.profiles.username || tl.profiles.name) : null;
  const glass = darkMode ? "linear-gradient(160deg, rgba(255,255,255,0.07), rgba(255,255,255,0.015)), rgba(12,14,18,0.6)" : "rgba(255,255,255,0.85)";
  const border = darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0";

  return (
    <div onClick={() => onOpen(tl)} style={{ background: panelBg || glass, backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", border: `1px solid ${border}`, borderRadius: 12, overflow: "hidden", cursor: "pointer", display: "flex", flexDirection: "column", transition: "transform 0.15s, border-color 0.15s" }}
      onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.borderColor = `${accent}88`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = "none"; e.currentTarget.style.borderColor = border; }}>
      <div style={{ padding: isMobileDevice ? "16px 12px 12px" : "20px 16px 14px", background: darkMode ? "rgba(0,0,0,0.25)" : "#eef1f5" }}>
        <CoverFan items={fanItems} height={isMobileDevice ? 108 : 124} empty="🏆" />
        {counts.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <div style={{ display: "flex", gap: 3 }}>
              {counts.map(({ t, n }) => <div key={t.id} style={{ flex: n, height: 5, borderRadius: 2, background: t.color }} />)}
            </div>
            <div style={{ marginTop: 7, fontSize: 11.5, display: "flex", flexWrap: "wrap" }}>
              {counts.map(({ t, n }) => (
                <span key={t.id} style={{ marginRight: 12, whiteSpace: "nowrap" }}><b style={{ color: t.color, fontWeight: 800 }}>{t.id}</b> <span style={{ color: darkMode ? "#8b949e" : "#64748b" }}>{n}</span></span>
              ))}
            </div>
          </div>
        )}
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
            <button onClick={e => { e.stopPropagation(); setConfirming(true); }} title={lang === "en" ? "Delete" : "Apagar"} aria-label={lang === "en" ? "Delete" : "Apagar"} style={{ background: "none", border: "none", color: "#6e7681", cursor: "pointer", fontSize: 13, padding: "2px 3px", lineHeight: 1 }}>🗑</button>
          )}
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title={lang === "en" ? `Delete "${tl.title}"?` : `Apagar «${tl.title}»?`}
          text={lang === "en" ? "This can't be undone. The tier list and everything in it are gone for good." : "Não se pode desfazer. A tier list e tudo o que tem dentro deixam de existir."}
          confirmLabel={lang === "en" ? "Delete" : "Apagar"} cancelLabel={lang === "en" ? "Cancel" : "Cancelar"}
          onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); onDelete(tl.id); }} />
      )}
    </div>
  );
}
