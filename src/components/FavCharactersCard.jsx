// Personagens favoritas (até 3): cartão na coluna da direita do perfil (PC) e secção no telemóvel.
import { useState } from "react";
import { MAX_CHARS, addChar, removeChar } from "../lib/favCharacters";
import { FavCharacterPicker } from "./FavCharacterPicker";

const hueOf = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };

function Portrait({ c, size }) {
  const h = hueOf(c.name);
  return (
    <div style={{ position: "relative", aspectRatio: "3 / 4", width: size, borderRadius: 3, overflow: "hidden", background: `linear-gradient(170deg, hsl(${h},40%,34%), hsl(${h + 20},45%,14%))`, boxShadow: "0 0 0 1px rgba(255,255,255,0.08)" }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800, color: "rgba(255,255,255,0.55)", pointerEvents: "none" }}>{c.name.charAt(0).toUpperCase()}</div>
      {c.img ? <img src={c.img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
    </div>
  );
}

export function FavCharactersCard({ chars = [], editable = false, onChange, lang = "pt", accent = "#4f7cf0", darkMode = true, panelBg = null, workerUrl, onUploadImage, isMobile = false }) {
  const en = lang === "en";
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  if (!editable && !chars.length) return null;
  const muted = darkMode ? "#8b95a1" : "#64748b", text = darkMode ? "#e6edf3" : "#0f172a";
  const free = Math.max(0, MAX_CHARS - chars.length);
  const showSlots = editable && (editing || !chars.length);
  const box = { borderRadius: 10, padding: isMobile ? 16 : 20, boxSizing: "border-box", background: panelBg || (darkMode ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.8)"), border: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.1)"}`, color: text };
  const link = { background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 800, color: accent };
  return (
    <section style={box} aria-label={en ? "Favourite characters" : "Personagens favoritas"}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
        <h3 style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: muted, margin: 0 }}>{en ? "Favourite characters" : "Personagens favoritas"}</h3>
        {editable && chars.length > 0 && <button type="button" onClick={() => setEditing((v) => !v)} style={link}>{editing ? (en ? "Done" : "Concluído") : (en ? "Edit" : "Editar")}</button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${MAX_CHARS}, minmax(0, 1fr))`, gap: 10 }}>
        {chars.map((c) => (
          <div key={c.id} style={{ minWidth: 0 }}>
            <div style={{ position: "relative" }}>
              <Portrait c={c} />
              {editable && editing && (
                <button type="button" aria-label={en ? "Remove" : "Remover"} onClick={() => onChange && onChange(removeChar(chars, c.id))}
                  style={{ position: "absolute", top: 5, right: 5, width: 24, height: 24, borderRadius: 6, border: "none", background: "rgba(10,10,10,0.78)", color: "#f8fafc", cursor: "pointer", fontSize: 12, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
              )}
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.name}>{c.name}</div>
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
      {picking && <FavCharacterPicker lang={lang} accent={accent} workerUrl={workerUrl} onUploadImage={onUploadImage} remaining={free} onClose={() => setPicking(false)}
        onPick={(c) => { onChange && onChange(addChar(chars, { ...c, id: c.id || `m-${Date.now()}` })); setPicking(false); }} />}
    </section>
  );
}
