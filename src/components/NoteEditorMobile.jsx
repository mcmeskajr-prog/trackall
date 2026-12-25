import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { MAX_REVIEW } from "../lib/reviews";

const Icon = ({ d, size = 13 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const PEN = <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>;
const LOCK = <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>;
const GLOBE = <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></>;

// Telemóvel: a nota/review é uma linha no modal; escrever abre um ecrã próprio (caixa grande, partilha por cima do teclado)
export function NoteEditorMobile({ title, text, shared, dirty, onText, onShared, onSave, onDiscard, accent, darkMode, lang }) {
  const en = lang === "en";
  const [open, setOpen] = useState(false);
  const taRef = useRef(null);
  const muted = "#8b949e";
  const txt = darkMode ? "#e6edf3" : "#0f172a";
  const line = darkMode ? "rgba(255,255,255,0.12)" : "#e2e8f0";
  const screenBg = darkMode ? "#0f1318" : "#ffffff";

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => { const el = taRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 60);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { clearTimeout(t); document.body.style.overflow = prev; };
  }, [open]);

  const close = () => {
    if (dirty) {
      if (window.confirm(en ? "Save your changes before leaving?" : "Guardar as alterações antes de sair?")) onSave(); else onDiscard && onDiscard();
    }
    setOpen(false);
  };
  const save = () => { onSave(); setOpen(false); };
  const state = shared ? (en ? "Public review" : "Review pública") : (en ? "Only you see it" : "Só tu vês");
  const trimmed = (text || "").trim();

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={{ position: "relative", textAlign: "left", width: "100%", boxSizing: "border-box", padding: "10px 36px 10px 12px", borderRadius: 10, fontFamily: "inherit", cursor: "pointer", border: `1px solid ${line}`, background: darkMode ? "rgba(255,255,255,0.04)" : "#f1f5f9", color: txt }}>
        <span style={{ position: "absolute", right: 12, top: 12, color: muted, display: "flex" }}><Icon d={PEN} /></span>
        {trimmed
          ? <span style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13.5, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{trimmed}</span>
          : <span style={{ fontSize: 13.5, color: muted }}>{en ? "Write a note or a review…" : "Escrever uma nota ou review…"}</span>}
        {trimmed && (
          <span style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 11.5, color: muted }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon d={shared ? GLOBE : LOCK} size={12} />{state}</span>
            <span>{dirty ? (en ? "Unsaved" : "Por guardar") : (en ? "Saved" : "Guardado")}</span>
          </span>
        )}
      </button>
      {open && createPortal(
        <div style={{ position: "fixed", inset: 0, zIndex: 1200, background: screenBg, display: "flex", flexDirection: "column", color: txt }}>
          <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 12, padding: "calc(8px + env(safe-area-inset-top)) 14px 8px", borderBottom: `1px solid ${line}` }}>
            <button type="button" onClick={close} aria-label={en ? "Close" : "Fechar"} style={{ width: 40, height: 40, border: "none", background: "none", color: muted, cursor: "pointer", fontSize: 22, fontFamily: "inherit" }}>✕</button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 800 }}>{en ? "Note / review" : "Nota / review"}</div>
              <div style={{ fontSize: 11.5, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
            </div>
            <button type="button" onClick={save} disabled={!dirty} style={{ padding: "9px 16px", borderRadius: 8, border: "none", fontFamily: "inherit", fontSize: 13, fontWeight: 800, cursor: dirty ? "pointer" : "default", background: dirty ? accent : (darkMode ? "rgba(255,255,255,0.08)" : "#e2e8f0"), color: dirty ? "#fff" : muted }}>{dirty ? (en ? "Save" : "Guardar") : (en ? "Saved" : "Guardado")}</button>
          </div>
          <textarea ref={taRef} value={text} onChange={(e) => onText(shared ? e.target.value.slice(0, MAX_REVIEW) : e.target.value)} autoComplete="off" autoCorrect="on"
            placeholder={en ? "Write a note or a review…" : "Escreve uma nota ou uma review…"}
            style={{ flex: 1, minHeight: 0, width: "100%", boxSizing: "border-box", padding: 16, border: "none", outline: "none", resize: "none", background: "transparent", color: txt, fontFamily: "inherit", fontSize: 15.5, lineHeight: 1.6 }} />
          <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 12, padding: "12px 16px calc(12px + env(safe-area-inset-bottom))", borderTop: `1px solid ${line}`, background: screenBg }}>
            <button type="button" role="checkbox" aria-checked={shared} onClick={() => onShared(!shared)} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: txt }}>
              <span aria-hidden style={{ width: 20, height: 20, borderRadius: 5, boxSizing: "border-box", flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${shared ? accent : muted}`, background: shared ? accent : "transparent" }}>
                {shared && <svg width="12" height="12" viewBox="0 0 10 10" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 5.2l2 2L8 3" /></svg>}
              </span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 800 }}>{en ? "Share with friends" : "Partilhar com amigos"}</span>
                <span style={{ display: "block", fontSize: 11.5, color: muted, marginTop: 1 }}>{shared ? (en ? "Friends see this review on your profile and in the feed." : "Os amigos veem esta review no teu perfil e no feed.") : (en ? "Only you see this note." : "Só tu vês esta nota.")}</span>
              </span>
            </button>
            {shared && <span style={{ fontSize: 11.5, color: muted, flex: "none" }}>{text.length}/{MAX_REVIEW}</span>}
          </div>
        </div>, document.body)}
    </>
  );
}
