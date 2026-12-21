import { useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";
import { ItemPicker } from "./ItemPicker";
import { VisibilityControl, PublishConfirm } from "./VisibilityControl";

export function CollectionModal({ initialData, library, onSave, onClose, workerUrl }) {
  const { accent, darkMode, isMobileDevice } = useTheme();
  const { lang } = useLang();
  const wUrl = (workerUrl || "https://trackall-proxy.mcmeskajr.workers.dev").replace(/\/$/, "");

  const [title, setTitle] = useState(initialData?.title || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [visibility, setVisibility] = useState(initialData?.visibility || "private");
  const [notifyFeed, setNotifyFeed] = useState(initialData?.notify_feed !== false);
  const [confirmPublic, setConfirmPublic] = useState(false);
  const [showNumbers, setShowNumbers] = useState(initialData?.show_numbers || false);
  const [colItems, setColItems] = useState(initialData?.items || []);
  const [saving, setSaving] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);

  const addItems = (items) => {
    setColItems(prev => {
      const have = new Set(prev.map(i => i.id));
      const fresh = items.filter(i => !have.has(i.id));
      return [...prev, ...fresh.map((it, k) => ({ ...it, note: "", order: prev.length + k }))];
    });
    setPickerOpen(false);
  };

  const removeItem = (id) => setColItems(prev => prev.filter(i => i.id !== id));

  const moveItem = (idx, dir) => {
    setColItems(prev => {
      const arr = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return arr;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return arr;
    });
  };

  const updateNote = (id, note) => setColItems(prev => prev.map(i => i.id === id ? { ...i, note } : i));
  const updateRating = (id, rating) => setColItems(prev => prev.map(i => i.id === id ? { ...i, rating: i.rating === rating ? 0 : rating } : i));

  const doSave = async () => {
    setSaving(true);
    try {
      await onSave({ title: title.trim(), description: description.trim(), visibility, notify_feed: notifyFeed, show_numbers: showNumbers, items: colItems });
      onClose();
    } catch (e) { setSaving(false); }
  };
  const handleSave = () => {
    if (!title.trim()) return;
    // Tornar pública pede confirmação (só quando passa a ser pública agora)
    if (visibility === "public" && initialData?.visibility !== "public") { setConfirmPublic(true); return; }
    doSave();
  };

  const itemTypeIcon = { media: "🎬", character: "👤", person: "🎭", comicchar: "💬", manual: "✨" };

  return (<>{createPortal(
    <div className="modal-bg" onClick={onClose} style={isMobileDevice ? { paddingBottom: 64 } : {}}>
      <div className="modal fade-in cover-modal modal-glass" style={{ maxWidth: 560, padding: 0, display: "flex", flexDirection: "column", width: "100%" }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{ padding: "20px 24px 16px", borderBottom: `1px solid ${darkMode ? "#21262d" : "#e2e8f0"}`, flexShrink: 0 }}>
          <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>
            {initialData ? (lang === "en" ? "Edit collection" : "Editar coleção") : (lang === "en" ? "New collection" : "Nova coleção")}
          </h3>
          <input
            placeholder={lang === "en" ? "Collection name..." : "Nome da coleção..."}
            value={title}
            onChange={e => setTitle(e.target.value)}
            style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${darkMode ? "#30363d" : "#e2e8f0"}`, background: darkMode ? "#0d1117" : "#f8fafc", color: darkMode ? "#e6edf3" : "#0d1117", fontSize: 14, fontFamily: "inherit", marginBottom: 8, boxSizing: "border-box" }}
          />
          <textarea
            placeholder={lang === "en" ? "Description (optional)..." : "Descrição (opcional)..."}
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={2}
            style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${darkMode ? "#30363d" : "#e2e8f0"}`, background: darkMode ? "#0d1117" : "#f8fafc", color: darkMode ? "#e6edf3" : "#0d1117", fontSize: 13, fontFamily: "inherit", resize: "none", marginBottom: 10, boxSizing: "border-box" }}
          />
          <div style={{ display: "flex", gap: 18, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <VisibilityControl value={visibility} onChange={setVisibility} notify={notifyFeed} onNotify={setNotifyFeed} kind="list" />
            </div>
            <button onClick={() => setShowNumbers(v => !v)} style={{
              all: "unset", cursor: "pointer", padding: "4px 0", fontSize: 13, fontWeight: 700,
              color: showNumbers ? accent : "#8b949e",
              borderBottom: `2px solid ${showNumbers ? accent : "transparent"}`,
            }}>
              {lang === "en" ? "Numbered" : "Numerada"}
            </button>
          </div>
        </div>

        {/* Body scrollável */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px" }}>
          {/* Adicionar */}
          <div style={{ marginBottom: 14 }}>
            <button onClick={() => setPickerOpen(true)} style={{ width: "100%", padding: "12px", borderRadius: 10, border: `1.5px dashed ${darkMode ? "#30363d" : "#cbd5e1"}`, background: "transparent", color: accent, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13.5 }}>
              {lang === "en" ? "+ Add items" : "+ Adicionar itens"}
            </button>
          </div>

          {/* Items list */}
          {colItems.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "#484f58" }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>📋</div>
              <p style={{ fontSize: 13 }}>{lang === "en" ? "Add items to the collection" : "Adiciona itens à coleção"}</p>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 12 }}>
              {colItems.map((item, idx) => (
                <div key={item.id} className="col-item-card" style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <div style={{ position: "relative", aspectRatio: "2/3", borderRadius: 8, overflow: "hidden", background: "#21262d" }}>
                    {item.cover ? <img src={item.cover} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 22, display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>{itemTypeIcon[item.itemType]}</span>}
                    {showNumbers && <span style={{ position: "absolute", top: 4, left: 4, background: accent, color: "#fff", fontSize: 10, fontWeight: 800, borderRadius: 4, padding: "1px 5px" }}>{idx + 1}</span>}
                    {/* Overlay de controlo — só no hover */}
                    <div className="col-item-overlay" style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)", opacity: 0, transition: "opacity 0.15s", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 4 }}>
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button onClick={() => removeItem(item.id)} style={{ background: "rgba(0,0,0,0.6)", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 13, width: 20, height: 20, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>✕</button>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <button onClick={() => moveItem(idx, -1)} disabled={idx === 0} style={{ background: "rgba(0,0,0,0.6)", border: "none", color: idx === 0 ? "#484f58" : "#fff", cursor: idx === 0 ? "default" : "pointer", fontSize: 12, width: 22, height: 22, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>◀</button>
                        <button onClick={() => moveItem(idx, 1)} disabled={idx === colItems.length - 1} style={{ background: "rgba(0,0,0,0.6)", border: "none", color: idx === colItems.length - 1 ? "#484f58" : "#fff", cursor: idx === colItems.length - 1 ? "default" : "pointer", fontSize: 12, width: 22, height: 22, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>▶</button>
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: darkMode ? "#e6edf3" : "#0d1117", lineHeight: 1.25, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{item.title}</div>
                  <input
                    placeholder={lang === "en" ? "Note (optional)..." : "Nota (opcional)..."}
                    value={item.note || ""}
                    onChange={e => updateNote(item.id, e.target.value)}
                    style={{ width: "100%", padding: "3px 6px", fontSize: 10, borderRadius: 5, border: `1px solid ${darkMode ? "#30363d" : "#e2e8f0"}`, background: "transparent", color: "#8b949e", fontFamily: "inherit", boxSizing: "border-box" }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <style>{`.col-item-card:hover .col-item-overlay { opacity: 1; }`}</style>

        {/* Footer */}
        <div style={{ padding: "12px 24px", paddingBottom: isMobileDevice ? 24 : 14, borderTop: `1px solid ${darkMode ? "#21262d" : "#e2e8f0"}`, display: "flex", gap: 10, flexShrink: 0 }}>
          <button className="btn-accent" style={{ flex: 1, padding: "12px" }} onClick={handleSave} disabled={saving || !title.trim()}>
            {saving ? (lang === "en" ? "Saving..." : "A guardar...") : (lang === "en" ? "Save" : "Guardar")}
          </button>
          <button onClick={onClose} style={{ flex: 1, padding: "12px", background: darkMode ? "#21262d" : "#e2e8f0", border: "none", borderRadius: 10, color: darkMode ? "#e6edf3" : "#0d1117", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 14 }}>
            {lang === "en" ? "Cancel" : "Cancelar"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )}
  {confirmPublic && <PublishConfirm kind="list" onCancel={() => setConfirmPublic(false)} onConfirm={() => { setConfirmPublic(false); doSave(); }} />}
  {pickerOpen && <ItemPicker title={lang === "en" ? "Add to collection" : "Adicionar à coleção"} inList={colItems} library={library} workerUrl={wUrl} onDone={addItems} onClose={() => setPickerOpen(false)} zIndex={180} />}
  </>);
}
