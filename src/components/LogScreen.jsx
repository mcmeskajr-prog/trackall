import { Component, useEffect, useState } from "react";
import { MEDIA_TYPES, STATUS_OPTIONS, mediaLabel, statusLabel } from "../config/constants";
import { StarRating } from "./StarRating";
import { gradientFor } from "../lib/utils";
import { revisionsOf } from "../lib/revisions";
import { useLang } from "../contexts/LangContext";
import { useTheme } from "../contexts/ThemeContext";
import { TypeIcon } from "./TypeIcon";

// «Registar»: ecrã único e plano do Log Rápido (telemóvel: ecrã inteiro · PC: janela).
// Linhas separadas por traços finos, sem cartões. Guardar fica no cabeçalho (✓).
// Nada é gravado até carregar em Guardar; fechar/Esc cancela sem mexer na biblioteca.
// onSave({ status, rating, at, note, shared, again, favorite, hof })  ·  at: undefined = não muda · null = «Sem data»
const DAYMS = 86400000;
const STATUS_ORDER = ["planejado", "assistindo", "completo", "pausado", "dropado"];
const SHORT = {
  pt: { planejado: "Planeado", assistindo: "Em curso", completo: "Completo", pausado: "Pausado", dropado: "Dropado" },
  en: { planejado: "Planned", assistindo: "Active", completo: "Done", pausado: "Paused", dropado: "Dropped" },
};
const VERB = {
  pt: { anime: "vi", series: "vi", filmes: "vi", jogos: "joguei" },
  en: { anime: "Watched", series: "Watched", filmes: "Watched", jogos: "Played" },
};

function LogScreenInner({ item, existing, onSave, onClose, isFavorite = false, isHallOfFame = false, canHallOfFame = true }) {
  const { darkMode, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";

  const completedBefore = existing?.userStatus === "completo";
  const [status, setStatus] = useState(existing?.userStatus || "completo");
  const [rating, setRating] = useState(Number(existing?.userRating) > 0 ? Number(existing.userRating) : 0);
  const [note, setNote] = useState(existing?.review || existing?.userNote || "");
  const [shared, setShared] = useState(!!String(existing?.review || "").trim()); // o texto é uma review visível aos amigos
  const [again, setAgain] = useState(completedBefore); // «Já vi antes»: guarda como mais uma vez no Diário
  const [when, setWhen] = useState("today"); // today | yesterday | custom | none
  const [customAt, setCustomAt] = useState(() => Date.now());
  const [fav, setFav] = useState(false);
  const [hof, setHof] = useState(false);

  useEffect(() => {
    if (!isMobileDevice) return undefined;
    const st = document.createElement("style");
    st.textContent = ".bottom-nav{display:none !important}"; // o ecrã ocupa tudo: a barra não tapa a última linha
    document.head.appendChild(st);
    return () => st.remove();
  }, [isMobileDevice]);

  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const fg = darkMode ? "#e6edf3" : "#0f172a";
  const muted = darkMode ? "#8b949e" : "#57606a";
  const line = darkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0";
  const bg = darkMode ? "#0d1117" : "#ffffff";
  const selBg = darkMode ? "rgba(255,255,255,0.14)" : "#e2e8f0";
  const chipBorder = darkMode ? "rgba(255,255,255,0.14)" : "#cbd5e1";

  const isoOf = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const atValue = () => {
    if (status !== "completo") return undefined;
    if (completedBefore && !again) return undefined; // já completo e sem «outra vez»: mantém a data
    return when === "none" ? null : when === "yesterday" ? Date.now() - DAYMS : when === "custom" ? customAt : Date.now();
  };

  const typeMeta = MEDIA_TYPES.find((t) => t.id === item.type);
  const verb = (VERB[en ? "en" : "pt"][item.type]) || (en ? "Read" : "li");
  const againLabel = en ? `${verb} before` : `Já ${verb} antes`;
  const nth = revisionsOf(existing).length + 2;
  const sinceTxt = existing?.addedAt ? new Date(existing.addedAt).toLocaleDateString(en ? "en-GB" : "pt-PT", { day: "numeric", month: "short", year: "numeric" }) : "";
  const againSub = en
    ? `${sinceTxt ? `In your library since ${sinceTxt}. ` : ""}Saves as time #${nth} in the Diary.`
    : `${sinceTxt ? `Na biblioteca desde ${sinceTxt}. ` : ""}Guarda como ${nth}.ª vez no Diário.`;

  const row = { padding: "16px 18px", borderBottom: `1px solid ${line}` };
  const chip = (on, label, onClick, compact = false) => (
    <button type="button" onClick={onClick} style={{ padding: compact ? "9px 4px" : "7px 12px", borderRadius: 6, fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", border: `1px solid ${on ? (darkMode ? "#e6edf3" : "#0f172a") : chipBorder}`, background: on ? (darkMode ? "#e6edf3" : "#0f172a") : "transparent", color: on ? (darkMode ? "#0d1117" : "#fff") : muted }}>{label}</button>
  );
  const lab = (t) => <div style={{ fontSize: 13, fontWeight: 700, color: muted, marginBottom: 10 }}>{t}</div>;

  const submit = () => onSave({ status: again ? "completo" : status, rating, at: atValue(), note, shared, again: again && completedBefore, favorite: fav, hof });

  const showHighlight = status === "completo" && (!isFavorite || (!isHallOfFame && canHallOfFame));

  const panel = (
    <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", flexDirection: "column", background: bg, color: fg, fontFamily: "inherit",
      ...(isMobileDevice ? { position: "fixed", inset: 0 } : { width: 520, maxWidth: "calc(100vw - 32px)", maxHeight: "90vh", borderRadius: 12, border: `1px solid ${line}`, boxShadow: "0 30px 80px rgba(0,0,0,0.6)", overflow: "hidden" }) }}>
      {/* Cabeçalho: ✕ · título · ✓ Guardar */}
      <div style={{ display: "flex", alignItems: "center", gap: 14, height: 58, padding: "0 16px 0 14px", borderBottom: `1px solid ${line}`, flexShrink: 0 }}>
        <button type="button" onClick={onClose} aria-label={en ? "Close" : "Fechar"} style={{ background: "none", border: "none", color: muted, cursor: "pointer", padding: 6, display: "flex" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div style={{ fontSize: 17, fontWeight: 800 }}>{en ? "Log" : "Registar"}</div>
        <button type="button" onClick={submit} style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 7, background: "none", border: "none", color: fg, cursor: "pointer", fontFamily: "inherit", fontSize: 15, fontWeight: 800, padding: "8px 2px" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          {en ? "Save" : "Guardar"}
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", display: "flex", flexDirection: "column" }}>
        {/* Item */}
        <div style={{ ...row, display: "flex", gap: 14, alignItems: "center" }}>
          {(item.cover || item.thumbnailUrl)
            ? <img src={item.cover || item.thumbnailUrl} alt="" style={{ width: 46, height: 69, objectFit: "cover", borderRadius: 3, flexShrink: 0 }} />
            : <div style={{ width: 46, height: 69, borderRadius: 3, background: gradientFor(item.id), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}><TypeIcon id={item.type} /></div>}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>{item.title}</div>
            <div style={{ fontSize: 13, color: muted, marginTop: 4 }}>{typeMeta ? mediaLabel(typeMeta, lang) : ""}{item.year ? ` · ${item.year}` : ""}</div>
          </div>
        </div>

        {/* Estado */}
        {!again && (
          <div style={row}>
            <div style={{ display: "flex", padding: 3, borderRadius: 8, border: `1px solid ${line}`, background: darkMode ? "rgba(255,255,255,0.04)" : "#f8fafc" }}>
              {STATUS_ORDER.map((id) => STATUS_OPTIONS.find((s) => s.id === id)).filter(Boolean).map((s) => (
                <button key={s.id} type="button" onClick={() => setStatus(s.id)} style={{ flex: 1, minWidth: 0, height: 36, borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, background: status === s.id ? selBg : "transparent", color: status === s.id ? fg : muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", padding: "0 2px" }}>{SHORT[en ? "en" : "pt"][s.id] || statusLabel(s, lang)}</button>
              ))}
            </div>
          </div>
        )}

        {/* Data */}
        {status === "completo" && !(completedBefore && !again) && (
          <div style={row}>
            {lab(en ? "Date" : "Data")}
            <div style={{ display: "grid", gridTemplateColumns: again ? "1fr 1fr 1.2fr" : "1fr 1fr 1.2fr 1fr", gap: 8 }}>
              {chip(when === "today", en ? "Today" : "Hoje", () => setWhen("today"), true)}
              {chip(when === "yesterday", en ? "Yesterday" : "Ontem", () => setWhen("yesterday"), true)}
              <label style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 4px", borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer", border: `1px solid ${when === "custom" ? fg : chipBorder}`, color: when === "custom" ? fg : muted, whiteSpace: "nowrap" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
                {new Date(customAt).toLocaleDateString(en ? "en-GB" : "pt-PT", { day: "2-digit", month: "2-digit", year: "2-digit" })}
                <input type="date" value={isoOf(customAt)} max={isoOf(Date.now())} aria-label={en ? "Pick a date" : "Escolher data"}
                  onClick={(e) => { try { e.currentTarget.showPicker && e.currentTarget.showPicker(); } catch { /* noop */ } }}
                  onChange={(e) => { const [y, m, d] = e.target.value.split("-").map(Number); if (y && m && d) { setCustomAt(new Date(y, m - 1, d, 12).getTime()); setWhen("custom"); } }}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", colorScheme: darkMode ? "dark" : "light" }} />
              </label>
              {!again && chip(when === "none", en ? "No date" : "Sem data", () => setWhen("none"), true)}
            </div>
          </div>
        )}

        {/* Nota */}
        <div style={row}>
          {lab(en ? "Rating" : "Nota")}
          <StarRating value={rating} onChange={setRating} size={isMobileDevice ? 29 : 30} />
        </div>

        {/* Nota pessoal */}
        <div style={{ ...row, paddingTop: 14, paddingBottom: 14, flex: isMobileDevice ? "1 0 auto" : "0 0 auto", display: "flex", flexDirection: "column", borderBottom: row.borderBottom }}>
          <textarea value={note} autoComplete="off" autoCorrect="on" spellCheck data-form-type="other" data-lpignore="true" maxLength={shared ? 500 : undefined} onChange={(e) => setNote(e.target.value)} rows={isMobileDevice ? 5 : 4}
            placeholder={shared ? (en ? "Your review (optional)…" : "A tua review (opcional)…") : (en ? "Personal note (optional)…" : "Nota pessoal (opcional)…")}
            style={{ width: "100%", boxSizing: "border-box", resize: "none", background: "transparent", border: "none", outline: "none", color: fg, fontFamily: "inherit", fontSize: 16, lineHeight: 1.5, padding: 0, flex: isMobileDevice ? 1 : "none", minHeight: isMobileDevice ? 110 : undefined }} />
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, paddingTop: 12, borderTop: `1px solid ${line}` }}>
            {chip(shared, en ? "Share with friends" : "Partilhar com amigos", () => { const next = !shared; setShared(next); if (next) setNote((v) => v.slice(0, 500)); })}
            <span style={{ fontSize: 12, color: muted, lineHeight: 1.35 }}>{shared ? `${note.length}/500 · ${en ? "public review" : "review pública"}` : (en ? "Private note · only you" : "Nota privada · só tu")}</span>
          </div>
        </div>

        {/* Destacar */}
        {showHighlight && (
          <div style={{ ...row, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: muted, marginRight: 4 }}>{en ? "Highlight" : "Destacar"}</span>
            {!isFavorite && !isHallOfFame && chip(fav, `♥ ${en ? "Favorite" : "Favorito"}`, () => { setFav((v) => !v); setHof(false); })}
            {!isHallOfFame && canHallOfFame && chip(hof, "Hall of Fame", () => { setHof((v) => !v); setFav(false); })}
          </div>
        )}
      </div>

      {/* Já vi antes: só quando já está registado como completo · colado ao fundo */}
      {completedBefore && (
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: `14px 18px calc(14px + ${isMobileDevice ? "env(safe-area-inset-bottom)" : "0px"})`, borderTop: `1px solid ${line}`, flexShrink: 0, cursor: "pointer" }} onClick={() => setAgain((v) => !v)}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{againLabel}</div>
            <div style={{ fontSize: 12.5, color: muted, marginTop: 3, lineHeight: 1.4 }}>{againSub}</div>
          </div>
          <span role="switch" aria-checked={again} style={{ width: 48, height: 28, borderRadius: 14, background: again ? (darkMode ? "#e6edf3" : "#0f172a") : (darkMode ? "rgba(255,255,255,0.14)" : "#cbd5e1"), position: "relative", flexShrink: 0, transition: "background .15s" }}>
            <span style={{ position: "absolute", top: 3, left: again ? 23 : 3, width: 22, height: 22, borderRadius: 11, background: again ? (darkMode ? "#0d1117" : "#fff") : "#9aa6b2", transition: "left .15s" }} />
          </span>
        </div>
      )}
    </div>
  );

  if (isMobileDevice) return <div style={{ position: "fixed", inset: 0, zIndex: 1100 }}>{panel}</div>;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      {panel}
    </div>
  );
}

// Se algo falhar a desenhar o ecrã, nunca deixa a app em branco: fecha-o e segue.
class LogBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error("LogScreen:", err); try { this.props.onClose(); } catch { /* noop */ } }
  render() { return this.state.failed ? null : this.props.children; }
}

export function LogScreen(props) {
  return <LogBoundary onClose={props.onClose}><LogScreenInner {...props} /></LogBoundary>;
}
