// Personagens favoritas (até 3): cartão na coluna da direita do perfil (PC) e secção no telemóvel.
import { useState } from "react";
import { MAX_CHARS, addChar, removeChar, setCharFit, fitStyle } from "../lib/favCharacters";
import { FrameModal } from "./CharFrameModal";
import { ItemPicker } from "./ItemPicker";

const hueOf = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };

const HOVER_CSS = ".fc-open{cursor:pointer;transition:transform .15s ease}.fc-open:hover{transform:translateY(-3px)}.fc-open:hover .fc-name{text-decoration:underline}.fc-open:focus-visible{outline:2px solid currentColor;outline-offset:3px}";

function Portrait({ c, size, ratio = "3 / 4" }) {
  const h = hueOf(c.name);
  return (
    <div style={{ position: "relative", aspectRatio: ratio, width: size, borderRadius: 3, overflow: "hidden", background: `linear-gradient(170deg, hsl(${h},40%,34%), hsl(${h + 20},45%,14%))`, boxShadow: "0 0 0 1px rgba(255,255,255,0.08)" }}>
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
  const box = isMobile ? { boxSizing: "border-box" } : { borderRadius: 10, padding: 20, boxSizing: "border-box", background: panelBg || (darkMode ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.8)"), border: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.1)"}`, color: text };
  const open = (c) => !!(c.mediaId && onOpenMedia && !editing);
  const link = { background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 800, color: accent };
  return (
    <section style={box} aria-label={en ? "Favourite characters" : "Personagens favoritas"}>
      <style>{HOVER_CSS}</style>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: isMobile ? 12 : 14 }}>
        <h3 style={isMobile ? { fontSize: 18, fontWeight: 800, color: text, margin: 0 } : { fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: muted, margin: 0 }}>{en ? "Favourite characters" : "Personagens favoritas"}</h3>
        {editable && chars.length > 0 && <button type="button" onClick={() => setEditing((v) => !v)} style={link}>{editing ? (en ? "Done" : "Concluído") : (en ? "Edit" : "Editar")}</button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${MAX_CHARS}, minmax(0, 1fr))`, gap: isMobile ? 8 : 10 }}>
        {chars.map((c) => (
          <div key={c.id} className={open(c) ? "fc-open" : undefined} {...(open(c) ? { role: "link", tabIndex: 0, onClick: () => onOpenMedia(c), onKeyDown: (e) => { if (e.key === "Enter") onOpenMedia(c); }, title: c.from } : {})} style={{ minWidth: 0 }}>
            <div style={{ position: "relative" }}>
              <Portrait c={c} ratio={isMobile ? "2 / 3" : "3 / 4"} />
              {isMobile && (
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "28px 7px 7px", background: "linear-gradient(to top, rgba(0,0,0,0.9), transparent)", borderRadius: "0 0 3px 3px", pointerEvents: "none" }}>
                  <div className="fc-name" style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.2, color: "#fff", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{c.name}</div>
                  {c.from && <div style={{ fontSize: 10, color: "rgba(255,255,255,0.72)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.from}</div>}
                </div>
              )}
              {editable && editing && c.img && (
                <button type="button" onClick={(e) => { e.stopPropagation(); setFraming(c); }} style={{ position: "absolute", left: 5, ...(isMobile ? { top: 5 } : { bottom: 5 }), padding: "3px 8px", borderRadius: 5, border: "none", background: "rgba(10,10,10,0.78)", color: "#f8fafc", cursor: "pointer", fontFamily: "inherit", fontSize: 11.5, fontWeight: 700, zIndex: 3 }}>{en ? "Adjust" : "Ajustar"}</button>
              )}
              {editable && editing && (
                <button type="button" aria-label={en ? "Remove" : "Remover"} onClick={(e) => { e.stopPropagation(); onChange && onChange(removeChar(chars, c.id)); }}
                  style={{ position: "absolute", top: 5, right: 5, width: 24, height: 24, borderRadius: 6, border: "none", background: "rgba(10,10,10,0.78)", color: "#f8fafc", cursor: "pointer", fontSize: 12, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
              )}
            </div>
            {!isMobile && <div className="fc-name" style={{ fontSize: 12.5, fontWeight: 800, marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.name}>{c.name}</div>}
            {!isMobile && c.from && <div style={{ fontSize: 11, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.from}>{c.from}</div>}
          </div>
        ))}
        {showSlots && Array.from({ length: free }).map((_, i) => (
          <button key={`s${i}`} type="button" onClick={() => setPicking(true)} aria-label={en ? "Add character" : "Adicionar personagem"} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", color: muted, textAlign: "left", minWidth: 0, alignSelf: "start" }}>
            <div style={{ aspectRatio: isMobile ? "2 / 3" : "3 / 4", borderRadius: 3, border: `1.5px dashed ${darkMode ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.25)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>+</div>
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
    for (const it of picked) next = addChar(next, { id: it.id, name: it.title, img: it.cover || it.customCover || "", from: it.subtitle || "", mediaId: it.mediaId || "", mediaType: it.mediaType || "", mediaCover: it.mediaCover || "", medias: it.medias || [], fit: it.fit });
    onChange && onChange(next);
    onClose();
  };
  return <ItemPicker title={lang === "en" ? "Choose favourite characters" : "Escolher personagens favoritas"} inList={inList} library={library} workerUrl={workerUrl} tmdbKey={tmdbKey} tabs={["personagens"]} initialTab="personagens" max={MAX_CHARS} manualKind="character" listLabel={{ pt: "Escolhidas", en: "Chosen" }} onDone={done} onClose={onClose} zIndex={300} />;
}
