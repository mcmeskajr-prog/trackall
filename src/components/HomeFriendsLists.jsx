import { useState, useEffect } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { supa } from "../config/supabase";
import { TIER_LEVELS } from "../config/constants";
import { timeAgo } from "../lib/friendHighlights";
import { listEvent } from "../lib/listFeed";
import { CoverFan } from "./CoverFan";
import { FriendAvatar } from "./FriendAvatar";

// Cópia em memória (voltar à Home não refaz os pedidos durante 2 min)
let cache = { uid: "", ts: 0, events: [], infoById: {} };

export function fanItemsOf(row) {
  if (row.kind === "tier") {
    return TIER_LEVELS.flatMap(t => ((row.tiers || {})[t.id] || []).map(i => ({ ...i, _color: t.color })));
  }
  return (row.items || []).filter(i => i.customCover || i.cover || i.thumbnailUrl);
}

// Faixa «Listas e tier lists dos amigos» da Home: só o que cada amigo deixou ver (amigos ou público).
export function HomeFriendsLists({ user, onOpenList, onOpenFriend }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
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
        const rows = ids.length ? await supa.getFriendsLists(ids, 30) : [];
        // No máximo 2 por amigo, para a faixa não ser só uma pessoa
        const per = {};
        const events = rows.map(listEvent).filter(Boolean)
          .sort((a, b) => new Date(b.at) - new Date(a.at))
          .filter(e => (per[e.row.user_id] = (per[e.row.user_id] || 0) + 1) <= 2)
          .slice(0, 8);
        cache = { uid: user.id, ts: Date.now(), events, infoById };
        if (!dead) setState(cache);
      } catch (e) { console.warn("[TrackAll] listas dos amigos:", e?.message || e); }
    }, 1300);
    return () => { dead = true; clearTimeout(t); };
  }, [user?.id, fresh]);

  const events = state?.events || [];
  if (!events.length) return null;
  const muted = darkMode ? "#8b949e" : "#64748b";
  const line = darkMode ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.12)";
  const cardW = isMobileDevice ? "min(84vw, 320px)" : 340;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <div style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", fontWeight: 800, color: muted, whiteSpace: "nowrap" }}>{en ? "Friends' lists and tier lists" : "Listas e tier lists dos amigos"}</div>
        <span style={{ flex: 1, height: 1, background: line }} />
      </div>
      <div className="recents-row" style={{ display: "flex", gap: isMobileDevice ? 10 : 14, overflowX: "auto", scrollbarWidth: "none", padding: "4px 16px 10px", margin: "-4px -16px -10px" }}>
        {events.map(e => <ListEventCard key={`${e.kind}-${e.row.id}`} e={e} info={state.infoById[e.row.user_id] || {}} width={cardW} onOpenList={onOpenList} onOpenFriend={onOpenFriend} />)}
      </div>
    </div>
  );
}

// Cartão de um evento de lista/tier list (Home e feed)
export function ListEventCard({ e, info = {}, width, onOpenList, onOpenFriend }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const muted = darkMode ? "#8b949e" : "#64748b";
  const text = darkMode ? "#e6edf3" : "#0f172a";
  const line = darkMode ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.12)";
  const r = e.row;
  const name = info.name || info.username || "";
  const verb = e.type === "added"
    ? (en ? `added ${e.added} ${e.added === 1 ? "item" : "items"} to` : `adicionou ${e.added} ${e.added === 1 ? "item" : "itens"} a`)
    : (e.kind === "tier" ? (en ? "created the tier list" : "criou a tier list") : (en ? "created the list" : "criou a lista"));
  return (
    <div style={{ width, flexShrink: 0, borderRadius: 8, border: `1px solid ${line}`, padding: "12px 14px 12px", display: "flex", flexDirection: "column", gap: 10, boxSizing: "border-box", minWidth: 0 }}>
      <button type="button" onClick={() => onOpenFriend && onOpenFriend(r.user_id, info)} style={{ all: "unset", cursor: onOpenFriend ? "pointer" : "default", display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        <FriendAvatar src={info.avatar} name={name} size={26} ring={accent} ringWidth={1.5} />
        <span style={{ fontSize: 12.5, color: muted, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          <b style={{ color: text }}>{name}</b> {verb}
        </span>
        <span style={{ marginLeft: "auto", fontSize: 11, color: muted, whiteSpace: "nowrap" }}>{timeAgo(new Date(e.at).getTime(), en)}</span>
      </button>
      <div role="button" tabIndex={0} onClick={() => onOpenList && onOpenList(r)} onKeyDown={ev => { if (ev.key === "Enter") onOpenList && onOpenList(r); }} style={{ cursor: "pointer", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</div>
        <CoverFan items={fanItemsOf(r)} height={isMobileDevice ? 92 : 104} empty={e.kind === "tier" ? "🏆" : "📋"} />
        <div style={{ fontSize: 12, color: muted }}>
          {e.type === "added" ? (en ? `Now with ${e.total} items` : `Agora com ${e.total} itens`) : `${e.total} ${e.total === 1 ? "item" : (en ? "items" : "itens")}`}
        </div>
      </div>
    </div>
  );
}
