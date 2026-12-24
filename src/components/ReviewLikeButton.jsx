// Coração com contador para uma review. Sem onToggle (a tua própria review) só mostra o número, e só se houver likes.
export function ReviewLikeButton({ count = 0, liked = false, onToggle, accent, darkMode, lang }) {
  const en = lang === "en";
  const muted = darkMode ? "#8b949e" : "#64748b";
  if (!onToggle && !count) return null;
  const heart = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={liked ? "#ef4a5a" : "none"} stroke={liked ? "#ef4a5a" : "currentColor"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>
  );
  const style = { display: "inline-flex", alignItems: "center", gap: 5, background: "none", border: "none", padding: "2px 4px", fontFamily: "inherit", fontSize: 12, fontWeight: 600, color: muted, opacity: liked ? 1 : 0.75, cursor: onToggle ? "pointer" : "default" };
  if (!onToggle) return <span style={style} title={en ? "Likes" : "Likes"}>{heart}{count}</span>;
  return <button onClick={(e) => { e.stopPropagation(); onToggle(); }} aria-pressed={liked} aria-label={en ? "Like review" : "Gostar da review"} style={style}>{heart}{count || ""}</button>;
}
