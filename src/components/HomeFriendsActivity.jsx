import { useState, useEffect } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { supa } from "../config/supabase";
import { timeAgo } from "../lib/friendHighlights";
import { CoverImg } from "./CoverImg";
import { FriendAvatar } from "./FriendAvatar";

const ratingText = (v) => { const n = v > 10 ? v / 10 : v; return Number.isInteger(n) ? String(n) : n.toFixed(1); };
const HEART_RED = "#ef4a5a";

// Cópia em memória (voltar à Home não refaz os pedidos durante 2 min)
let cache = { uid: "", ts: 0, events: [], infoById: {} };

// Junta reviews e likes dos amigos numa só lista, do mais recente para o mais antigo
export function buildActivityEvents(reviews, likes, max = 8) {
  const ev = [
    ...reviews.map(i => ({ type: "review", by: i.userId, at: i.reviewAt || i.addedAt, item: i })),
    ...likes.map(l => ({ type: "like", by: l.by, at: l.at, like: l })),
  ].filter(e => e.at).sort((a, b) => b.at - a.at);
  // No máximo 3 por amigo, para a lista não ser só uma pessoa
  const per = {};
  return ev.filter(e => (per[e.by] = (per[e.by] || 0) + 1) <= 3).slice(0, max);
}

// «Atividade dos amigos» da Home: reviews novas e likes (em reviews, listas e tier lists)
export function HomeFriendsActivity({ user, onOpenItem, onOpenList, onOpenFriend }) {
  const { accent, darkMode } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const fresh = cache.uid === user?.id && Date.now() - cache.ts < 120000;
  const [state, setState] = useState(cache.uid === user?.id ? cache : null);

  useEffect(() => {
    if (!user?.id || fresh) return;
    let dead = false;
    const t = setTimeout(async () => {
      try {
        const fr = await supa.getFriendships(user.id);
        const infoById = {};
        fr.filter(f => f.status === "accepted").forEach(f => { const i = f.requester_id === user.id ? f.addressee : f.requester; if (i?.id) infoById[i.id] = i; });
        const ids = Object.keys(infoById);
        if (!ids.length) { cache = { uid: user.id, ts: Date.now(), events: [], infoById }; if (!dead) setState(cache); return; }
        const [act, likes] = await Promise.all([supa.getFriendsActivity(ids, 80), supa.getFriendsLikes(ids, 30)]);
        const events = buildActivityEvents(act.filter(i => i.review), likes);
        cache = { uid: user.id, ts: Date.now(), events, infoById };
        if (!dead) setState(cache);
      } catch (e) { console.warn("[TrackAll] atividade dos amigos:", e?.message || e); }
    }, 1500);
    return () => { dead = true; clearTimeout(t); };
  }, [user?.id, fresh]);

  const events = state?.events || [];
  if (!events.length) return null;
  const infoById = state.infoById;
  const muted = darkMode ? "#8b949e" : "#64748b";
  const text = darkMode ? "#e6edf3" : "#0f172a";
  const line = darkMode ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.12)";
  const nameOf = (id) => infoById[id]?.name || infoById[id]?.username || (id === user.id ? (en ? "you" : "ti") : "—");
  const heart = <svg width="12" height="12" viewBox="0 0 24 24" fill={HEART_RED} stroke={HEART_RED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-1px", marginRight: 5 }}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" /></svg>;
  const b = (s) => <strong style={{ color: text, fontWeight: 800 }}>{s}</strong>;

  const describe = (e) => {
    const who = b(nameOf(e.by));
    if (e.type === "review") return { head: <>{who} {en ? "wrote a review" : "escreveu uma review"}</>, item: e.item, rating: e.item.userRating, snippet: e.item.review, open: () => onOpenItem && onOpenItem(slim(e.item, e.by)) };
    const l = e.like;
    if (l.kind === "review") {
      const mine = l.ownerId === user.id;
      return { head: <>{heart}{who} {en ? "liked" : "gostou d"}{en ? (mine ? " your review" : <> {b(nameOf(l.ownerId))}'s review</>) : (mine ? "a tua review" : <>a review de {b(nameOf(l.ownerId))}</>)}</>, item: l.item, open: () => onOpenItem && onOpenItem(slim(l.item, l.ownerId)) };
    }
    const noun = l.kind === "tier" ? (en ? "tier list" : "tier list") : (en ? "list" : "lista");
    const mine = l.row.user_id === user.id;
    return { head: <>{heart}{who} {en ? `liked ${mine ? "your" : "the"} ${noun}` : `gostou da ${mine ? "tua " : ""}${noun}`} <span style={{ color: text }}>«{l.row.title}»</span></>, open: () => onOpenList && onOpenList(l.row) };
  };
  // Item sem dados pessoais do amigo (só o que identifica o título)
  const slim = (i, friendId) => ({ id: i.id, title: i.title, type: i.type, cover: i.cover, thumbnailUrl: i.thumbnailUrl, customCover: i.customCover, fromFriendId: friendId || null });

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <div style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", fontWeight: 800, color: muted, whiteSpace: "nowrap" }}>{en ? "Friends' activity" : "Atividade dos amigos"}</div>
        <span style={{ flex: 1, height: 1, background: line }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(380px, 100%), 1fr))", gap: 10 }}>
        {events.map((e, idx) => {
          const d = describe(e);
          const info = infoById[e.by] || {};
          const src = d.item && (d.item.customCover || d.item.cover || d.item.thumbnailUrl);
          return (
            <div key={`${e.type}-${e.by}-${e.at}-${idx}`} role="button" tabIndex={0} onClick={d.open} onKeyDown={(k) => { if (k.key === "Enter") d.open(); }}
              style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: 12, borderRadius: 10, cursor: "pointer", border: `1px solid ${line}`, background: darkMode ? "rgba(255,255,255,0.025)" : "rgba(15,23,42,0.025)" }}>
              <button type="button" onClick={(ev) => { ev.stopPropagation(); onOpenFriend && onOpenFriend(e.by, info); }} aria-label={info.name || ""} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", flexShrink: 0 }}>
                <FriendAvatar src={info.avatar} name={info.name || info.username} size={32} />
              </button>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, color: muted, lineHeight: 1.45 }}>{d.head} <span style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>· {timeAgo(e.at, en)}</span></div>
                {d.item && <div style={{ marginTop: 3, fontSize: 13.5, fontWeight: 700, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.item.title}{d.rating > 0 && <span style={{ marginLeft: 8, color: "#f5c04a", fontWeight: 800 }}>★ {ratingText(d.rating)}</span>}</div>}
                {d.snippet && <div style={{ marginTop: 6, padding: "8px 10px", borderRadius: 8, background: darkMode ? "rgba(255,255,255,0.04)" : "#f1f5f9", fontSize: 12.5, lineHeight: 1.5, color: text, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{d.snippet}</div>}
              </div>
              {src && <div style={{ width: 38, aspectRatio: "2/3", borderRadius: 3, overflow: "hidden", flexShrink: 0, background: "rgba(255,255,255,0.06)" }}><CoverImg src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} onError={(ev) => { ev.currentTarget.style.display = "none"; }} /></div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
