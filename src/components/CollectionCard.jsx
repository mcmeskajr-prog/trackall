import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { useState } from "react";
import { CoverFan } from "./CoverFan";
import { ConfirmDialog } from "./ConfirmDialog";

export function CollectionCard({ col, onOpen, onLike, liked, currentUserId, onDelete }) {
  const { lang } = useLang();
  const [confirming, setConfirming] = useState(false);
  const { accent, darkMode, isMobileDevice } = useTheme();
  const items = col.items || [];
  // Só entram no leque os itens com capa; os outros ficam de fora em vez de deixarem buracos
  const fanItems = items.filter(i => i.customCover || i.cover || i.thumbnailUrl);

  return (
    <div onClick={() => onOpen(col)} style={{
      background: darkMode ? "rgba(22,27,34,0.35)" : "rgba(248,250,252,0.42)",
      backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)",
      border: `1px solid ${darkMode ? "#21262d" : "#e2e8f0"}`,
      borderRadius: 12, overflow: "hidden", cursor: "pointer",
      transition: "transform 0.15s, box-shadow 0.15s",
      display: "flex", flexDirection: "column",
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = `0 8px 24px ${accent}22`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = ""; }}
    >
      {/* Leque de capas: as que cabem, sem cortar nem rolar */}
      <div style={{ padding: isMobileDevice ? "16px 12px 6px" : "20px 16px 8px", background: darkMode ? "rgba(0,0,0,0.2)" : "#eef1f5" }}>
        <CoverFan items={fanItems} height={isMobileDevice ? 108 : 124} empty="📋" />
        <div style={{ height: 8 }} />
      </div>

      {/* Info + Actions */}
      <div style={{ padding: "10px 14px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 14, color: darkMode ? "#e6edf3" : "#0d1117", marginBottom: 2, lineHeight: 1.2 }}>{col.title}</div>
          <div style={{ fontSize: 11, color: "#8b949e", marginBottom: col.description ? 4 : 0 }}>
            {items.length} {items.length === 1 ? "item" : (lang === "en" ? "items" : "itens")} · {col.visibility === "private" ? (lang === "en" ? "Private" : "Privada") : col.visibility === "friends" ? (lang === "en" ? "Friends" : "Amigos") : (lang === "en" ? "Public" : "Pública")}
          </div>
          {col.description ? (
            <div style={{ fontSize: 11, color: darkMode ? "#8b949e" : "#64748b", lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {col.description}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }} onClick={e => e.stopPropagation()}>
          <button onClick={() => onLike(col.id)} style={{
            background: liked ? `${accent}22` : "transparent",
            border: `1px solid ${liked ? accent : "#30363d"}`,
            color: liked ? accent : "#8b949e",
            borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 4,
          }}>♥ {col.likes_count || 0}</button>
          {currentUserId === col.user_id && (
            <button onClick={e => { e.stopPropagation(); setConfirming(true); }} title={lang === "en" ? "Delete" : "Apagar"} aria-label={lang === "en" ? "Delete" : "Apagar"} style={{
              background: "transparent", border: "1px solid #ef444433",
              color: "#ef4444", borderRadius: 8, padding: "4px 10px",
              fontSize: 11, cursor: "pointer", fontFamily: "inherit",
            }}>🗑</button>
          )}
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title={lang === "en" ? `Delete "${col.title}"?` : `Apagar «${col.title}»?`}
          text={lang === "en" ? "This can't be undone. The list and everything in it are gone for good." : "Não se pode desfazer. A lista e tudo o que tem dentro deixam de existir."}
          confirmLabel={lang === "en" ? "Delete" : "Apagar"} cancelLabel={lang === "en" ? "Cancel" : "Cancelar"}
          onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); onDelete(col.id); }} />
      )}
    </div>
  );
}
