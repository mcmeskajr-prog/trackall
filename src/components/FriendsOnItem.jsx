import { useState, useEffect } from "react";
import { supa } from "../config/supabase";
import { normalizeMediaId } from "../lib/mediaIds";
import { FriendAvatar } from "./FriendAvatar";
import { STATUS_OPTIONS, statusLabel } from "../config/constants";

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

// Bloco «Amigos neste item» (separador Info do detalhe): estado, nota e review partilhada de cada amigo que o tem
export function FriendsOnItem({ user, item, fromFriendId, accent, darkMode, lang }) {
  const en = lang === "en";
  const [rows, setRows] = useState([]);
  const [all, setAll] = useState(false);
  const mediaId = item?.id ? normalizeMediaId(item.id, item.type) : "";

  useEffect(() => {
    let dead = false;
    setRows([]); setAll(false);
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

  if (!rows.length) return null;
  const muted = "#8b949e", line = darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0", text = darkMode ? "#e6edf3" : "#0f172a";
  const shown = all ? rows : rows.slice(0, 3);
  return (
    <div style={{ marginTop: 22 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 4 }}>
        <h4 style={{ fontSize: 11, fontWeight: 800, color: muted, textTransform: "uppercase", letterSpacing: "0.1em", margin: 0 }}>{en ? "Friends on this item" : "Amigos neste item"} · {rows.length}</h4>
        {rows.length > 3 && <button onClick={() => setAll(v => !v)} style={{ background: "none", border: "none", color: accent, fontFamily: "inherit", fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}>{all ? (en ? "Show less" : "Ver menos") : (en ? "See all" : "Ver todos")}</button>}
      </div>
      {shown.map(r => (
        <div key={r.userId} style={{ display: "flex", gap: 12, padding: "12px 0", borderTop: `1px solid ${line}` }}>
          <FriendAvatar src={r.info.avatar} name={r.info.name} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.info.name || "—"}</span>
              <span style={{ fontSize: 12, color: muted }}>{(() => { const o = STATUS_OPTIONS.find(x => x.id === r.userStatus); return o ? statusLabel(o, lang) : ""; })()}</span>
              <span style={{ marginLeft: "auto", fontSize: 13.5, fontWeight: 800, color: "#f5c04a" }}>{r.userRating ? `★ ${ratingText(r.userRating)}` : "—"}</span>
            </div>
            {r.review && <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 10, background: darkMode ? "rgba(255,255,255,0.04)" : "#f1f5f9", borderLeft: `3px solid ${accent}`, fontSize: 13, lineHeight: 1.55, color: text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.review}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
