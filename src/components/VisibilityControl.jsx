import { createPortal } from "react-dom";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../contexts/LangContext";

// Escolha de visibilidade (texto simples, sem pills) + "Avisar no feed" + confirmação ao tornar pública.
// Usado nas Listas e nas Tier Lists, por isso os dois editores ficam iguais.

const OPTIONS = ["private", "friends", "public"];

export function visLabel(v, lang) {
  const en = lang === "en";
  return v === "public" ? (en ? "Public" : "Pública") : v === "friends" ? (en ? "Friends" : "Amigos") : (en ? "Private" : "Privada");
}

export function VisibilityControl({ value, onChange, notify, onNotify, kind = "list" }) {
  const { accent, darkMode } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const text = darkMode ? "#e6edf3" : "#0f172a";
  const muted = "#8b949e";
  const what = kind === "tier" ? (en ? "tier list" : "tier list") : (en ? "list" : "lista");
  const hint = value === "public"
    ? (en ? `Anyone can see this ${what}.` : `Qualquer pessoa pode ver esta ${what}.`)
    : value === "friends"
      ? (en ? `Only your friends can see this ${what}.` : `Só os teus amigos podem ver esta ${what}.`)
      : (en ? `Only you can see this ${what}.` : `Só tu vês esta ${what}.`);
  const noticeText = kind === "tier"
    ? (en ? "Tell friends in the feed when I publish it" : "Avisar os amigos no feed quando a publicar")
    : (en ? "Tell friends in the feed when I add items (once a day at most)" : "Avisar no feed quando eu adicionar itens (no máximo uma vez por dia)");

  return (
    <div>
      <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
        {OPTIONS.map(v => (
          <button key={v} onClick={() => onChange(v)} style={{
            all: "unset", cursor: "pointer", padding: "4px 0", fontSize: 13, fontWeight: 700,
            color: value === v ? text : muted,
            borderBottom: `2px solid ${value === v ? accent : "transparent"}`,
          }}>{visLabel(v, lang)}</button>
        ))}
      </div>
      <div style={{ fontSize: 12, color: muted, marginTop: 6 }}>{hint}</div>
      {value !== "private" && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 12.5, color: darkMode ? "#c9d1d9" : "#334155", cursor: "pointer" }}>
          <input type="checkbox" checked={notify !== false} onChange={e => onNotify(e.target.checked)} style={{ accentColor: accent, margin: 0 }} />
          {noticeText}
        </label>
      )}
    </div>
  );
}

export function PublishConfirm({ kind = "list", onCancel, onConfirm }) {
  const { accent, darkMode } = useTheme();
  const { lang } = useLang();
  const en = lang === "en";
  const what = kind === "tier" ? "tier list" : (en ? "list" : "lista");
  return createPortal(
    <div className="modal-bg" onClick={onCancel} style={{ zIndex: 12000 }}>
      <div className="modal fade-in modal-glass" style={{ maxWidth: 400, padding: 24 }} onClick={e => e.stopPropagation()}>
        <div style={{ fontSize: 17, fontWeight: 800, color: darkMode ? "#e6edf3" : "#0f172a", marginBottom: 8 }}>
          {en ? `Make this ${what} public?` : `Tornar ${kind === "tier" ? "esta tier list" : "esta lista"} pública?`}
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.5, color: "#8b949e", marginBottom: 20 }}>
          {en ? "Anyone will be able to see it, and your friends will see it on their Home. You can make it private again whenever you want."
              : "Qualquer pessoa vai poder vê-la e os teus amigos vão vê-la na Home. Podes voltar a pô-la privada quando quiseres."}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 18, alignItems: "center" }}>
          <button onClick={onCancel} style={{ all: "unset", cursor: "pointer", fontSize: 13.5, fontWeight: 700, color: "#8b949e" }}>{en ? "Cancel" : "Cancelar"}</button>
          <button onClick={onConfirm} style={{ padding: "10px 18px", borderRadius: 10, background: accent, border: "none", color: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13.5 }}>
            {en ? "Make public" : "Tornar pública"}
          </button>
        </div>
      </div>
    </div>, document.body);
}
