import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { CoverFan } from "./CoverFan";
import { fanItemsOf } from "./HomeFriendsLists";

// Separador «Listas» / «Tier Lists» do perfil de um amigo: só mostra o que ele deixou ver.
export function FriendListsTab({ rows, kind, onOpen }) {
  const { darkMode, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const muted = darkMode ? "#8b949e" : "#64748b";
  const text = darkMode ? "#e6edf3" : "#0f172a";
  const line = darkMode ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.12)";
  return (
    <div style={{ display: "grid", gridTemplateColumns: isMobileDevice ? "1fr" : "repeat(auto-fill, minmax(340px, 1fr))", gap: 14 }}>
      {rows.map(r => {
        const row = { ...r, kind };
        const total = kind === "tier" ? Object.values(r.tiers || {}).flat().length : (r.items || []).length;
        return (
          <div key={r.id} role="button" tabIndex={0} onClick={() => onOpen && onOpen(row)} onKeyDown={e => { if (e.key === "Enter") onOpen && onOpen(row); }}
            style={{ cursor: "pointer", borderRadius: 8, border: `1px solid ${line}`, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</div>
            <CoverFan items={fanItemsOf(row)} height={isMobileDevice ? 92 : 112} empty={kind === "tier" ? "🏆" : "📋"} />
            <div style={{ fontSize: 12, color: muted }}>
              {total} {total === 1 ? "item" : (en ? "items" : "itens")}
              {r.description ? ` · ${r.description}` : ""}
            </div>
          </div>
        );
      })}
    </div>
  );
}
