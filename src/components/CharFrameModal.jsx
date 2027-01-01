import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { fitStyle, cleanFit } from "../lib/favCharacters";

// Ajustar a imagem da personagem: arrastar para mover, barra para o zoom.
export function FrameModal({ c, en, accent, darkMode, onClose, onSave }) {
  const start = cleanFit(c.fit) || { z: 1, x: 50, y: 50 };
  const [fit, setFit] = useState(start);
  const drag = useRef(null);
  const W = 240;
  const text = darkMode ? "#e6edf3" : "#0f172a", muted = darkMode ? "#8b95a1" : "#64748b";
  const down = (e) => { drag.current = { px: e.clientX, py: e.clientY, x: fit.x, y: fit.y }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    // arrastar a imagem para a direita mostra mais da esquerda: x diminui
    const k = 100 / (W * Math.max(fit.z - 1, 0.35)); // % por pixel: a imagem acompanha o dedo
    setFit((f) => ({ ...f, x: Math.min(100, Math.max(0, d.x - (e.clientX - d.px) * k)), y: Math.min(100, Math.max(0, d.y - (e.clientY - d.py) * k)) }));
  };
  const up = () => { drag.current = null; };
  const btn = { padding: "9px 16px", borderRadius: 8, border: `1px solid ${darkMode ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.2)"}`, background: "none", color: text, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 };
  return createPortal(
    <div onClick={(e) => { e.stopPropagation(); onClose(); }} style={{ position: "fixed", inset: 0, zIndex: 320, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={en ? "Adjust image" : "Ajustar imagem"} style={{ width: 320, maxWidth: "100%", boxSizing: "border-box", borderRadius: 12, padding: 22, background: darkMode ? "#14181d" : "#ffffff", color: text, border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.12)"}`, boxShadow: "0 24px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 4 }}>{c.name}</div>
        <div style={{ fontSize: 12, color: muted, marginBottom: 14 }}>{en ? "Drag to move, use the bar to zoom." : "Arrasta para mover, usa a barra para o zoom."}</div>
        <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ position: "relative", width: W, aspectRatio: "3 / 4", margin: "0 auto", borderRadius: 3, overflow: "hidden", cursor: "grab", touchAction: "none", background: "#000" }}>
          <img src={c.img} alt="" draggable={false} referrerPolicy="no-referrer" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", userSelect: "none", ...fitStyle(fit) }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "16px 0 4px" }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: muted, minWidth: 34 }}>Zoom</span>
          <input type="range" min={1} max={3} step={0.05} value={fit.z} onChange={(e) => setFit((f) => ({ ...f, z: Number(e.target.value) }))} aria-label="Zoom" style={{ flex: 1, accentColor: accent }} />
          <span style={{ fontSize: 12, color: muted, minWidth: 36, textAlign: "right" }}>{Math.round(fit.z * 100)}%</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, gap: 8 }}>
          <button type="button" onClick={() => setFit({ z: 1, x: 50, y: 50 })} style={{ ...btn, border: "none", padding: "9px 0", color: muted }}>{en ? "Reset" : "Repor"}</button>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={onClose} style={btn}>{en ? "Cancel" : "Cancelar"}</button>
            <button type="button" onClick={() => onSave(cleanFit(fit))} style={{ ...btn, background: accent, borderColor: accent, color: "#fff" }}>{en ? "Save" : "Guardar"}</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
