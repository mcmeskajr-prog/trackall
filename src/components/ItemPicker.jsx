import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { PICKER_TABS, searchPicker, searchLibraryItems, makeManualItem } from "../lib/itemSearch";
import { compressImage, gradientFor } from "../lib/utils";
import { persistImage } from "../lib/imageStore";
import { fitStyle } from "../lib/favCharacters";
import { FrameModal } from "./CharFrameModal";

// Seletor "Adicionar" partilhado pelas Listas e pelas Tier Lists.
// `inList`: itens que já lá estão (só leitura). Os que escolhes aqui só entram quando carregas em Concluído.
export function ItemPicker({ inList = [], library, workerUrl, tmdbKey, title, onDone, onClose, zIndex = 170, tabs = null, initialTab = "biblioteca", max = null, manualKind = null, listLabel = null }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const [tab, setTab] = useState(initialTab);
  const tabList = tabs ? PICKER_TABS.filter((t) => tabs.includes(t.id)) : PICKER_TABS;
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState([]);
  const [manual, setManual] = useState(false);
  const reqId = useRef(0);

  const text = darkMode ? "#e6edf3" : "#0f172a";
  const muted = darkMode ? "#8b949e" : "#64748b";
  const line = darkMode ? "rgba(255,255,255,0.12)" : "#e2e8f0";
  const field = { width: "100%", boxSizing: "border-box", padding: "11px 14px", borderRadius: 12, background: darkMode ? "rgba(255,255,255,0.05)" : "#fff", border: `1px solid ${line}`, color: text, fontFamily: "inherit", fontSize: 14, outline: "none" };

  const inListIds = useMemo(() => new Set(inList.map((i) => i.id)), [inList]);
  const pickedIds = useMemo(() => new Set(picked.map((i) => i.id)), [picked]);

  useEffect(() => {
    const id = ++reqId.current;
    const delay = tab === "biblioteca" ? 0 : 400;
    setLoading(tab !== "biblioteca" && q.trim().length >= 2);
    const t = setTimeout(async () => {
      const r = await searchPicker(tab, q, { library, workerUrl, tmdbKey });
      if (id !== reqId.current) return; // resposta antiga: ignorar
      setResults(r);
      setLoading(false);
    }, delay);
    return () => clearTimeout(t);
  }, [tab, q, library, workerUrl, tmdbKey]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const full = max != null && inList.length + picked.length >= max; // limite de itens (ex.: 3 personagens)
  const toggle = (item) => {
    if (inListIds.has(item.id)) return;
    setPicked((p) => {
      if (p.some((x) => x.id === item.id)) return p.filter((x) => x.id !== item.id);
      return max != null && inList.length + p.length >= max ? p : [...p, item];
    });
  };

  const tile = (item) => {
    const already = inListIds.has(item.id);
    const on = pickedIds.has(item.id);
    return (
      <button key={item.id} onClick={() => toggle(item)} disabled={already || (full && !on)} title={item.title}
        style={{ all: "unset", cursor: already ? "default" : "pointer", display: "flex", flexDirection: "column", gap: 5, minWidth: 0, opacity: already ? 0.45 : (full && !on ? 0.4 : 1), WebkitTapHighlightColor: "transparent" }}>
        <div style={{ position: "relative", aspectRatio: "2/3", borderRadius: 3, overflow: "hidden", background: gradientFor(item.id), boxShadow: on ? `0 0 0 2.5px ${accent}, 0 0 14px ${accent}88` : "0 2px 8px rgba(0,0,0,0.25)" }}>
          {item.cover ? <img src={item.cover} alt="" loading="lazy" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            : <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 6, fontSize: 11, fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>{item.title}</span>}
          {(on || already) && (
            <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "10px 6px 5px", background: "linear-gradient(transparent, rgba(0,0,0,0.75))", color: "#fff", fontSize: 11, fontWeight: 700, textAlign: "center" }}>
              {already ? (en ? "In the list" : "Na lista") : "✓"}
            </span>
          )}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: text, lineHeight: 1.25, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{item.title}</div>
        {item.subtitle && <div style={{ fontSize: 11, color: muted, marginTop: -3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.subtitle}</div>}
      </button>
    );
  };

  const emptyMsg = () => {
    if (loading) return en ? "Searching…" : "A pesquisar…";
    if (tab === "biblioteca") return q.trim() ? (en ? "Nothing in your library matches." : "Nada na tua biblioteca corresponde.") : (en ? "Your library is empty." : "A biblioteca está vazia.");
    if (q.trim().length < 2) return en ? "Type at least 2 letters." : "Escreve pelo menos 2 letras.";
    return en ? "No results." : "Sem resultados.";
  };

  const tabLabel = (t) => (en ? t.en : t.pt);
  const placeholder = tab === "biblioteca" ? (en ? "Search your library…" : "Pesquisar na tua biblioteca…") : tab === "personagens" ? (en ? "Character name…" : "Nome da personagem…") : tab === "pessoas" ? (en ? "Actor or director…" : "Ator ou realizador…") : (en ? "Search title…" : "Pesquisar título…");

  const rightRows = [...inList.map((i) => ({ ...i, _old: true })), ...picked];
  const total = rightRows.length;

  const done = () => { onDone(picked); };

  const panel = (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: isMobileDevice ? "0 0 auto" : "0 0 264px", width: isMobileDevice ? "auto" : 264, borderLeft: isMobileDevice ? "none" : `1px solid ${line}`, borderTop: isMobileDevice ? `1px solid ${line}` : "none", padding: isMobileDevice ? "10px 16px calc(12px + env(safe-area-inset-bottom, 0px))" : "18px 18px 16px" }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: muted, marginBottom: isMobileDevice ? 8 : 12, textTransform: "uppercase" }}>
        {listLabel ? (en ? listLabel.en : listLabel.pt) : (en ? "In the list" : "Na lista")} · {total}{max != null ? ` / ${max}` : ""}{picked.length > 0 ? ` (+${picked.length})` : ""}
      </div>
      {!isMobileDevice && (
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {rightRows.length === 0 && <div style={{ fontSize: 12.5, color: muted, lineHeight: 1.5 }}>{en ? "Pick items on the left. They only join the list when you press Done." : "Escolhe itens à esquerda. Só entram na lista quando carregares em Concluído."}</div>}
          {rightRows.map((i) => (
            <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 10, opacity: i._old ? 0.6 : 1 }}>
              <div style={{ width: 28, height: 42, borderRadius: 3, overflow: "hidden", flexShrink: 0, background: gradientFor(i.id) }}>
                {(i.customCover || i.cover) && <img src={i.customCover || i.cover} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
              </div>
              <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 600, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.title}</div>
              {!i._old && <button onClick={() => toggle(i)} aria-label={en ? "Remove" : "Tirar"} style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: 14, padding: 4 }}>✕</button>}
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 10, marginTop: isMobileDevice ? 0 : 14 }}>
        <button onClick={onClose} style={{ flex: 1, padding: "11px", borderRadius: 12, background: "transparent", border: `1px solid ${line}`, color: text, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13 }}>{en ? "Cancel" : "Cancelar"}</button>
        <button onClick={done} style={{ flex: 1.3, padding: "11px", borderRadius: 12, background: accent, border: "none", color: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13 }}>
          {en ? "Done" : "Concluído"}{picked.length > 0 ? ` · ${picked.length}` : ""}
        </button>
      </div>
    </div>
  );

  return createPortal(
    <div className="modal-bg" onClick={onClose} style={{ zIndex }}>
      <div className="modal fade-in" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title || (en ? "Add items" : "Adicionar itens")}
        style={{ maxWidth: isMobileDevice ? "100%" : 980, width: "100%", height: isMobileDevice ? "92vh" : "82vh", maxHeight: "none", padding: 0, display: "flex", flexDirection: isMobileDevice ? "column" : "row", overflow: "hidden", background: darkMode ? "#0e1014" : "#ffffff", border: `1px solid ${line}`, borderRadius: isMobileDevice ? undefined : 20, boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}>
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", padding: isMobileDevice ? "16px 16px 0" : "22px 24px 0" }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ fontSize: isMobileDevice ? 17 : 20, fontWeight: 800, color: text }}>{title || (en ? "Add items" : "Adicionar itens")}</div>
            {isMobileDevice && <button onClick={onClose} aria-label={en ? "Close" : "Fechar"} style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: 18 }}>✕</button>}
          </div>
          {!manual && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} style={field} />}
          <div style={{ display: "flex", alignItems: "flex-end", gap: 18, borderBottom: `1px solid ${line}`, margin: "12px 0 0", flexShrink: 0 }}>
            <div style={{ display: "flex", gap: 18, overflowX: "auto", scrollbarWidth: "none", flex: 1, minWidth: 0 }}>
              {tabList.map((t) => (
                <button key={t.id} onClick={() => { setTab(t.id); setManual(false); }} style={{ all: "unset", flexShrink: 0, cursor: "pointer", padding: "8px 0", fontSize: 13, fontWeight: 700, color: tab === t.id && !manual ? text : muted, borderBottom: `2px solid ${tab === t.id && !manual ? accent : "transparent"}`, marginBottom: -1 }}>{tabLabel(t)}</button>
              ))}
            </div>
            <button onClick={() => setManual(true)} style={{ all: "unset", flexShrink: 0, cursor: "pointer", padding: "8px 0", fontSize: 13, fontWeight: 700, color: manual ? text : accent, borderBottom: `2px solid ${manual ? accent : "transparent"}`, marginBottom: -1 }}>{en ? "+ By hand" : "+ À mão"}</button>
          </div>
          {manual ? (
            <ManualForm forceKind={manualKind} workerUrl={workerUrl} tmdbKey={tmdbKey} library={library} onCreate={(item) => { setPicked((p) => (max != null && inList.length + p.length >= max ? p : [...p, item])); setManual(false); }} {...{ accent, darkMode, text, muted, line, field, en }} />
          ) : (
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "16px 2px 18px" }}>
              {results.length > 0 ? (
                <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${isMobileDevice ? 92 : 108}px, 1fr))`, gap: isMobileDevice ? 12 : 16 }}>{results.map(tile)}</div>
              ) : (
                <div style={{ textAlign: "center", padding: "36px 12px", color: muted, fontSize: 13.5, lineHeight: 1.6 }}>
                  {emptyMsg()}
                  {!loading && q.trim().length >= 2 && (
                    <div style={{ marginTop: 10 }}>
                      <button onClick={() => setManual(true)} style={{ background: "none", border: "none", color: accent, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13.5 }}>{en ? "+ Add it by hand" : "+ Adicionar à mão"}</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        {panel}
      </div>
    </div>,
    document.body
  );
}

function ManualForm({ forceKind = null, workerUrl, tmdbKey, library, onCreate, accent, darkMode, text, muted, line, field, en }) {
  const [name, setName] = useState("");
  const [cover, setCover] = useState("");
  const [kind, setKind] = useState(forceKind || "character");
  const [linkQ, setLinkQ] = useState("");
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fit, setFit] = useState(null); // enquadramento da imagem (só personagens)
  const [framing, setFraming] = useState(false);
  const fileRef = useRef(null);
  const [src, setSrc] = useState("biblioteca"); // onde procurar a obra: biblioteca ou uma API
  const [apiRes, setApiRes] = useState([]);
  const libResults = useMemo(() => (src === "biblioteca" && linkQ.trim() && !link ? searchLibraryItems(library, linkQ, { limit: 5 }) : []), [library, linkQ, link, src]);
  useEffect(() => {
    if (src === "biblioteca" || link || linkQ.trim().length < 2) { setApiRes([]); return; }
    let dead = false;
    const t = setTimeout(async () => {
      try { const r = await searchPicker(src, linkQ.trim(), { library, workerUrl, tmdbKey }); if (!dead) setApiRes((r || []).slice(0, 6)); } catch { if (!dead) setApiRes([]); }
    }, 350);
    return () => { dead = true; clearTimeout(t); };
  }, [src, linkQ, link, library, workerUrl, tmdbKey]);
  const linkResults = src === "biblioteca" ? libResults : apiRes;
  const SRC = [["biblioteca", en ? "Library" : "Biblioteca"], ["anime", "Anime"], ["manga", en ? "Manga" : "Mangá"], ["filmes", en ? "Movies" : "Filmes"], ["series", en ? "Series" : "Séries"], ["jogos", en ? "Games" : "Jogos"]];

  const pickFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    try {
      const data = await compressImage(f, 400, 600, 0.85);
      if (data) setCover(await persistImage(data));
    } finally { setBusy(false); }
  };

  const create = () => {
    const item = makeManualItem({ title: name, cover, kind, link, fit: kind === "character" && cover ? fit : null });
    if (item) onCreate(item);
  };

  const kindBtn = (id, label) => (
    <button key={id} onClick={() => setKind(id)} style={{ all: "unset", cursor: "pointer", fontSize: 13, fontWeight: 700, padding: "4px 0", color: kind === id ? text : muted, borderBottom: `2px solid ${kind === id ? accent : "transparent"}` }}>{label}</button>
  );

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "18px 2px", display: "flex", gap: 20, flexWrap: "wrap", alignContent: "flex-start" }}>
      <div style={{ width: 120, flexShrink: 0 }}>
        <button onClick={() => fileRef.current?.click()} style={{ all: "unset", cursor: "pointer", display: "block", width: 120, aspectRatio: "2/3", borderRadius: 3, overflow: "hidden", position: "relative", background: cover ? "transparent" : (darkMode ? "rgba(255,255,255,0.05)" : "#f1f5f9"), border: cover ? "none" : `1.5px dashed ${line}` }}>
          {cover ? <img src={cover} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", ...fitStyle(fit) }} />
            : <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 8, fontSize: 12, color: muted, lineHeight: 1.4 }}>{busy ? "…" : (en ? "Add image" : "Adicionar imagem")}</span>}
        </button>
        <input ref={fileRef} type="file" accept="image/*" onChange={pickFile} style={{ display: "none" }} />
        {cover && kind === "character" && <button onClick={() => setFraming(true)} style={{ display: "block", background: "none", border: "none", color: accent, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700, marginTop: 6, padding: 0 }}>{en ? "Adjust image" : "Ajustar imagem"}</button>}
        {framing && <FrameModal c={{ name: name.trim() || (en ? "Character" : "Personagem"), img: cover, fit }} en={en} accent={accent} darkMode={darkMode} onClose={() => setFraming(false)} onSave={(f) => { setFit(f); setFraming(false); }} />}
        {cover && <button onClick={() => { setCover(""); setFit(null); }} style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontFamily: "inherit", fontSize: 12, marginTop: 6, padding: 0 }}>{en ? "Remove image" : "Tirar imagem"}</button>}
      </div>
      <div style={{ flex: 1, minWidth: 220, display: "flex", flexDirection: "column", gap: 12 }}>
        {!forceKind && <div style={{ display: "flex", gap: 18 }}>{kindBtn("character", en ? "Character" : "Personagem")}{kindBtn("other", en ? "Something else" : "Outra coisa")}</div>}
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={en ? "Name" : "Nome"} maxLength={80} style={field} />
        <input value={cover.startsWith("data:") ? "" : cover} onChange={(e) => setCover(e.target.value)} placeholder={en ? "…or an image address" : "…ou o endereço de uma imagem"} style={field} />
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: muted, marginBottom: 6 }}>{kind === "character" ? (en ? "Link to a work (optional)" : "Ligar a uma obra (opcional)") : (en ? "Link to an item (optional)" : "Ligar a um item (opcional)")}</div>
          {link ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 12, border: `1px solid ${line}` }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{link.title}</span>
              <button onClick={() => { setLink(null); setLinkQ(""); }} aria-label={en ? "Unlink" : "Desligar"} style={{ background: "none", border: "none", color: muted, cursor: "pointer", fontSize: 14 }}>✕</button>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginBottom: 8 }}>
                {SRC.map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setSrc(id)} style={{ all: "unset", cursor: "pointer", fontSize: 12, fontWeight: 700, padding: "2px 0", color: src === id ? text : muted, borderBottom: `2px solid ${src === id ? accent : "transparent"}` }}>{label}</button>
                ))}
              </div>
              <input value={linkQ} onChange={(e) => setLinkQ(e.target.value)} placeholder={src === "biblioteca" ? (en ? "Search your library…" : "Pesquisar na tua biblioteca…") : (en ? "Search the work…" : "Pesquisar a obra…")} style={field} />
              {linkResults.map((r) => (
                <button key={r.id} onClick={() => setLink({ id: r.id, title: r.title, type: r.type || r.mediaType || src, cover: r.cover || "" })} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%", boxSizing: "border-box", padding: "8px 4px", fontSize: 13, color: text, borderBottom: `1px solid ${line}` }}>{r.title} <span style={{ color: muted, fontSize: 12 }}>{r.subtitle}</span></button>
              ))}
            </>
          )}
        </div>
        <button onClick={create} disabled={!name.trim() || busy} style={{ alignSelf: "flex-start", padding: "11px 20px", borderRadius: 12, background: accent, border: "none", color: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13, opacity: name.trim() && !busy ? 1 : 0.5 }}>{en ? "Create and pick" : "Criar e escolher"}</button>
      </div>
    </div>
  );
}
