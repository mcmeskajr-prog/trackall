import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../contexts/ThemeContext";

// Janela de confirmação para ações que não se desfazem. Cancelar fica em foco; Esc e clicar fora cancelam.
// Fica fora da página (portal) para não ser cortada por cartões com overflow.
export function ConfirmDialog({ title, text, confirmLabel, cancelLabel, onConfirm, onCancel }) {
  const { darkMode } = useTheme();
  const cancelRef = useRef(null);
  const ink = darkMode ? "#e6edf3" : "#0f172a";
  const muted = darkMode ? "#8b949e" : "#64748b";
  const line = darkMode ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.15)";

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); onCancel(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onCancel]);

  const btn = { minHeight: 44, padding: "0 22px", borderRadius: 12, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" };
  return createPortal(
    <div onClick={(e) => { e.stopPropagation(); onCancel(); }} style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(5,8,12,0.82)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 400, padding: 24, borderRadius: 20, background: darkMode ? "#11161d" : "#ffffff", border: `1px solid ${line}`, color: ink, boxShadow: "0 24px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.3, wordBreak: "break-word" }}>{title}</div>
        {text && <div style={{ fontSize: 13.5, color: muted, lineHeight: 1.6, marginTop: 10 }}>{text}</div>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}>
          <button ref={cancelRef} onClick={(e) => { e.stopPropagation(); onCancel(); }} style={{ ...btn, border: `1px solid ${line}`, background: "transparent", color: ink }}>{cancelLabel}</button>
          <button onClick={(e) => { e.stopPropagation(); onConfirm(); }} style={{ ...btn, border: "none", background: "#dc2626", color: "#fff", fontWeight: 800 }}>{confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
