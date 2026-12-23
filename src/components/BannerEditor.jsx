import { useRef, useState } from "react";
import { ColorPicker, PICKER_SUGGESTIONS } from "./ColorPicker";
import { useTheme } from "../contexts/ThemeContext";
import { BannerFraming } from "./BannerFraming";
import { useBannerPalette } from "../lib/bannerColors";

// Editor do banner (no "Editar perfil"): imagem, cores tiradas do banner, e 3 controlos.
// A pré-visualização é o mesmo componente que o perfil usa no telemóvel → o que vês é o que fica.
export function BannerEditor({ url, style, onStyle, onFile, onRemove, uploading, hide, onHide, lang, avatar, name }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
  const en = lang === "en";
  const fileRef = useRef();
  const [picker, setPicker] = useState(false);
  const [fxOpen, setFxOpen] = useState(false);
  const palette = useBannerPalette(url);
  const line = darkMode ? "#30363d" : "#e2e8f0";
  const muted = darkMode ? "#8b949e" : "#64748b";
  const text = darkMode ? "#e6edf3" : "#0f172a";
  const set = (k, v) => onStyle({ ...style, [k]: v });
  const swatches = palette ? [{ id: "auto", hex: "", label: "Auto" }, ...palette.map((p, i) => ({ ...p, label: [en ? "Dominant" : "Dominante", en ? "Vibrant" : "Vibrante", en ? "Muted" : "Suave", en ? "Dark" : "Escura", en ? "Darkest" : "Mais escura"][i] }))] : [];
  const slider = (k, label, min, max, fmt) => (
    <label style={{ display: "block", marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: muted, marginBottom: 4 }}><span>{label}</span><span style={{ color: text, fontWeight: 700 }}>{fmt(style[k])}</span></div>
      <input type="range" min={min} max={max} value={style[k] ?? 100} onChange={(e) => set(k, Number(e.target.value))} style={{ width: "100%", accentColor: accent }} />
    </label>
  );
  const btn = { padding: "8px 14px", borderRadius: 10, fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, cursor: "pointer", border: `1px solid ${line}`, background: "transparent", color: text };
  return (
    <div style={{ textAlign: "left", padding: 14, borderRadius: 14, border: `1px solid ${line}`, background: darkMode ? "#0d1117" : "#f8fafc" }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: text, marginBottom: 4 }}>{en ? "Banner" : "Banner"}</div>
      <input type="file" accept="image/*" ref={fileRef} onChange={(e) => { onFile(e); e.target.value = ""; }} style={{ display: "none" }} />
      {!url ? (
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} style={{ ...btn, width: "100%", padding: "22px 10px", borderStyle: "dashed", color: muted }}>{uploading ? (en ? "Uploading…" : "A enviar…") : (en ? "+ Add banner image" : "+ Adicionar imagem de banner")}</button>
      ) : (
        <>
          <BannerFraming url={url} style={style} onStyle={onStyle} lang={lang} hideMobile={hide} onHideMobile={onHide} />
          <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, cursor: "pointer" }}>
            <input type="checkbox" checked={style.a !== 0} onChange={(e) => set("a", e.target.checked ? 1 : 0)} style={{ width: 16, height: 16, accentColor: accent }} />
            <span style={{ fontSize: 12.5, color: muted }}>{en ? "Use the banner colour as the app accent colour" : "Usar a cor do banner como cor de destaque da app"}</span>
          </label>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} style={btn}>{uploading ? (en ? "Uploading…" : "A enviar…") : (en ? "Change image" : "Trocar imagem")}</button>
            <button type="button" onClick={onRemove} style={{ ...btn, color: "#f87171", borderColor: "#ef444455" }}>{en ? "Remove" : "Remover"}</button>
          </div>
          <button type="button" onClick={() => setFxOpen((v) => !v)} aria-expanded={fxOpen} style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 18, paddingTop: 14, paddingBottom: 0, paddingLeft: 0, paddingRight: 0, border: "none", borderTop: `1px solid ${line}`, background: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: text }}>{en ? "Colours and effects" : "Cores e efeitos"}</span>
            <span style={{ fontSize: 12, color: muted }}>{!isMobileDevice && (en ? "colours from the banner, tint, brightness " : "cores tiradas do banner, mistura, brilho ")}{fxOpen ? "⌃" : "›"}</span>
          </button>
          {fxOpen && (<div>
          <div style={{ marginTop: 16, fontSize: 12, color: muted }}>{en ? "Colours picked from the banner" : "Cores tiradas do banner"}</div>
          <div style={{ display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
            {swatches.map((sw) => {
              const on = (style.c || "") === sw.hex;
              return (
                <button key={sw.id} type="button" title={sw.label} aria-label={sw.label} onClick={() => set("c", sw.hex)} style={{ width: 36, height: 36, borderRadius: "50%", cursor: "pointer", padding: 0, fontSize: 10, fontWeight: 800, color: text,
                  background: sw.hex ? `#${sw.hex}` : "transparent", border: `2px solid ${on ? accent : line}`, boxShadow: on ? `0 0 0 2px ${accent}55` : "none" }}>{sw.hex ? "" : "A"}</button>
              );
            })}
            {style.c && !swatches.some((sw) => sw.hex === style.c) && (
              <button type="button" aria-label="Custom" onClick={() => setPicker(true)} style={{ width: 36, height: 36, borderRadius: "50%", cursor: "pointer", padding: 0, background: `#${style.c}`, border: `2px solid ${accent}`, boxShadow: `0 0 0 2px ${accent}55` }} />
            )}
            <button type="button" title={en ? "Custom colour" : "Cor à escolha"} aria-label={en ? "Custom colour" : "Cor à escolha"} onClick={() => setPicker((v) => !v)}
              style={{ width: 36, height: 36, borderRadius: "50%", border: `2px dashed ${picker ? accent : line}`, background: "transparent", cursor: "pointer", color: picker ? accent : muted, fontSize: 18, lineHeight: 1, padding: 0 }}>{picker ? "×" : "+"}</button>
          </div>
          {picker && <ColorPicker value={style.c || (palette?.[0]?.hex) || "808080"} onChange={(hex) => set("c", hex)} suggestions={PICKER_SUGGESTIONS} lang={lang} />}
          {slider("m", en ? "Tint strength" : "Mistura da cor", 0, 100, (v) => `${v}%`)}
          {slider("d", en ? "Darken towards the bottom" : "Escurecer ao descer", 0, 100, (v) => v === 0 ? (en ? "none" : "nada") : `${v}%`)}
          {slider("b", en ? "Brightness" : "Brilho", 60, 140, (v) => `${v}%`)}
          <button type="button" onClick={() => onStyle({ c: "", m: 70, d: 55, b: 100, a: 1, g: style.g, fx: 50, fy: 50, z: 100 })} style={{ ...btn, marginTop: 12, fontSize: 11.5, padding: "6px 12px", color: muted }}>{en ? "Reset style" : "Repor estilo"}</button>
          </div>)}
        </>
      )}
    </div>
  );
}
