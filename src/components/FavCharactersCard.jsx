// Personagens favoritas (até 3). variant "tiles": mosaicos 2:3 como o Hall of Fame (chip "Personagens" dos Favoritos, PC); "card": cartão (telemóvel).
import { useState } from "react";
import { MAX_CHARS, addChar, removeChar } from "../lib/favCharacters";
import { ItemPicker } from "./ItemPicker";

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

export function FavCharactersCard({ chars = [], editable = false, onChange, lang = "pt", accent = "#4f7cf0", darkMode = true, panelBg = null, workerUrl, tmdbKey, library, isMobile = false, variant = "card", cols = 7, gap = 12 }) {
  const en = lang === "en";
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  if (!editable && !chars.length) return null;
  const muted = darkMode ? "#8b95a1" : "#64748b", text = darkMode ? "#e6edf3" : "#0f172a";
  const free = Math.max(0, MAX_CHARS - chars.length);
  const showSlots = editable && (editing || !chars.length);
  const box = { borderRadius: 10, padding: isMobile ? 16 : 20, boxSizing: "border-box", background: panelBg || (darkMode ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.8)"), border: `1px solid ${darkMode ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.1)"}`, color: text };
  const link = { background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 800, color: accent };
  if (variant === "tiles") {
    const hair = darkMode ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)";
    return (
      <div aria-label={en ? "Favourite characters" : "Personagens favoritas"}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: muted }}>
          {en ? "Characters" : "Personagens"}
          <span style={{ fontWeight: 600, opacity: 0.7 }}>{chars.length}/{MAX_CHARS}</span>
          <span style={{ flex: 1, height: 1, background: hair }} />
          {editable && chars.length > 0 && <button type="button" onClick={() => setEditing((v) => !v)} style={{ ...link, letterSpacing: 0, textTransform: "none" }}>{editing ? (en ? "Done" : "Concluído") : (en ? "Edit" : "Editar")}</button>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap }}>
          {chars.map((c) => (
            <div key={c.id} title={c.from ? `${c.name} · ${c.from}` : c.name} style={{ position: "relative", aspectRatio: "2 / 3", borderRadius: 3, overflow: "hidden", boxShadow: "0 12px 24px -10px rgba(0,0,0,0.7)", background: `linear-gradient(170deg, hsl(${hueOf(c.name)},40%,34%), hsl(${hueOf(c.name) + 20},45%,14%))` }}>
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800, color: "rgba(255,255,255,0.5)" }}>{c.name.charAt(0).toUpperCase()}</div>
              {c.img ? <img src={c.img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "34px 8px 8px", background: "linear-gradient(to top, rgba(0,0,0,0.88), transparent)", pointerEvents: "none" }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#fff", lineHeight: 1.25, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{c.name}</div>
                {c.from && <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.7)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.from}</div>}
              </div>
              {editable && editing && (
                <button type="button" aria-label={en ? "Remove" : "Remover"} onClick={() => onChange && onChange(removeChar(chars, c.id))}
                  style={{ position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: 6, border: "none", background: "rgba(10,10,10,0.78)", color: "#f8fafc", cursor: "pointer", fontSize: 12, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
              )}
            </div>
          ))}
          {editable && free > 0 && (editing || !chars.length) && Array.from({ length: free }).map((_, i) => (
            <button key={`s${i}`} type="button" onClick={() => setPicking(true)} aria-label={en ? "Add character" : "Adicionar personagem"}
              style={{ aspectRatio: "2 / 3", borderRadius: 3, border: `1.5px dashed ${darkMode ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.25)"}`, background: "none", color: muted, cursor: "pointer", fontFamily: "inherit", fontSize: 22, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
          ))}
        </div>
        {editable && !chars.length && <div style={{ fontSize: 12, color: muted, marginTop: 12 }}>{en ? "Choose up to 3 characters. Search the APIs or add one by hand." : "Escolhe até 3 personagens. Procura nas APIs ou adiciona uma à mão."}</div>}
        {picking && <CharPicker lang={lang} chars={chars} free={free} library={library} workerUrl={workerUrl} tmdbKey={tmdbKey} onChange={onChange} onClose={() => setPicking(false)} />}
      </div>
    );
  }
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
      {picking && <CharPicker lang={lang} chars={chars} free={free} library={library} workerUrl={workerUrl} tmdbKey={tmdbKey} onChange={onChange} onClose={() => setPicking(false)} />}
    </section>
  );
}

// Escolha via ItemPicker (só separador Personagens + Manual, máx. 3 contando as já escolhidas)
function CharPicker({ lang, chars, library, workerUrl, tmdbKey, onChange, onClose }) {
  const inList = chars.map((c) => ({ id: c.id, title: c.name, cover: c.img, subtitle: c.from }));
  const done = (picked) => {
    let next = chars;
    for (const it of picked) next = addChar(next, { id: it.id, name: it.title, img: it.cover || it.customCover || "", from: it.subtitle || "" });
    onChange && onChange(next);
    onClose();
  };
  return <ItemPicker title={lang === "en" ? "Choose favourite characters" : "Escolher personagens favoritas"} inList={inList} library={library} workerUrl={workerUrl} tmdbKey={tmdbKey} tabs={["personagens"]} initialTab="personagens" max={MAX_CHARS} manualKind="character" listLabel={{ pt: "Escolhidas", en: "Chosen" }} onDone={done} onClose={onClose} zIndex={300} />;
}
