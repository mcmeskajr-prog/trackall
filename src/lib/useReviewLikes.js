import { useState, useEffect, useCallback, useMemo } from "react";
import { supa } from "../config/supabase";

// Chave do alvo de um like numa review: «<dono>:<id do item>»
export const reviewKey = (ownerId, mediaId) => `${ownerId}:${mediaId}`;

// Likes das reviews de uma lista de alvos [{ ownerId, mediaId }]. userId = quem está a ver.
export function useReviewLikes(userId, targets) {
  const keys = useMemo(() => [...new Set((targets || []).filter(t => t?.ownerId && t?.mediaId).map(t => reviewKey(t.ownerId, t.mediaId)))], [targets]);
  const sig = keys.join("|");
  const [counts, setCounts] = useState({});
  const [mine, setMine] = useState([]);

  useEffect(() => {
    let dead = false;
    if (!userId || !keys.length) { setCounts({}); setMine([]); return; }
    (async () => {
      const [c, m] = await Promise.all([supa.getLikeCounts("review", keys), supa.getMyLikes(userId, "review")]);
      if (!dead) { setCounts(c); setMine(m); }
    })();
    return () => { dead = true; };
  }, [userId, sig]);

  const toggle = useCallback(async (ownerId, mediaId) => {
    if (!userId || ownerId === userId) return;
    const k = reviewKey(ownerId, mediaId);
    const res = await supa.toggleLike(userId, "review", k, ownerId);
    if (res === null) return;
    setMine(prev => res ? [...prev, k] : prev.filter(x => x !== k));
    setCounts(prev => ({ ...prev, [k]: Math.max(0, (prev[k] || 0) + (res ? 1 : -1)) }));
  }, [userId]);

  return { count: (o, m) => counts[reviewKey(o, m)] || 0, liked: (o, m) => mine.includes(reviewKey(o, m)), toggle };
}
