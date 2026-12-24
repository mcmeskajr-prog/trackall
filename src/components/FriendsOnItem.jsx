import { useState, useEffect, useMemo } from "react";
import { supa } from "../config/supabase";
import { normalizeMediaId } from "../lib/mediaIds";
import { FriendAvatar } from "./FriendAvatar";
import { STATUS_OPTIONS, statusLabel } from "../config/constants";
import { useReviewLikes } from "../lib/useReviewLikes";
import { ReviewLikeButton } from "./ReviewLikeButton";

// Cópia em memória dos amigos aceites (evita refazer o pedido a cada item aberto)
let friendsCache = { uid: "", ts: 0, info: {} };
async function friendInfoMap(userId) {
  if (friendsCache.uid === userId && Date.now() - friendsCache.ts < 120000) return friendsCache.info;
  const fr = await supa.getFriendships(userId);
  const info = {};
  (fr || []).filter(f => f.status === "accepted").forEach(f => { const i = f.requester_id === userId ? f.addressee : f.requester; if (i?.id) info[i.id] = i; });
  friendsCache = { uid: userId, ts: Date.now(), info };
  return info;
}

const ratingText = (v) => { const n = v > 10 ? v / 10 : v; return Number.isInteger(n) ? String(n) : n.toFixed(1); };

// Amigos que têm este item (estado, nota, review partilhada). Devolve [] enquanto carrega ou se não houver.
export function useFriendsOnItem(user, item, fromFriendId) {
  const [rows, setRows] = useState([]);
  const mediaId = item?.id ? normalizeMediaId(item.id, item.type) : "";
  useEffect(() => {
    let dead = false;
    setRows([]);
    if (!user?.id || !mediaId) return;
    (async () => {
      try {
        const info = await friendInfoMap(user.id);
        const ids = Object.keys(info);
        if (!ids.length) return;
        let r = await supa.getFriendsItemInfo(ids, mediaId);
        if (!r.length && mediaId !== item.id) r = await supa.getFriendsItemInfo(ids, item.id);
        // O amigo de cujo perfil se abriu o item vem primeiro
        r = [...r].sort((a, b) => (b.userId === fromFriendId ? 1 : 0) - (a.userId === fromFriendId ? 1 : 0));
        if (!dead) setRows(r.map(x => ({ ...x, info: info[x.userId] || {} })));
      } catch (e) { console.warn("[TrackAll] amigos neste item:", e?.message || e); }
    })();
    return () => { dead = true; };
  }, [user?.id, mediaId, fromFriendId]);
  return rows;
}

export const hasOwnText = (mine) => !!String(mine?.review || mine?.userNote || "").trim();

// Conteúdo do separador «Reviews»: a tua review/nota primeiro, depois os amigos que têm o item
export function FriendsOnItem({ rows = [], mine = null, item = null, user, accent, darkMode, lang, onOpenFriend = null }) {
  const en = lang === "en";
  const mediaId = item?.id ? normalizeMediaId(item.id, item.type) : "";
  const likeTargets = useMemo(() => [...rows.filter(r => r.review).map(r => ({ ownerId: r.userId, mediaId })), ...(user?.id ? [{ ownerId: user.id, mediaId }] : [])], [rows, mediaId, user?.id]);
  const likes = useReviewLikes(user?.id, likeTargets);
  const myText = String(mine?.review || mine?.userNote || "").trim();
  const myShared = !!String(mine?.review || "").trim();
  if (!rows.length && !myText) return null;
  const muted = "#8b949e", line = darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0", text = darkMode ? "#e6edf3" : "#0f172a";
  const shown = rows;
  return (
    <div style={{ marginTop: 6 }}>
      {myText && (
        <div style={{ display: "flex", gap: 12, padding: "12px 0", borderTop: `1px solid ${line}` }}>
          <FriendAvatar src={user?.avatar} name={user?.name || (en ? "You" : "Tu")} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: text }}>{en ? "You" : "Tu"}</span>
              <span style={{ fontSize: 12, color: muted }}>{myShared ? (en ? "Shared with friends" : "Partilhada com amigos") : (en ? "Private note · only you" : "Nota privada · só tu vês")}</span>
              <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 12 }}>
                {myShared && user?.id && <ReviewLikeButton count={likes.count(user.id, mediaId)} accent={accent} darkMode={darkMode} lang={lang} />}
                {Number(mine?.userRating) > 0 && <span style={{ fontSize: 13.5, fontWeight: 800, color: "#f5c04a" }}>★ {ratingText(Number(mine.userRating))}</span>}
              </span>
            </div>
            <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 10, background: darkMode ? "rgba(255,255,255,0.04)" : "#f1f5f9", fontSize: 13, lineHeight: 1.55, color: text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{myText}</div>
          </div>
        </div>
      )}
      {shown.map(r => (
        <div key={r.userId} style={{ display: "flex", gap: 12, padding: "12px 0", borderTop: `1px solid ${line}` }}>
          <button type="button" onClick={() => onOpenFriend && onOpenFriend(r.userId, r.info)} aria-label={r.info.name || ""} style={{ background: "none", border: "none", padding: 0, alignSelf: "flex-start", cursor: onOpenFriend ? "pointer" : "default" }}><FriendAvatar src={r.info.avatar} name={r.info.name} size={32} /></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button type="button" onClick={() => onOpenFriend && onOpenFriend(r.userId, r.info)} className="friend-name-link" style={{ background: "none", border: "none", padding: 0, fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: onOpenFriend ? "pointer" : "default", textAlign: "left" }}>{r.info.name || "—"}</button>
              <span style={{ fontSize: 12, color: muted }}>{(() => { const o = STATUS_OPTIONS.find(x => x.id === r.userStatus); return o ? statusLabel(o, lang) : ""; })()}</span>
              <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 12 }}>
                {r.review && <ReviewLikeButton count={likes.count(r.userId, mediaId)} liked={likes.liked(r.userId, mediaId)} onToggle={() => likes.toggle(r.userId, mediaId)} accent={accent} darkMode={darkMode} lang={lang} />}
                <span style={{ fontSize: 13.5, fontWeight: 800, color: "#f5c04a" }}>{r.userRating ? `★ ${ratingText(r.userRating)}` : "—"}</span>
              </span>
            </div>
            {r.review && <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 10, background: darkMode ? "rgba(255,255,255,0.04)" : "#f1f5f9", fontSize: 13, lineHeight: 1.55, color: text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.review}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
