import { listEvent } from "../lib/listFeed";
import { ListEventCard } from "./HomeFriendsLists";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { supa } from "../config/supabase";
import { MEDIA_TYPES, mediaLabel } from "../config/constants";
import { findLibraryEntry } from "../lib/mediaIds";
import { gradientFor } from "../lib/utils";
import { TypeIcon } from "./TypeIcon";
import { CoverImg } from "./CoverImg";
import { FriendAvatar } from "./FriendAvatar";
import { timeAgo as timeAgoAt } from "../lib/friendHighlights";
import { Skeleton, SkeletonStyles } from "./Skeleton";

// Cópia em memória: ao voltar ao separador o feed aparece logo e atualiza por baixo (máx. 90 s)
let feedCache = { key: "", ts: 0, items: [] };

const DAY = 86400000;
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

export function FeedTab({ user, accepted, getFriendInfo, library, onOpenFriend, onOpenItem, onOpenList, onGoSearch }) {
  const { accent, darkMode, isMobileDevice, panelBg } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";

  const friendIds = useMemo(() => accepted.map(f => getFriendInfo(f)?.id).filter(Boolean), [accepted]);
  const key = friendIds.slice().sort().join(",");
  const [items, setItems] = useState(feedCache.key === key ? feedCache.items : []);
  const [loading, setLoading] = useState(!(feedCache.key === key && feedCache.items.length));
  const [error, setError] = useState(false);
  const [listEvents, setListEvents] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [likes, setLikes] = useState([]);
  const [statusF, setStatusF] = useState("all");
  const [typeF, setTypeF] = useState("all");

  const load = useCallback(async (force = false) => {
    if (!friendIds.length) { setItems([]); setLoading(false); return; }
    if (!force && feedCache.key === key && Date.now() - feedCache.ts < 90000) { setItems(feedCache.items); setLoading(false); return; }
    if (!(feedCache.key === key && feedCache.items.length)) setLoading(true);
    setError(false);
    try {
      const list = await supa.getFriendsActivity(friendIds);
      feedCache = { key, ts: Date.now(), items: list };
      setItems(list);
    } catch (e) { console.error("[TrackAll] feed:", e?.message || e); setError(true); }
    setLoading(false);
  }, [key]);

  useEffect(() => { load(); }, [load]);

  // Listas e tier lists que os amigos criaram ou a que juntaram itens (só as que deixam ver)
  useEffect(() => {
    let dead = false;
    if (!friendIds.length) { setListEvents([]); return; }
    supa.getFriendsLists(friendIds, 30)
      .then(rows => { if (!dead) setListEvents(rows.map(listEvent).filter(Boolean).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12)); })
      .catch(() => {});
    return () => { dead = true; };
  }, [key]);

  // Reviews dos amigos e likes nas TUAS listas, tier lists e reviews
  useEffect(() => {
    let dead = false;
    if (!friendIds.length) { setReviews([]); } else supa.getFriendsReviews(friendIds, 30).then(r => { if (!dead) setReviews(r); }).catch(() => {});
    if (user?.id) supa.getLikesOnMine(user.id, 30).then(l => { if (!dead) setLikes(l); }).catch(() => {});
    return () => { dead = true; };
  }, [key, user?.id]);

  const infoById = useMemo(() => {
    const m = {};
    accepted.forEach(f => { const i = getFriendInfo(f); if (i?.id) m[i.id] = i; });
    likes.forEach(l => { if (l.who?.id && !m[l.who.id]) m[l.who.id] = l.who; });
    return m;
  }, [accepted, likes]);

  const typesPresent = useMemo(() => MEDIA_TYPES.slice(1).filter(t => items.some(i => i.type === t.id)), [items]);
  const filtered = useMemo(() => items.filter(i => (statusF === "all" || i.userStatus === statusF) && (typeF === "all" || i.type === typeF)), [items, statusF, typeF]);

  // Agrupa por dia e, dentro do dia, por amigo (vários títulos seguidos do mesmo amigo → um só cartão)
  const sections = useMemo(() => {
    const today = startOfDay(Date.now());
    const label = (t) => {
      const d = startOfDay(t);
      if (d >= today) return en ? "Today" : "Hoje";
      if (d >= today - DAY) return en ? "Yesterday" : "Ontem";
      if (d >= today - 6 * DAY) return en ? "This week" : "Esta semana";
      if (d >= today - 29 * DAY) return en ? "This month" : "Este mês";
      return en ? "Earlier" : "Mais antigo";
    };
    const secs = [];
    // Tudo numa só linha do tempo, do mais recente para o mais antigo: itens e listas/tier lists misturados
    const showLists = statusF === "all" && typeF === "all";
    const entries = [
      ...filtered.map(it => ({ it, at: it.addedAt })),
      ...(showLists ? listEvents.map(e => ({ e, at: Date.parse(e.at) || 0 })) : []),
      ...(showLists ? reviews.map(rv => ({ rv, at: rv.reviewAt })) : []),
      ...(showLists ? likes.map(lk => ({ lk, at: lk.at })) : []),
    ].filter(x => x.at).sort((x, y) => y.at - x.at);
    entries.forEach(en0 => {
      const lab = label(en0.at);
      let sec = secs[secs.length - 1];
      if (!sec || sec.label !== lab) { sec = { label: lab, groups: [] }; secs.push(sec); }
      if (en0.e) { sec.groups.push({ list: en0.e }); return; }
      if (en0.rv) { sec.groups.push({ rv: en0.rv }); return; }
      if (en0.lk) { sec.groups.push({ lk: en0.lk }); return; }
      const it = en0.it;
      const day = startOfDay(it.addedAt);
      const last = sec.groups[sec.groups.length - 1];
      if (last && !last.list && !last.rv && !last.lk && last.userId === it.userId && last.day === day && last.status === it.userStatus) last.items.push(it);
      else sec.groups.push({ userId: it.userId, day, status: it.userStatus, items: [it] });
    });
    // Review escrita ao completar: fica dentro do cartão do item (só quando o cartão tem um único título)
    const merged = new Set();
    secs.forEach(sec => sec.groups.forEach(g => { if (g.items && g.items.length === 1 && g.items[0].review) merged.add(`${g.userId}|${g.items[0].id}`); }));
    if (merged.size) secs.forEach(sec => { sec.groups = sec.groups.filter(g => !(g.rv && merged.has(`${g.rv.userId}|${g.rv.id}`))); });
    return secs.filter(sec => sec.groups.length);
  }, [filtered, listEvents, reviews, likes, statusF, typeF, en]);

  const timeAgo = (ts) => timeAgoAt(ts, en);

  const text = darkMode ? "#e6edf3" : "#0f172a";
  const muted = darkMode ? "#8b949e" : "#64748b";
  const glass = darkMode ? "linear-gradient(160deg, rgba(255,255,255,0.07), rgba(255,255,255,0.015)), rgba(12,14,18,0.6)" : "rgba(255,255,255,0.85)";
  const card = { background: panelBg || glass, borderRadius: 16, border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)"}`, backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" };

  const empty = (title, sub, cta) => (
    <div style={{ ...card, margin: "0 16px", padding: "44px 20px", textAlign: "center" }}>
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ marginBottom: 12 }}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2" /><path d="M17 5.4a3.2 3.2 0 0 1 0 6M18.5 14.8c1.6.6 2.7 2.2 3 4.6" /></svg>
      <p style={{ fontSize: 15, fontWeight: 800, color: text, marginBottom: 6 }}>{title}</p>
      {sub && <p style={{ fontSize: 13, color: muted, lineHeight: 1.5, maxWidth: 320, margin: "0 auto" }}>{sub}</p>}
      {cta}
    </div>
  );
  const ctaBtn = (label, onClick) => (
    <button onClick={onClick} style={{ marginTop: 16, padding: "9px 18px", borderRadius: 11, border: `1px solid ${accent}66`, background: `${accent}22`, color: accent, fontFamily: "inherit", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>{label}</button>
  );

  if (accepted.length === 0) return empty(en ? "No friends yet" : "Ainda não tens amigos", en ? "Add friends to see what they complete and watch." : "Adiciona amigos para veres o que andam a completar e a ver.", onGoSearch && ctaBtn(en ? "Find friends" : "Procurar amigos", onGoSearch));

  const chip = (active, onClick, children) => (
    <button onClick={onClick} style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, fontFamily: "inherit", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
      border: `1px solid ${active ? accent : (darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.14)")}`, background: active ? `${accent}26` : "transparent", color: active ? accent : muted }}>{children}</button>
  );

  const Rating = ({ v }) => v > 0 ? (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12, fontWeight: 800, color: "#fbbf24" }}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="#fbbf24" aria-hidden="true"><path d="M12 3.2l2.5 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.8 19.6l1.2-6L3.5 9.5l6-.7z" /></svg>{v}
    </span>
  ) : null;

  const verb = (status, count) => status === "completo"
    ? (en ? "completed" : "completou")
    : (en ? "is following" : "está a seguir");

  const mine = (it) => findLibraryEntry(library || {}, it.id, it.type)?.item;

  // «Completar outra vez»: marca pequena ao lado do verbo (só o ícone de repetir; o texto fica no tooltip)
  const againIcon = (s = 11) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg>;
  const againTag = (n) => (
    <span title={en ? `Completed again (${n}×)` : `Completou outra vez (${n}.ª vez)`} aria-label={en ? "Completed again" : "Completou outra vez"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", marginLeft: 6, width: 20, height: 18, borderRadius: 6, verticalAlign: "1px", color: muted, border: `1px solid ${darkMode ? "rgba(255,255,255,0.18)" : "rgba(15,23,42,0.18)"}` }}>
      {againIcon(11)}
    </span>
  );


  const cover = (it, w, h, radius = 10) => {
    const src = it.customCover || it.cover || it.thumbnailUrl;
    return (
      <div className="recent-card" style={{ width: w, height: h, flexShrink: 0 }}>
        <div onClick={() => onOpenItem && onOpenItem(it)} title={it.title} style={{ position: "relative", width: "100%", height: "100%", borderRadius: radius, overflow: "hidden", background: gradientFor(it.id), cursor: onOpenItem ? "pointer" : "default" }}>
          {src ? <CoverImg src={src} alt="" loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={e => { e.currentTarget.style.display = "none"; }} />
            : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, color: "#fff" }}><TypeIcon id={it.type} /></div>}
          <div className="recent-hover-overlay no-tc" style={{ position: "absolute", inset: 0, opacity: 0, transition: "opacity 0.18s ease", display: "flex", alignItems: "flex-end", padding: "0 7px 7px", background: "linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.45) 50%, transparent 80%)", pointerEvents: "none" }}>
            <span style={{ fontSize: 11, fontWeight: 700, lineHeight: 1.25, color: "#fff", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{it.title}</span>
          </div>
        </div>
      </div>
    );
  };

  const heartIcon = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ef4a5a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-1px", marginRight: 5 }}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" /></svg>;

  // Review de um amigo, ou like de um amigo numa coisa TUA
  const renderSocial = (g) => {
    const isLike = !!g.lk;
    const ev = g.lk || g.rv;
    const uid = isLike ? ev.by : ev.userId;
    const info = infoById[uid] || {};
    const name = info.name || info.username || (en ? "User" : "Utilizador");
    const at = isLike ? ev.at : ev.reviewAt;
    const item = isLike ? (ev.kind === "review" ? ev.item : null) : ev;
    const listRow = isLike && ev.kind !== "review" ? ev.row : null;
    const noun = isLike ? (ev.kind === "review" ? (en ? "review" : "review") : ev.kind === "tier" ? "tier list" : (en ? "list" : "lista")) : "";
    const what = isLike ? (en ? `liked your ${noun}` : `gostou da tua ${noun}`) : (en ? "wrote a review" : "escreveu uma review");
    const open = () => { if (listRow) onOpenList && onOpenList(listRow); else if (item && onOpenItem) onOpenItem(item); };
    return (
      <div style={{ ...card, padding: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <button onClick={() => onOpenFriend && onOpenFriend(uid, info)} aria-label={name} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex" }}>
            <FriendAvatar src={info.avatar} name={name} size={36} ring={info.accent || `${accent}66`} />
          </button>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.35, color: muted }}>
            <button onClick={() => onOpenFriend && onOpenFriend(uid, info)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800, color: text }}>{name}</button>
            {" "}{isLike && heartIcon}{what}
          </div>
          <span style={{ fontSize: 11, color: muted, flexShrink: 0 }}>{timeAgo(at)}</span>
        </div>
        {item && (
          <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
            {cover(item, 48, 72, 8)}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div onClick={open} style={{ fontSize: 14, fontWeight: 800, color: text, lineHeight: 1.25, cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}{!isLike && item.userRating > 0 && <span style={{ marginLeft: 8 }}><Rating v={item.userRating} /></span>}</div>
              {!isLike && <div style={{ marginTop: 4, fontSize: 13, lineHeight: 1.5, color: muted, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.review}</div>}
            </div>
          </div>
        )}
        {listRow && <div onClick={open} style={{ marginTop: 10, fontSize: 14, fontWeight: 800, color: text, cursor: "pointer" }}>«{listRow.title}»</div>}
      </div>
    );
  };

  const renderGroup = (g) => {
    if (g.rv || g.lk) return renderSocial(g);
    const info = infoById[g.userId] || {};
    const name = info.name || info.username || (en ? "User" : "Utilizador");
    const first = g.items[0];
    const ring = info.accent || `${accent}66`;
    const header = (
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <button onClick={() => onOpenFriend && onOpenFriend(g.userId, info)} aria-label={name} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex" }}>
          <FriendAvatar src={info.avatar} name={name} size={36} ring={ring} />
        </button>
        <div style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.35, color: muted }}>
          <button onClick={() => onOpenFriend && onOpenFriend(g.userId, info)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800, color: text }}>{name}</button>
          {" "}{verb(g.status, g.items.length)}{g.items.length > 1 ? ` ${g.items.length} ${en ? "titles" : "títulos"}` : ""}{g.items.length === 1 && g.items[0].again ? againTag(g.items[0].again) : null}
        </div>
        <span style={{ fontSize: 11, color: muted, flexShrink: 0 }}>{timeAgo(first.addedAt)}</span>
      </div>
    );

    if (g.items.length === 1) {
      const m = mine(first);
      const mt = MEDIA_TYPES.find(t => t.id === first.type);
      return (
        <div style={{ ...card, padding: 14 }}>
          {header}
          <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
            {cover(first, 64, 96)}
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
              <div onClick={() => onOpenItem && onOpenItem(first)} style={{ fontSize: 15, fontWeight: 800, color: text, lineHeight: 1.25, cursor: onOpenItem ? "pointer" : "default", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{first.title}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                {mt && <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: muted }}><TypeIcon id={mt.id} />{mediaLabel(mt, lang)}</span>}
                <Rating v={first.userRating} />
              </div>
              {first.review && <div style={{ fontSize: 13, lineHeight: 1.5, color: muted, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{first.review}</div>}
              {m && (
                <span style={{ alignSelf: "flex-start", fontSize: 11, fontWeight: 700, color: accent, background: `${accent}1c`, border: `1px solid ${accent}40`, borderRadius: 8, padding: "2px 8px" }}>
                  {m.userStatus === "completo" ? (en ? "You completed it too" : "Também completaste") : (en ? "In your library" : "Na tua biblioteca")}{m.userRating > 0 ? ` · ★ ${m.userRating}` : ""}
                </span>
              )}
            </div>
          </div>
        </div>
      );
    }

    const shown = g.items.slice(0, isMobileDevice ? 4 : 6);
    return (
      <div style={{ ...card, padding: 14 }}>
        {header}
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${isMobileDevice ? 4 : 6}, minmax(0, 1fr))`, gap: 8, marginTop: 12 }}>
          {shown.map((it, i) => (
            <div key={`${it.id}#${it.again || 1}`} style={{ minWidth: 0 }}>
              <div style={{ position: "relative", aspectRatio: "2/3", borderRadius: 10, overflow: "hidden" }}>
                {cover(it, "100%", "100%")}
                {it.again > 0 && <div title={en ? "Completed again" : "Completou outra vez"} style={{ position: "absolute", right: 4, top: 4, width: 20, height: 20, borderRadius: 6, background: "rgba(0,0,0,0.72)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>{againIcon(11)}</div>}
                {it.userRating > 0 && <div style={{ position: "absolute", left: 4, bottom: 4, padding: "1px 6px", borderRadius: 7, background: "rgba(0,0,0,0.72)", pointerEvents: "none" }}><Rating v={it.userRating} /></div>}
                {i === shown.length - 1 && g.items.length > shown.length && (
                  <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 15, pointerEvents: "none" }}>+{g.items.length - shown.length + 1}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div>
      <SkeletonStyles />
      {/* Filtros */}
      <div className="hscroll" style={{ padding: "0 16px", marginBottom: 14, alignItems: "center" }}>
        {chip(statusF === "all", () => setStatusF("all"), en ? "All" : "Tudo")}
        {chip(statusF === "completo", () => setStatusF("completo"), en ? "Completed" : "Completos")}
        {chip(statusF === "assistindo", () => setStatusF("assistindo"), en ? "In progress" : "A seguir")}
        {typesPresent.length > 1 && <span aria-hidden="true" style={{ width: 1, height: 18, background: darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.14)", flexShrink: 0 }} />}
        {typesPresent.length > 1 && typesPresent.map(t => <span key={t.id} style={{ display: "contents" }}>{chip(typeF === t.id, () => setTypeF(typeF === t.id ? "all" : t.id), <><TypeIcon id={t.id} />{mediaLabel(t, lang)}</>)}</span>)}
        <button onClick={() => load(true)} disabled={loading} aria-label={en ? "Refresh" : "Atualizar"} title={en ? "Refresh" : "Atualizar"} style={{ marginLeft: "auto", flexShrink: 0, width: 32, height: 32, borderRadius: 10, border: `1px solid ${darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.14)"}`, background: "transparent", color: muted, cursor: loading ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: loading ? "spin 0.8s linear infinite" : "none" }}><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>
        </button>
      </div>

      {loading && items.length === 0 ? (
        <div style={{ padding: "0 16px", display: "flex", flexDirection: "column", gap: 12 }} aria-busy="true">
          {[0, 1, 2].map(i => (
            <div key={i} style={{ ...card, padding: 14 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Skeleton width={36} height={36} radius={999} light={!darkMode} /><Skeleton width="55%" height={12} radius={6} light={!darkMode} /></div>
              <div style={{ display: "flex", gap: 12, marginTop: 14 }}><Skeleton width={64} height={96} radius={10} light={!darkMode} /><div style={{ flex: 1 }}><Skeleton width="75%" height={14} radius={6} light={!darkMode} style={{ marginBottom: 10 }} /><Skeleton width="40%" height={11} radius={6} light={!darkMode} /></div></div>
            </div>
          ))}
        </div>
      ) : error && items.length === 0 ? (
        empty(en ? "Couldn't load the feed" : "Não foi possível carregar o feed", en ? "Check your connection and try again." : "Verifica a ligação e tenta outra vez.", ctaBtn(en ? "Try again" : "Tentar de novo", () => load(true)))
      ) : sections.length === 0 ? (
        empty(items.length ? (en ? "Nothing matches these filters" : "Nada com estes filtros") : (en ? "No recent activity yet" : "Ainda sem atividade recente"), items.length ? null : (en ? "When your friends complete or start something, it shows up here." : "Quando os teus amigos completarem ou começarem algo, aparece aqui."))
      ) : (
        <div style={{ padding: "0 16px", display: "flex", flexDirection: "column", gap: 22 }}>
          {sections.map(sec => (
            <section key={sec.label}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <h3 style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: muted, margin: 0 }}>{sec.label}</h3>
                <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.14)"}, transparent)` }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {sec.groups.map((g, i) => g.list
                  ? <div key={`${g.list.kind}-${g.list.row.id}-${i}`}><ListEventCard e={g.list} info={infoById[g.list.row.user_id] || {}} width="auto" onOpenList={onOpenList} onOpenFriend={onOpenFriend} /></div>
                  : <div key={`${g.userId || (g.rv || g.lk).id || i}-${g.day}-${g.status}-${i}`}>{renderGroup(g)}</div>)}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
