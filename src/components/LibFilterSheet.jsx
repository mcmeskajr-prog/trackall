import { useState } from "react";
import { createPortal } from "react-dom";
import { STATUS_OPTIONS, statusLabel } from "../config/constants";
import { useLang } from "../contexts/LangContext";
import { useTheme } from "../contexts/ThemeContext";

// Folha «Filtros» da Biblioteca (telemóvel): estado, ordenar, género, nota mínima e pesquisa.
// A barra «Mostrar N» está colada ao fundo da folha (de ponta a ponta, sem flutuar).
export function LibFilterSheet({ onClose, count, onClear, activeCount, filterStatus, setFilterStatus, libSort, setLibSort, filterMinRating, setFilterMinRating, filterGenre, setFilterGenre, libSearch, setLibSearch, genres }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
  const { lang, useT } = useLang();
  const en = lang === "en";
  const [moreGenres, setMoreGenres] = useState(false);
  const fg = darkMode ? "#e6edf3" : "#0f172a";
  const muted = darkMode ? "#8b949e" : "#57606a";
  const line = darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0";
  const sheetBg = darkMode ? "#12161c" : "#ffffff";
  const textOn = (() => { const r = parseInt(accent.slice(1, 3), 16) / 255, g = parseInt(accent.slice(3, 5), 16) / 255, b = parseInt(accent.slice(5, 7), 16) / 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#111" : "#fff"; })();

  const chip = (on, label, onClick) => (
    <button type="button" key={label} onClick={onClick} style={{ padding: "9px 14px", borderRadius: 8, fontFamily: "inherit", fontSize: 13.5, fontWeight: 700, cursor: "pointer", WebkitTapHighlightColor: "transparent",
      border: `1px solid ${on ? (darkMode ? "rgba(255,255,255,0.3)" : "#0f172a") : line}`, background: on ? (darkMode ? "rgba(255,255,255,0.14)" : "#0f172a") : "transparent", color: on ? (darkMode ? "#fff" : "#fff") : muted }}>{label}</button>
  );
  const lab = (t) => <div style={{ fontSize: 14, fontWeight: 800, color: fg, margin: "22px 0 10px" }}>{t}</div>;
  const shownGenres = moreGenres ? genres : genres.slice(0, 6);

  return createPortal(
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: isMobileDevice ? 45 : 1000, background: "rgba(0,0,0,0.55)" }} />
      <div role="dialog" aria-label={en ? "Filters" : "Filtros"} style={isMobileDevice
        ? { position: "fixed", left: 0, right: 0, bottom: "calc(74px + env(safe-area-inset-bottom))", top: 70, zIndex: 46, background: sheetBg, borderRadius: "24px 24px 0 0", borderTop: `1px solid ${line}`, display: "flex", flexDirection: "column" }
        : { position: "fixed", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: 520, maxWidth: "calc(100vw - 32px)", maxHeight: "min(760px, 88vh)", zIndex: 1001, background: sheetBg, borderRadius: 12, border: `1px solid ${line}`, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}>
        {isMobileDevice && <div style={{ width: 42, height: 4, borderRadius: 2, background: "rgba(128,128,128,0.35)", margin: "10px auto 6px", flexShrink: 0 }} />}
        <div style={{ flex: 1, overflowY: "auto", padding: isMobileDevice ? "6px 18px 24px" : "20px 24px 24px", WebkitOverflowScrolling: "touch" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 19, fontWeight: 800, color: fg }}>{en ? "Filters" : "Filtros"}</span>
            {activeCount > 0 && <button type="button" onClick={onClear} style={{ background: "none", border: "none", color: accent, fontFamily: "inherit", fontSize: 13.5, fontWeight: 700, cursor: "pointer", padding: 4 }}>{en ? "Clear" : "Limpar"}</button>}
          </div>

          <input value={libSearch} onChange={(e) => setLibSearch(e.target.value)} placeholder={useT("filterPlaceholder")}
            style={{ width: "100%", boxSizing: "border-box", marginTop: 16, padding: "12px 14px", borderRadius: 8, background: darkMode ? "rgba(255,255,255,0.05)" : "#f8fafc", border: `1px solid ${line}`, color: fg, fontFamily: "inherit", fontSize: 15, outline: "none" }} />

          {lab(en ? "Status" : "Estado")}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {chip(filterStatus === "all", useT("all"), () => setFilterStatus("all"))}
            {STATUS_OPTIONS.map((s) => chip(filterStatus === s.id, statusLabel(s, lang), () => setFilterStatus(s.id)))}
          </div>

          {lab(en ? "Sort" : "Ordenar")}
          <div style={{ display: "flex", padding: 3, borderRadius: 10, border: `1px solid ${line}`, background: darkMode ? "rgba(255,255,255,0.04)" : "#f8fafc" }}>
            {[{ id: "date", label: en ? "Recent" : "Recentes" }, { id: "title", label: "A–Z" }, { id: "rating", label: en ? "Rating" : "Nota" }].map((s) => (
              <button key={s.id} type="button" onClick={() => setLibSort(s.id)} style={{ flex: 1, height: 38, border: "none", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800, background: libSort === s.id ? (darkMode ? "rgba(255,255,255,0.14)" : "#e2e8f0") : "transparent", color: libSort === s.id ? fg : muted }}>{s.label}</button>
            ))}
          </div>

          {genres.length > 0 && <>
            {lab(en ? "Genre" : "Género")}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {shownGenres.map((g) => chip(filterGenre === g, g, () => setFilterGenre(filterGenre === g ? null : g)))}
              {genres.length > 6 && chip(false, moreGenres ? (en ? "Less ▴" : "Menos ▴") : (en ? "More ▾" : "Mais ▾"), () => setMoreGenres((v) => !v))}
            </div>
          </>}

          {lab(en ? "Minimum rating" : "Nota mínima")}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[[0, en ? "Any" : "Qualquer"], [7, "7+"], [8, "8+"], [9, "9+"]].map(([v, l]) => chip(filterMinRating === v, l, () => setFilterMinRating(v)))}
          </div>
          <div style={{ height: 70 }} />
        </div>
        {/* Barra colada ao fundo da folha */}
        <button type="button" onClick={onClose} style={{ flexShrink: 0, width: "100%", height: 58, border: "none", background: accent, color: textOn, fontFamily: "inherit", fontSize: 16, fontWeight: 800, cursor: "pointer" }}>
          {en ? `Show ${count}` : `Mostrar ${count}`}
        </button>
      </div>
    </>,
    document.body
  );
}
