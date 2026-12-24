import { useState, useMemo } from "react";
import { gradientFor } from "../lib/utils";
import { MEDIA_TYPES, mediaLabel } from "../config/constants";
import { reviewsOf } from "../lib/reviews";
import { useReviewLikes } from "../lib/useReviewLikes";
import { ReviewLikeButton } from "./ReviewLikeButton";

// ─── Separador «Reviews»: o item e o texto que a pessoa deixou, do mais recente para o mais antigo ───
// isOwn: o teu perfil → inclui as notas privadas (marcadas) e tem o filtro Partilhadas / Privadas.
// Perfil de amigo → só as reviews que ele partilhou (a nota privada nunca chega cá).
export function ProfileTabReviews({ items, isOwn = false, accent, darkMode, isMobileDevice, lang, onOpen, name = "", meId = null, ownerId = null }) {
  const en = lang === "en";
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState({});
  const all = useMemo(() => reviewsOf(items, isOwn), [items, isOwn]);
  const likeTargets = useMemo(() => all.filter(r => r.shared).map(r => ({ ownerId: ownerId || meId, mediaId: r.item.id })), [all, ownerId, meId]);
  const likes = useReviewLikes(meId, likeTargets);
  const privCount = all.filter(r => !r.shared).length;
  const list = filter === "shared" ? all.filter(r => r.shared) : filter === "private" ? all.filter(r => !r.shared) : all;

  const muted = darkMode ? "#8b949e" : "#64748b", line = darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0", fg = darkMode ? "#e6edf3" : "#0f172a";
  const fmt = (t) => t ? new Date(t).toLocaleDateString(en ? "en-GB" : "pt-PT", { day: "numeric", month: "short", year: "numeric" }) : "";
  const segBtn = (id, label) => (
    <button key={id} onClick={() => setFilter(id)} style={{ padding: "6px 14px", borderRadius: 7, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: filter === id ? fg : muted, background: filter === id ? (darkMode ? "rgba(255,255,255,0.1)" : "#fff") : "transparent" }}>{label}</button>
  );
  const pad = isMobileDevice ? "0 16px" : "0 32px";

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: pad, boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: muted }}>
          {isOwn
            ? `${all.length} ${en ? "reviews and notes" : "reviews e notas"}${privCount ? ` · ${privCount} ${en ? (privCount === 1 ? "private" : "private") : (privCount === 1 ? "privada" : "privadas")}` : ""}`
            : `${all.length} ${en ? "reviews" : "reviews"}${name ? ` ${en ? "by" : "de"} ${name}` : ""}`}
        </span>
        {isOwn && privCount > 0 && all.length > privCount && (
          <div style={{ display: "inline-flex", padding: 3, borderRadius: 9, border: `1px solid ${line}`, background: darkMode ? "rgba(255,255,255,0.03)" : "#f8fafc" }}>
            {segBtn("all", en ? "All" : "Todas")}{segBtn("shared", en ? "Shared" : "Partilhadas")}{segBtn("private", en ? "Private" : "Privadas")}
          </div>
        )}
      </div>
      {!list.length && <p style={{ color: muted, fontSize: 14, padding: "28px 0" }}>{en ? "Nothing here yet." : "Ainda não há nada aqui."}</p>}
      {list.map(({ item, text, shared, at }) => {
        const t = MEDIA_TYPES.find(x => x.id === item.type);
        const src = item.customCover || item.cover || item.thumbnailUrl;
        const long = text.length > 220, isOpen = !!open[item.id];
        return (
          <div key={item.id} style={{ display: "flex", gap: 16, padding: "18px 0", borderTop: `1px solid ${line}` }}>
            <button onClick={() => onOpen && onOpen(item)} aria-label={item.title} style={{ padding: 0, border: "none", background: "none", cursor: "pointer", flexShrink: 0, alignSelf: "flex-start" }}>
              {src
                ? <img src={src} alt="" loading="lazy" style={{ width: isMobileDevice ? 54 : 64, height: isMobileDevice ? 81 : 96, objectFit: "cover", borderRadius: 4, display: "block" }} />
                : <div style={{ width: isMobileDevice ? 54 : 64, height: isMobileDevice ? 81 : 96, borderRadius: 4, background: gradientFor(item.id) }} />}
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <button onClick={() => onOpen && onOpen(item)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 16, fontWeight: 800, color: fg, textAlign: "left", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</button>
                <span style={{ fontSize: 12, color: muted, whiteSpace: "nowrap" }}>{t ? mediaLabel(t, lang) : ""}{item.year ? ` · ${item.year}` : ""}</span>
                {Number(item.userRating) > 0 && <span style={{ marginLeft: "auto", fontSize: 14, fontWeight: 800, color: "#f5c04a", whiteSpace: "nowrap" }}>★ {Number.isInteger(item.userRating) ? item.userRating : Number(item.userRating).toFixed(1)}</span>}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4, fontSize: 11.5, color: muted }}>
                <span>{fmt(at)}</span>
                {isOwn && <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: shared ? accent : muted }}>
                  {shared
                    ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.4c1.7.8 3 2.7 3 5.6"/></svg>
                    : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>}
                  {shared ? (en ? "Shared" : "Partilhada") : (en ? "Private" : "Privada")}
                </span>}
                {shared && <span style={{ marginLeft: "auto" }}><ReviewLikeButton count={likes.count(ownerId || meId, item.id)} liked={likes.liked(ownerId || meId, item.id)} onToggle={!isOwn && meId && ownerId && ownerId !== meId ? () => likes.toggle(ownerId, item.id) : null} accent={accent} darkMode={darkMode} lang={lang} /></span>}
              </div>
              <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 10, background: darkMode ? "rgba(255,255,255,0.04)" : "#f1f5f9", fontSize: 13.5, lineHeight: 1.6, color: fg, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
                ...(long && !isOpen ? { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>{text}</div>
              {long && <button onClick={() => setOpen(o => ({ ...o, [item.id]: !isOpen }))} style={{ background: "none", border: "none", padding: "6px 0 0", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700, color: accent }}>{isOpen ? (en ? "Show less" : "Ver menos") : (en ? "Read more" : "Ler mais")}</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
