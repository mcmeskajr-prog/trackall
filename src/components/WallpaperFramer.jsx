import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { parseFrame, joinFrame, DEFAULT_FRAME } from "../lib/wallpaperFrame";

// Ecrã para escolher que parte do wallpaper aparece: arrastar a imagem + zoom. A moldura tem o formato do ecrã.
export function WallpaperFramer({ src, onDone, onClose, lang, accent, darkMode = true }) {
  const en = lang === "en";
  const init = parseFrame(src);
  const [f, setF] = useState({ fx: init.fx, fy: init.fy, z: init.z });
  const drag = useRef(null);
  const vw = typeof window !== "undefined" ? window.innerWidth : 390, vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const aspect = Math.min(Math.max(vw / vh, 0.45), 1.8);
  const bg = darkMode ? "#0a0c10" : "#e9edf2", txt = darkMode ? "#e6edf3" : "#0f172a", muted = "#8b949e", line = darkMode ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.15)";
  const frameH = aspect > 1 ? undefined : "min(54vh, 480px)";
  const frameW = aspect > 1 ? "min(86vw, 560px)" : undefined;
  const clamp = (v) => Math.min(100, Math.max(0, v));

  const down = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, fx: f.fx, fy: f.fy, w: e.currentTarget.clientWidth, h: e.currentTarget.clientHeight }; };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    // arrastar a imagem para a direita mostra mais do lado esquerdo (a posição diminui)
    setF((p) => ({ ...p, fx: clamp(d.fx - ((e.clientX - d.x) / d.w) * 100 * 1.4), fy: clamp(d.fy - ((e.clientY - d.y) / d.h) * 100 * 1.4) }));
  };
  const up = () => { drag.current = null; };
  const url = init.url;
  const panel = { position: "absolute", left: "6%", right: "6%", borderRadius: 12, background: "rgba(18,22,30,0.7)", border: "1px solid rgba(255,255,255,0.1)" };

  return createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 1300, background: bg, color: txt, display: "flex", flexDirection: "column" }}>
      <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 12, padding: "calc(8px + env(safe-area-inset-top)) 14px 8px", borderBottom: `1px solid ${line}` }}>
        <button type="button" onClick={onClose} aria-label={en ? "Back" : "Voltar"} style={{ width: 40, height: 40, border: "none", background: "none", color: muted, cursor: "pointer", fontSize: 22, fontFamily: "inherit" }}>‹</button>
        <div style={{ fontSize: 16, fontWeight: 800 }}>{en ? "Frame wallpaper" : "Enquadrar wallpaper"}</div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", position: "relative" }}>
        <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          style={{ position: "relative", height: frameH, width: frameW, aspectRatio: String(aspect), borderRadius: 18, border: "2px solid #fff", overflow: "hidden", touchAction: "none", cursor: "grab", boxShadow: `0 0 0 999px ${darkMode ? "rgba(0,0,0,0.62)" : "rgba(233,237,242,0.8)"}` }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${url})`, backgroundSize: "cover", backgroundPosition: `${f.fx}% ${f.fy}%`, transform: `scale(${f.z / 100})`, transformOrigin: `${f.fx}% ${f.fy}%` }} />
          <div style={{ ...panel, top: "4%", height: "5%" }} />
          <div style={{ ...panel, top: "12%", height: "16%" }} />
          <div style={{ ...panel, top: "32%", height: "20%" }} />
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 10, textAlign: "center", fontSize: 12, color: muted }}>{en ? "Drag the image. The frame is your screen." : "Arrasta a imagem. A moldura é o ecrã do telemóvel."}</div>
      </div>
      <div style={{ flex: "none", padding: "14px 16px calc(14px + env(safe-area-inset-bottom))", borderTop: `1px solid ${line}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700 }}><span>Zoom</span><span style={{ color: accent }}>{Math.round(f.z)}%</span></div>
        <input type="range" min={100} max={250} step={1} value={f.z} onChange={(e) => setF((p) => ({ ...p, z: Number(e.target.value) }))} style={{ width: "100%", accentColor: accent, marginTop: 8 }} aria-label="Zoom" />
        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
          <button type="button" onClick={() => setF({ ...DEFAULT_FRAME })} style={{ flex: 1, height: 44, borderRadius: 9, border: `1px solid ${line}`, background: "transparent", color: txt, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{en ? "Reset" : "Repor"}</button>
          <button type="button" onClick={() => onDone(joinFrame(url, f))} style={{ flex: 2, height: 44, borderRadius: 9, border: "none", background: accent, color: "#fff", fontFamily: "inherit", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>{en ? "Done" : "Concluído"}</button>
        </div>
      </div>
    </div>, document.body);
}
