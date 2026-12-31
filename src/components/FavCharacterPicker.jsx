// Escolher uma personagem: procurar nas APIs (AniList) ou adicionar à mão (nome, imagem, título opcional).
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { searchCharacters } from "../api/characterSearch";
import { compressImage } from "../lib/utils";

export function FavCharacterPicker({ lang = "pt", accent = "#4f7cf0", workerUrl, onUploadImage, onPick, onClose, remaining = 3 }) {
  const en = lang === "en";
  const [tab, setTab] = useState("search");
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null); // null = ainda sem pesquisa
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(""), [from, setFrom] = useState(""), [preview, setPreview] = useState(""), [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const seq = useRef(0);

  useEffect(() => { const k = (e) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  useEffect(() => {
    if (tab !== "search") return undefined;
    const term = q.trim();
    if (term.length < 2) { setRes(null); return undefined; }
    const my = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true);
      try { const r = await searchCharacters(term, workerUrl); if (my === seq.current) setRes(r); } catch { if (my === seq.current) setRes([]); }
      if (my === seq.current) setBusy(false);
    }, 350);
    return () => clearTimeout(t);
  }, [q, tab, workerUrl]);

  const loadFile = async (file) => {
    if (!file || !/^image\//.test(file.type)) return;
    setErr("");
    try { setPreview(await compressImage(file, 300, 400, 0.85)); } catch { setErr(en ? "Could not read the image." : "Não foi possível ler a imagem."); }
  };
  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true); setErr("");
    try {
      let img = "";
      if (preview) {
        if (!onUploadImage) throw new Error(en ? "Sign in to upload images." : "Inicia sessão para carregar imagens.");
        img = await onUploadImage(await (await fetch(preview)).blob());
      }
      onPick({ id: `m-${Date.now()}`, name: name.trim(), img, from: from.trim() });
    } catch (e) { setErr(e?.message || (en ? "Could not save." : "Não foi possível guardar.")); setSaving(false); }
  };

  const line = "rgba(255,255,255,0.1)", muted = "#9aa6b2";
  const field = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 8, border: `1px solid rgba(255,255,255,0.16)`, background: "rgba(255,255,255,0.04)", color: "#e6edf3", fontFamily: "inherit", fontSize: 14, outline: "none" };
  const btn = (primary) => ({ padding: "9px 15px", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800, border: primary ? "none" : "1px solid rgba(255,255,255,0.2)", background: primary ? accent : "transparent", color: primary ? "#fff" : "#e6edf3" });
  const tabBtn = (id, label) => <button key={id} type="button" onClick={() => setTab(id)} style={{ background: "none", border: "none", borderBottom: `2px solid ${tab === id ? accent : "transparent"}`, padding: "0 0 10px", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: tab === id ? 800 : 600, color: tab === id ? "#e6edf3" : muted }}>{label}</button>;
  const face = (img) => <div style={{ width: 44, aspectRatio: "3 / 4", borderRadius: 3, overflow: "hidden", flex: "none", background: "#1b2230" }}>{img ? <img src={img} alt="" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null}</div>;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={en ? "Add favourite character" : "Adicionar personagem favorita"} onClick={onClose} onPaste={(e) => { if (tab !== "manual") return; const f = [...(e.clipboardData?.files || [])].find((x) => /^image\//.test(x.type)); if (f) { e.preventDefault(); loadFile(f); } }}
      style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(3,5,8,0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, maxHeight: "88vh", overflowY: "auto", boxSizing: "border-box", padding: 22, borderRadius: 16, background: "#11161d", border: `1px solid ${line}`, color: "#e6edf3" }}>
        <div style={{ fontSize: 18, fontWeight: 800 }}>{en ? "Add favourite character" : "Adicionar personagem favorita"}</div>
        <div style={{ fontSize: 12.5, color: muted, marginTop: 3 }}>{en ? `${remaining} free slot(s)` : `${remaining} lugar(es) livre(s)`}</div>
        <div style={{ display: "flex", gap: 24, borderBottom: `1px solid ${line}`, marginTop: 14 }}>{tabBtn("search", en ? "Search" : "Procurar")}{tabBtn("manual", "Manual")}</div>
        {tab === "search" ? (
          <div style={{ marginTop: 14 }}>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={en ? "Character name…" : "Nome da personagem…"} style={field} />
            <div style={{ marginTop: 8, minHeight: 60 }}>
              {busy && <div style={{ fontSize: 12.5, color: muted, padding: "10px 0" }}>{en ? "Searching…" : "A procurar…"}</div>}
              {!busy && res && res.length === 0 && <div style={{ fontSize: 12.5, color: muted, padding: "10px 0" }}>{en ? "No results. Use the Manual tab." : "Sem resultados. Usa o separador «Manual»."}</div>}
              {(res || []).map((c) => (
                <div key={c.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderTop: `1px solid ${line}` }}>
                  {face(c.img)}
                  <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 13.5, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</div>{c.from && <div style={{ fontSize: 12, color: muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.from}</div>}</div>
                  <button type="button" onClick={() => onPick(c)} style={btn(false)}>{en ? "Choose" : "Escolher"}</button>
                </div>
              ))}
              {res === null && !busy && <div style={{ fontSize: 12, color: muted, padding: "10px 0" }}>{en ? "Type at least 2 letters. Anime and manga characters come from AniList; for other titles use Manual." : "Escreve pelo menos 2 letras. As personagens de anime e mangá vêm do AniList; para outros títulos usa «Manual»."}</div>}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 16, marginTop: 16, flexWrap: "wrap" }}>
            <div style={{ width: 130, flex: "none" }}>
              <div style={{ aspectRatio: "3 / 4", borderRadius: 3, overflow: "hidden", background: "#1b2230", border: "1px dashed rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: muted, fontSize: 22 }}>
                {preview ? <img src={preview} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "+"}
              </div>
              <label style={{ ...btn(false), display: "block", textAlign: "center", marginTop: 8, fontSize: 12 }}>{en ? "Choose image" : "Escolher imagem"}<input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => loadFile(e.target.files?.[0])} /></label>
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 12.5, color: muted, fontWeight: 600, marginBottom: 6 }}>{en ? "Name" : "Nome"}</div>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} style={field} />
              <div style={{ fontSize: 12.5, color: muted, fontWeight: 600, margin: "14px 0 6px" }}>{en ? "From which title (optional)" : "De que título (opcional)"}</div>
              <input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={80} style={field} />
              <div style={{ fontSize: 11.5, color: muted, marginTop: 8, lineHeight: 1.5 }}>{en ? "Pick a file or paste an image with Ctrl+V. It is resized and saved to your account." : "Escolhe um ficheiro ou cola uma imagem com Ctrl+V. Fica reduzida e guardada na tua conta."}</div>
              {err && <div style={{ fontSize: 12.5, color: "#f87171", marginTop: 8 }}>{err}</div>}
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
                <button type="button" onClick={onClose} style={btn(false)}>{en ? "Cancel" : "Cancelar"}</button>
                <button type="button" onClick={save} disabled={!name.trim() || saving} style={{ ...btn(true), opacity: !name.trim() || saving ? 0.5 : 1 }}>{saving ? (en ? "Saving…" : "A guardar…") : (en ? "Save" : "Guardar")}</button>
              </div>
            </div>
          </div>
        )}
        {tab === "search" && <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}><button type="button" onClick={onClose} style={btn(false)}>{en ? "Close" : "Fechar"}</button></div>}
      </div>
    </div>,
    document.body
  );
}
