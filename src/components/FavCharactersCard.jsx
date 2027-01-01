// Personagens favoritas (até 3): cartão na coluna da direita do perfil (PC) e secção no telemóvel.
import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { MAX_CHARS, addChar, removeChar, setCharFit, fitStyle, cleanFit } from "../lib/favCharacters";
import { ItemPicker } from "./ItemPicker";

const hueOf = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };

const HOVER_CSS = ".fc-open{cursor:pointer;transition:transform .15s ease}.fc-open:hover{transform:translateY(-3px)}.fc-open:hover .fc-name{text-decoration:underline}.fc-open:focus-visible{outline:2px solid currentColor;outline-offset:3px}";

function Portrait({ c, size }) {
  const h = hueOf(c.name);
  return (
    <div style={{ position: "relative", aspectRatio: "3 / 4", width: size, borderRadius: 3, overflow: "hidden", background: `linear-gradient(170deg, hsl(${h},40%,34%), hsl(${h + 20},45%,14%))`, boxShadow: "0 0 0 1px rgba(255,255,255,0.08)" }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800, color: "rgba(255,255,255,0.55)", pointerEvents: "none" }}>{c.name.charAt(0).toUpperCase()}</div>
      {c.img ? <img src={c.img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...fitStyle(c.fit) }} onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
    </div>
  );
}

export function FavCharactersCard({ chars = [], editable = false, onChange, lang = "pt", accent = "#4f7cf0", darkMode = true, panelBg = null, workerUrl, tmdbKey, library, onOpenMedia, isMobile = false }) {
  const en = lang === "en";
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [framing, setFraming] = useState(null); // personagem cuja imagem se está a ajustar
  if (!editable && !chars.length) return null;
  const muted = darkMode ? "#8b95a1" : "#64748b", text = darkMode ? "#e6edf3" : "#0f172a";
  const free = Math.max(0, MAX_CHARS - chars.length);
  const showSlots = editable && (editing || !chars.length);
  const box = { borderRadius: 10, padding: isMobile ? 16 : 20, boxSizing: "border-box", background: panelBg || (darkMode ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.8)"), border: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.1)"}`, color: text };
  const open = (c) => !!(c.mediaId && onOpenMedia && !editing);
  const link = { background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 800, color: accent };
  return (
    <section style={box} aria-label={en ? "Favourite characters" : "Personagens favoritas"}>
      <style>{HOVER_CSS}</style>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
        <h3 style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: muted, margin: 0 }}>{en ? "Favourite characters" : "Personagens favoritas"}</h3>
        {editable && chars.length > 0 && <button type="button" onClick={() => setEditing((v) => !v)} style={link}>{editing ? (en ? "Done" : "Concluído") : (en ? "Edit" : "Editar")}</button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${MAX_CHARS}, minmax(0, 1fr))`, gap: 10 }}>
        {chars.map((c) => (
          <div key={c.id} className={open(c) ? "fc-open" : undefined} {...(open(c) ? { role: "link", tabIndex: 0, onClick: () => onOpenMedia(c), onKeyDown: (e) => { if (e.key === "Enter") onOpenMedia(c); }, title: c.from } : {})} style={{ minWidth: 0 }}>
            <div style={{ position: "relative" }}>
              <Portrait c={c} />
              {editable && editing && c.img && (
                <button type="button" onClick={(e) => { e.stopPropagation(); setFraming(c); }} style={{ position: "absolute", left: 5, bottom: 5, padding: "3px 8px", borderRadius: 5, border: "none", background: "rgba(10,10,10,0.78)", color: "#f8fafc", cursor: "pointer", fontFamily: "inherit", fontSize: 11.5, fontWeight: 700, zIndex: 3 }}>{en ? "Adjust" : "Ajustar"}</button>
              )}
              {editable && editing && (
                <button type="button" aria-label={en ? "Remove" : "Remover"} onClick={(e) => { e.stopPropagation(); onChange && onChange(removeChar(chars, c.id)); }}
                  style={{ position: "absolute", top: 5, right: 5, width: 24, height: 24, borderRadius: 6, border: "none", background: "rgba(10,10,10,0.78)", color: "#f8fafc", cursor: "pointer", fontSize: 12, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
              )}
            </div>
            <div className="fc-name" style={{ fontSize: 12.5, fontWeight: 800, marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.name}>{c.name}</div>
            {c.from && <div style={{ fontSize: 11, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.from}>{c.from}</div>}
          </div>
        ))}
        {showSlots && Array.from({ length: free }).map((_, i) => (
          <button key={`s${i}`} type="button" onClick={() => setPicking(true)} aria-label={en ? "Add character" : "Adicionar personagem"} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", color: muted, textAlign: "left", minWidth: 0, alignSelf: "start" }}>
            <div style={{ aspectRatio: "3 / 4", borderRadius: 3, border: `1.5px dashed ${darkMode ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.25)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>+</div>
            <div style={{ fontSize: 12, fontWeight: 600, marginTop: 6 }}>{en ? "Add" : "Adicionar"}</div>
          </button>
        ))}
      </div>
      {editable && !chars.length && <div style={{ fontSize: 12, color: muted, marginTop: 12, lineHeight: 1.55 }}>{en ? "Choose up to 3 characters. Search the APIs or add one by hand." : "Escolhe até 3 personagens. Procura nas APIs ou adiciona uma à mão."}</div>}
      {framing && <FrameModal c={framing} en={en} accent={accent} darkMode={darkMode} onClose={() => setFraming(null)} onSave={(fit) => { onChange && onChange(setCharFit(chars, framing.id, fit)); setFraming(null); }} />}
      {picking && <CharPicker lang={lang} chars={chars} library={library} workerUrl={workerUrl} tmdbKey={tmdbKey} onChange={onChange} onClose={() => setPicking(false)} />}
    </section>
  );
}

// Escolha via ItemPicker (só separador Personagens + «À mão»), máx. 3 contando as já escolhidas
function CharPicker({ lang, chars, library, workerUrl, tmdbKey, onChange, onClose }) {
  const inList = chars.map((c) => ({ id: c.id, title: c.name, cover: c.img, subtitle: c.from }));
  const done = (picked) => {
    let next = chars;
    for (const it of picked) next = addChar(next, { id: it.id, name: it.title, img: it.cover || it.customCover || "", from: it.subtitle || "", mediaId: it.mediaId || "", mediaType: it.mediaType || "", mediaCover: it.mediaCover || "", medias: it.medias || [] });
    onChange && onChange(next);
    onClose();
  };
  return <ItemPicker title={lang === "en" ? "Choose favourite characters" : "Escolher personagens favoritas"} inList={inList} library={library} workerUrl={workerUrl} tmdbKey={tmdbKey} tabs={["personagens"]} initialTab="personagens" max={MAX_CHARS} manualKind="character" listLabel={{ pt: "Escolhidas", en: "Chosen" }} onDone={done} onClose={onClose} zIndex={300} />;
}

// Ajustar a imagem da personagem: arrastar para mover, barra para o zoom.
function FrameModal({ c, en, accent, darkMode, onClose, onSave }) {
  const start = cleanFit(c.fit) || { z: 1, x: 50, y: 50 };
  const [fit, setFit] = useState(start);
  const drag = useRef(null);
  const W = 240;
  const text = darkMode ? "#e6edf3" : "#0f172a", muted = darkMode ? "#8b95a1" : "#64748b";
  const down = (e) => { drag.current = { px: e.clientX, py: e.clientY, x: fit.x, y: fit.y }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    // arrastar a imagem para a direita mostra mais da esquerda: x diminui
    const k = 100 / (W * Math.max(fit.z - 1, 0.35)); // % por pixel: a imagem acompanha o dedo
    setFit((f) => ({ ...f, x: Math.min(100, Math.max(0, d.x - (e.clientX - d.px) * k)), y: Math.min(100, Math.max(0, d.y - (e.clientY - d.py) * k)) }));
  };
  const up = () => { drag.current = null; };
  const btn = { padding: "9px 16px", borderRadius: 8, border: `1px solid ${darkMode ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.2)"}`, background: "none", color: text, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 };
  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 320, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={en ? "Adjust image" : "Ajustar imagem"} style={{ width: 320, maxWidth: "100%", boxSizing: "border-box", borderRadius: 12, padding: 22, background: darkMode ? "#14181d" : "#ffffff", color: text, border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.12)"}`, boxShadow: "0 24px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 4 }}>{c.name}</div>
        <div style={{ fontSize: 12, color: muted, marginBottom: 14 }}>{en ? "Drag to move, use the bar to zoom." : "Arrasta para mover, usa a barra para o zoom."}</div>
        <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ position: "relative", width: W, aspectRatio: "3 / 4", margin: "0 auto", borderRadius: 3, overflow: "hidden", cursor: "grab", touchAction: "none", background: "#000" }}>
          <img src={c.img} alt="" draggable={false} referrerPolicy="no-referrer" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", userSelect: "none", ...fitStyle(fit) }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "16px 0 4px" }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: muted, minWidth: 34 }}>Zoom</span>
          <input type="range" min={1} max={3} step={0.05} value={fit.z} onChange={(e) => setFit((f) => ({ ...f, z: Number(e.target.value) }))} aria-label="Zoom" style={{ flex: 1, accentColor: accent }} />
          <span style={{ fontSize: 12, color: muted, minWidth: 36, textAlign: "right" }}>{Math.round(fit.z * 100)}%</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, gap: 8 }}>
          <button type="button" onClick={() => setFit({ z: 1, x: 50, y: 50 })} style={{ ...btn, border: "none", padding: "9px 0", color: muted }}>{en ? "Reset" : "Repor"}</button>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={onClose} style={btn}>{en ? "Cancel" : "Cancelar"}</button>
            <button type="button" onClick={() => onSave(cleanFit(fit))} style={{ ...btn, background: accent, borderColor: accent, color: "#fff" }}>{en ? "Save" : "Guardar"}</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
