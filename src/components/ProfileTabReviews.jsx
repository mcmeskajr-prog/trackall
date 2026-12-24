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
        const long = text.length > 240, isOpen = !!open[item.id];
        return (
          <article key={item.id} style={{ display: "flex", gap: isMobileDevice ? 14 : 18, padding: isMobileDevice ? "16px 0" : "20px 0", borderTop: `1px solid ${line}` }}>
            <button onClick={() => onOpen && onOpen(item)} aria-label={item.title} style={{ padding: 0, border: "none", background: "none", cursor: "pointer", flexShrink: 0, alignSelf: "flex-start" }}>
              {src
                ? <img src={src} alt="" loading="lazy" style={{ width: isMobileDevice ? 56 : 72, height: isMobileDevice ? 84 : 108, objectFit: "cover", borderRadius: 3, display: "block", boxShadow: "0 0 0 1px rgba(255,255,255,0.08)" }} />
                : <div style={{ width: isMobileDevice ? 56 : 72, height: isMobileDevice ? 84 : 108, borderRadius: 3, background: gradientFor(item.id) }} />}
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
                <button onClick={() => onOpen && onOpen(item)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: isMobileDevice ? 16 : 17, fontWeight: 800, color: fg, textAlign: "left", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</button>
                {item.year ? <span style={{ fontSize: 13, color: muted, flexShrink: 0 }}>{item.year}</span> : null}
              </div>
              <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "2px 10px", marginTop: 4, fontSize: 12, color: muted }}>
                {Number(item.userRating) > 0 && <span style={{ fontSize: 13, fontWeight: 800, color: "#f5c04a" }}>★ {Number.isInteger(Number(item.userRating)) ? item.userRating : Number(item.userRating).toFixed(1)}</span>}
                <span>{t ? mediaLabel(t, lang) : ""}</span>
                <span>{fmt(at)}</span>
                {isOwn && !shared && <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
                  {en ? "Private" : "Privada"}
                </span>}
              </div>
              <p style={{ margin: "10px 0 0", fontSize: 14.5, lineHeight: 1.65, color: darkMode ? "#d5dbe3" : "#1e293b", whiteSpace: "pre-wrap", overflowWrap: "anywhere",
                ...(long && !isOpen ? { display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>{text}</p>
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 8, minHeight: 20 }}>
                {shared && <ReviewLikeButton count={likes.count(ownerId || meId, item.id)} liked={likes.liked(ownerId || meId, item.id)} onToggle={!isOwn && meId && ownerId && ownerId !== meId ? () => likes.toggle(ownerId, item.id) : null} accent={accent} darkMode={darkMode} lang={lang} />}
                {long && <button onClick={() => setOpen(o => ({ ...o, [item.id]: !isOpen }))} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700, color: muted }}>{isOpen ? (en ? "Show less" : "Ver menos") : (en ? "Read more" : "Ler mais")}</button>}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
