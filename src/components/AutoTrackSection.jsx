import { useEffect, useState, useCallback } from "react";
import { supabase, supa } from "../config/supabase";

// ─── Track automático (Definições) ───
// A sincronização corre fora da app (GitHub Actions) e guarda estado e registo na linha especial "__autotrack__".
// Aqui só se vê o que fez, se decide a fila e se desfaz. A secção só aparece se essa linha existir.
const STATE_ID = "__autotrack__";

export function useAutoTrackState(userId) {
  const [state, setState] = useState(null); // null = ainda não há sincronização (ou a carregar)
  useEffect(() => {
    let live = true;
    if (!userId) { setState(null); return undefined; }
    supabase.from("library").select("data").eq("user_id", userId).eq("media_id", STATE_ID).maybeSingle()
      .then(r => { if (live) setState(r?.data?.data || null); }, () => {});
    return () => { live = false; };
  }, [userId]);
  const save = useCallback(async (next) => {
    setState(next);
    try { await supa.upsertLibraryItem(userId, STATE_ID, next); } catch (e) { console.error("[TrackAll] autotrack:", e?.message || e); }
  }, [userId]);
  return [state, save];
}

const ago = (ts, en) => {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (m < 2) return en ? "just now" : "agora mesmo";
  if (m < 60) return en ? `${m} min ago` : `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return en ? `${h} h ago` : `há ${h} h`;
  const d = Math.round(h / 24);
  return en ? `${d} d ago` : (d === 1 ? "ontem" : `há ${d} dias`);
};
const STATUS_PT = { planejado: "Planejado", assistindo: "Assistindo", completo: "Completo", pausado: "Pausado", dropado: "Dropado" };
const STATUS_EN = { planejado: "Planned", assistindo: "In progress", completo: "Completed", pausado: "Paused", dropado: "Dropped" };

export function AutoTrackSection({ state, onSave, library, onSaveLibrary, accent, darkMode, isMobileDevice, lang }) {
  const en = lang === "en";
  const st = (k) => (en ? STATUS_EN : STATUS_PT)[k] || k || "";
  const [confirmAt, setConfirmAt] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const text = darkMode ? "#e6edf3" : "#0f172a", sub = darkMode ? "#9aa6b2" : "#475569";
  const line = darkMode ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.1)";
  const enabled = state.enabled !== false;
  const log = state.log || [];
  const queue = state.queue || [];
  const lastDay = log.filter(e => !e.undone && Date.now() - e.at < 86400000).length;
  const linkBtn = { background: "none", border: "none", padding: "8px 0", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: accent };
  const sectionTitle = (t, n) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "24px 0 4px" }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", color: "#8b95a1", textTransform: "uppercase" }}>{t}</div>
      <div style={{ fontSize: 12, color: sub, fontWeight: 700 }}>{n}</div>
    </div>
  );
  const cover = (key) => {
    const it = library[key];
    const src = it?.customCover || it?.cover || it?.thumbnailUrl;
    return <div style={{ width: 34, height: 51, borderRadius: 3, flex: "none", background: src ? `center/cover url(${src})` : (darkMode ? "#1c232d" : "#e2e8f0") }} />;
  };

  const toggle = () => onSave({ ...state, enabled: !enabled });
  const resolveLink = (q, key) => onSave({ ...state, links: { ...(state.links || {}), [q.remoteId]: key }, queue: queue.filter(x => x.remoteId !== q.remoteId) });
  const resolveIgnore = (q) => onSave({ ...state, ignored: { ...(state.ignored || {}), [q.remoteId]: true }, queue: queue.filter(x => x.remoteId !== q.remoteId) });

  const markUndone = (e) => onSave({ ...state, log: log.map(x => x === e ? { ...x, undone: true } : x) });
  const doUndo = (e) => {
    const cur = library[e.id];
    let lib = library;
    if (cur && e.kind === "add") { lib = { ...library }; delete lib[e.id]; }
    else if (cur && e.kind === "status") {
      const back = { ...cur, userStatus: e.from || "planejado" };
      if (e.completedAt && cur.completedAt === e.completedAt) delete back.completedAt;
      lib = { ...library, [e.id]: back };
    }
    if (lib !== library) onSaveLibrary(lib);
    markUndone(e); setConfirmAt(null);
  };
  const touched = (e) => { // mexeste nesta obra depois da mudança automática?
    const cur = library[e.id];
    return !!cur && (cur.userStatus !== e.to || (e.kind === "add" && (cur.userRating || 0) > 0));
  };
  const onUndo = (e) => { if (touched(e) && confirmAt !== e.at + e.id) setConfirmAt(e.at + e.id); else doUndo(e); };

  const shown = showAll ? [...log].reverse() : [...log].reverse().slice(0, 8);

  return (
    <div style={{ color: text }}>
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{en ? "Auto tracking" : "Track automático"}</div>
          <div style={{ fontSize: 12.5, color: sub, marginTop: 3, lineHeight: 1.45 }}>
            {!enabled ? (en ? "Off · does not run or write anything" : "Desligado · não corre nem escreve nada")
              : state.lastRun ? `${en ? "Last run" : "Última corrida"} ${ago(state.lastRun, en)} · ${lastDay ? (en ? `${lastDay} changes in the last 24 h` : `${lastDay} mudanças nas últimas 24 h`) : (en ? "all up to date" : "tudo em dia")}`
              : (en ? "Waiting for the first run" : "À espera da primeira corrida")}
          </div>
        </div>
        <button type="button" role="switch" aria-checked={enabled} aria-label={en ? "Auto tracking" : "Track automático"} onClick={toggle}
          style={{ width: 44, height: 26, borderRadius: 99, border: "none", padding: 0, position: "relative", flex: "none", cursor: "pointer", background: enabled ? accent : (darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.18)") }}>
          <span style={{ position: "absolute", top: 3, left: enabled ? 21 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left .15s" }} />
        </button>
      </div>
      <div style={{ fontSize: 12.5, color: sub, lineHeight: 1.5, marginTop: 10 }}>
        {en ? "Reads your AniList every hour and updates the library. It never lowers a status or touches your ratings, favorites or Hall of Fame."
            : "Lê o teu AniList de hora a hora e atualiza a biblioteca. Nunca baixa um estado nem mexe nas tuas notas, favoritos ou Hall of Fame."}
      </div>

      {queue.length > 0 && (<>
        {sectionTitle(en ? "To decide" : "Para decidir", queue.length)}
        {queue.map(q => (
          <div key={q.remoteId} style={{ borderBottom: `1px solid ${line}`, paddingTop: 12 }}>
            <div style={{ paddingBottom: 10 }}>
              <div style={{ fontSize: 14.5, fontWeight: 700 }}>{q.title}</div>
              <div style={{ fontSize: 12, color: sub, marginTop: 3 }}>{en ? "More than one with this name. Which is yours?" : "Mais de uma com este nome. Qual é a tua?"}</div>
            </div>
            {(q.candidates || []).filter(k => library[k]).map(k => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderTop: `1px solid ${line}` }}>
                {cover(k)}
                <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{library[k].title}</div>
                <button type="button" onClick={() => resolveLink(q, k)} style={linkBtn}>{en ? "This one" : "É esta"}</button>
              </div>
            ))}
            <div style={{ borderTop: `1px solid ${line}` }}>
              <button type="button" onClick={() => resolveIgnore(q)} style={{ ...linkBtn, color: sub }}>{en ? "Ignore this one" : "Ignorar esta"}</button>
            </div>
          </div>
        ))}
      </>)}

      {sectionTitle(en ? "Latest changes" : "Últimas mudanças", log.length)}
      {log.length === 0 ? (
        <div style={{ padding: "34px 10px", textAlign: "center" }}>
          <div style={{ fontSize: 15, fontWeight: 800 }}>{en ? "No changes yet" : "Sem mudanças ainda"}</div>
          <div style={{ fontSize: 12.5, color: sub, marginTop: 6, lineHeight: 1.5 }}>{en ? "When you read something in Mihon and AniList changes, it shows up here. You can undo any change." : "Quando leres algo no Mihon e o AniList mudar, aparece aqui. Podes desfazer qualquer mudança."}</div>
        </div>
      ) : shown.map((e, i) => {
        const key = e.at + e.id;
        return (
          <div key={key + i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: i < shown.length - 1 ? `1px solid ${line}` : "none", opacity: e.undone ? 0.5 : 1 }}>
            {cover(e.id)}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.title}</div>
              <div style={{ fontSize: 12, color: sub, marginTop: 4 }}>
                {e.kind === "add" ? <><b style={{ color: accent }}>{en ? "New" : "Novo"}</b> · <b style={{ color: text }}>{st(e.to)}</b></> : <b style={{ color: text }}>{st(e.from)} → {st(e.to)}</b>}
                {" · "}{ago(e.at, en)}
              </div>
              {confirmAt === key && <div style={{ fontSize: 12, color: "#f59e0b", marginTop: 4 }}>{en ? "You changed this since. Undo anyway?" : "Mexeste nesta obra depois. Desfazer mesmo assim?"}</div>}
            </div>
            {e.undone ? <span style={{ fontSize: 12, color: sub }}>{en ? "Undone" : "Desfeito"}</span>
              : confirmAt === key ? <div style={{ display: "flex", gap: 12 }}><button type="button" onClick={() => doUndo(e)} style={linkBtn}>{en ? "Yes" : "Sim"}</button><button type="button" onClick={() => setConfirmAt(null)} style={{ ...linkBtn, color: sub }}>{en ? "No" : "Não"}</button></div>
              : <button type="button" onClick={() => onUndo(e)} style={linkBtn}>{en ? "Undo" : "Desfazer"}</button>}
          </div>
        );
      })}
      {log.length > 8 && <button type="button" onClick={() => setShowAll(v => !v)} style={{ ...linkBtn, color: sub, marginTop: 8 }}>{showAll ? (en ? "Show less" : "Ver menos") : (en ? `See all (${log.length})` : `Ver tudo (${log.length})`)}</button>}
    </div>
  );
}
