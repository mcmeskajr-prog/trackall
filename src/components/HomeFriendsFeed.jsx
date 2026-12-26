import { useState, useEffect, useMemo } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { supa, supabase } from "../config/supabase";
import { gradientFor } from "../lib/utils";
import { fetchFriendHighlights, timeAgo } from "../lib/friendHighlights";
import { CoverImg } from "./CoverImg";
import { FriendAvatar } from "./FriendAvatar";
import { TypeIcon } from "./TypeIcon";
import { MEDIA_TYPES, mediaLabel } from "../config/constants";

const ratingText = (v) => { const n = v > 10 ? v / 10 : v; return Number.isInteger(n) ? String(n) : n.toFixed(1); };

// Cópia em memória (voltar à Home não refaz os pedidos durante 2 min)
let cache = { uid: "", ts: 0, rows: [], infoById: {}, hi: { fav: new Set(), hall: new Set() } };

// Ao abrir um título de um amigo, tirar os dados PESSOAIS dele (como no FriendsView)
const stripPersonal = (it) => {
  const { userStatus, userRating, addedAt, userNote, note, notes, lastChapter, chaptersRead, totalChapters, ...rest } = it || {};
  return rest;
};

// Faixa «Amigos acabaram de completar» da Home: capas com nota, quem, quando, e etiquetas ♥ / 🌸
export function HomeFriendsFeed({ user, onOpenItem, onOpenFriend, onSeeAll }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const cardW = isMobileDevice ? "clamp(90px, 26vw, 130px)" : 150;
  const en = lang === "en";
  const fresh = cache.uid === user?.id && Date.now() - cache.ts < 120000;
  const [state, setState] = useState(cache.uid === user?.id ? cache : null);

  useEffect(() => {
    if (!user?.id || fresh) return;
    let dead = false;
    // Espera que o arranque acalme: o feed não é o que aparece primeiro
    const t = setTimeout(async () => {
      try {
        const fr = await supa.getFriendships(user.id);
        const accepted = fr.filter(f => f.status === "accepted");
        const infoById = {};
        accepted.forEach(f => { const i = f.requester_id === user.id ? f.addressee : f.requester; if (i?.id) infoById[i.id] = i; });
        const ids = Object.keys(infoById);
        if (!ids.length) { cache = { uid: user.id, ts: Date.now(), rows: [], infoById, hi: { fav: new Set(), hall: new Set() } }; if (!dead) setState(cache); return; }
        const [act, hi] = await Promise.all([supa.getFriendsActivity(ids, 60), fetchFriendHighlights(supabase, ids)]);
        // No máximo 2 por amigo, para o feed não ser só uma pessoa
        const perFriend = {};
        const titles = new Set(); // «completar outra vez» gera vários eventos do mesmo título: fica só o mais recente
        const rows = act.filter(i => { const k = `${i.userId}|${i.id}`; if (i.userStatus !== "completo" || titles.has(k)) return false; titles.add(k); return true; })
          .filter(i => (perFriend[i.userId] = (perFriend[i.userId] || 0) + 1) <= 2).slice(0, 10);
        cache = { uid: user.id, ts: Date.now(), rows, infoById, hi };
        if (!dead) setState(cache);
      } catch (e) { console.warn("[TrackAll] feed da Home:", e?.message || e); }
    }, 900);
    return () => { dead = true; clearTimeout(t); };
  }, [user?.id, fresh]);

  const rows = state?.rows || [];
  const muted = darkMode ? "#8b949e" : "#64748b";
  const text = darkMode ? "#e6edf3" : "#0f172a";
  const tagOf = useMemo(() => (it) => {
    const k = `${it.userId}|${it.id}`;
    if (state?.hi.hall.has(k)) return { icon: "🌸", label: "Hall of Fame", c: "#f472b6" };
    if (state?.hi.fav.has(k)) return { icon: "♥", label: en ? "Favorite" : "Favorito", c: "#fb7185" };
    return null;
  }, [state, en]);

  if (!rows.length) return null;
  return (
    <div style={{ padding: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <div style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", fontWeight: 800, color: muted, whiteSpace: "nowrap" }}>{en ? "Friends just completed" : "Amigos acabaram de completar"}</div>
        <span style={{ flex: 1, height: 1, background: darkMode ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.12)" }} />
        {onSeeAll && <button type="button" onClick={onSeeAll} style={{ background: "none", border: "none", color: accent, fontFamily: "inherit", fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0, whiteSpace: "nowrap" }}>{en ? "See all →" : "Ver tudo →"}</button>}
      </div>
      <style>{`.home-rail .card{border-radius:3px !important}.home-rail .media-thumb,.home-rail .media-thumb .rating-hover{border-radius:2px !important}`}</style>
      <div className="recents-row home-rail" style={{ display: "flex", gap: isMobileDevice ? 8 : 14, overflowX: "auto", scrollbarWidth: "none", padding: "18px 16px 30px", margin: "-18px -16px -30px" }}>
        {rows.map(it => {
          const info = state.infoById[it.userId] || {};
          const src = it.customCover || it.cover || it.thumbnailUrl;
          const tag = tagOf(it);
          return (
            <div key={`${it.userId}|${it.id}`} style={{ width: cardW, flexShrink: 0 }}>
              {/* Mesmo cartão dos «Completados»: capa 2:3 + linha de categoria/ano por baixo */}
              <div className="card" role="button" tabIndex={0} title={it.title} onClick={() => onOpenItem && onOpenItem({ ...stripPersonal(it), fromFriendId: it.userId || null })}
                onKeyDown={e => { if (e.key === "Enter") onOpenItem && onOpenItem({ ...stripPersonal(it), fromFriendId: it.userId || null }); }} style={{ cursor: "pointer" }}>
                <div className="media-thumb" style={{ width: "100%", aspectRatio: "2/3", background: gradientFor(it.id) }}>
                  {src ? <CoverImg src={src} alt={it.title} loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} onError={e => { e.currentTarget.style.display = "none"; }} />
                    : <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><TypeIcon id={it.type} /></div>}
                  {it.hasReview && <span title={en ? "Has a review" : "Tem review"} aria-label={en ? "Has a review" : "Tem review"} style={{ position: "absolute", left: 6, bottom: 6, width: 22, height: 22, borderRadius: 7, background: "rgba(8,10,14,0.78)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2, pointerEvents: "none" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg></span>}
                  <div className="rating-hover no-tc">
                    <div style={{ textAlign: "center", padding: "0 8px", width: "100%" }}>
                      <p style={{ fontSize: 11, fontWeight: 700, color: "white", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 6, opacity: 0.9 }}>{it.title}</p>
                      <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: accent, marginBottom: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{en ? `${info.name || info.username || "Friend"}'s rating` : `Nota de ${info.name || info.username || "amigo"}`}</div>
                      {it.userRating > 0 ? <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}><span style={{ fontSize: 16, color: "#f59e0b" }}>★</span><span style={{ fontSize: 18, color: "#f59e0b", fontWeight: 900 }}>{ratingText(it.userRating)}</span></div> : <span style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>{en ? "no rating" : "sem nota"}</span>}
                    </div>
                  </div>
                </div>
                <div className="card-info" style={{ padding: "6px 8px 8px" }}>
                  <p className="card-info-title card-title-text" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3, marginBottom: 2, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{it.title}</p>
                  <p className="card-info-meta" style={{ fontSize: 11, color: "#484f58" }}>{(() => { const t = MEDIA_TYPES.find(x => x.id === it.type); return t ? mediaLabel(t, lang) : ""; })()}{it.year ? ` · ${it.year}` : ""}</p>
                </div>
              </div>
              <button type="button" onClick={() => onOpenFriend && onOpenFriend(it.userId, info)} title={info.name || info.username || ""} aria-label={info.name || info.username || ""}
                style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, padding: "2px 0 2px 3px", width: "100%", minWidth: 0, background: "none", border: "none", cursor: onOpenFriend ? "pointer" : "default", fontFamily: "inherit", textAlign: "left", color: "inherit" }}>
                <FriendAvatar src={info.avatar} name={info.name || info.username} size={26} ring={accent} ringWidth={1.5} />
                {it.userRating > 0 && <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 800, color: "#f59e0b", whiteSpace: "nowrap" }}>★ {ratingText(it.userRating)}</span>}
                {it.again > 0 && <span className="no-tc" title={en ? "Completed again" : "Completou outra vez"} aria-label={en ? "Completed again" : "Completou outra vez"} style={{ flexShrink: 0, display: "inline-flex", color: muted }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg></span>}
                {tag && <span className="no-tc" title={tag.label} aria-label={tag.label} style={{ flexShrink: 0, fontSize: 12, lineHeight: 1, color: tag.c }}>{tag.icon}</span>}
                <span style={{ fontSize: 10.5, color: muted, whiteSpace: "nowrap", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{timeAgo(it.addedAt, en)}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
