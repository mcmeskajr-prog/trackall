import { useEffect, useRef, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { bannerFilter, bannerHeight, BANNER_H } from "../lib/bannerColors";

// Enquadramento do banner: seletor PC | Telemóvel, pré-visualização que se arrasta com o dedo/rato e zoom.
// Cada dispositivo guarda o seu enquadramento (PC: fx, fy, z · telemóvel: mfx, mfy, mz). Sem enquadramento próprio, o telemóvel acompanha o PC.
// Usado no editor do PC (Editar perfil) e na folha do banner do telemóvel — é o mesmo componente nos dois.
export function BannerFraming({ url, style, onStyle, lang, initialDevice = "pc", accent: accentProp, hideMobile = false, onHideMobile }) {
  const th = useTheme();
  const accent = accentProp || th.accent, darkMode = th.darkMode;
  const en = lang === "en";
  // Cada dispositivo só edita o seu: no telemóvel o do telemóvel, no PC o do PC
  const dev = (initialDevice === "mobile" || th.isMobileDevice) ? "mobile" : "pc";
  const mob = dev === "mobile";
  const kx = mob ? "mfx" : "fx", ky = mob ? "mfy" : "fy", kz = mob ? "mz" : "z";
  const cur = (k, pk, d) => style[k] ?? (mob ? style[pk] : undefined) ?? d; // telemóvel sem valor próprio herda o do PC
  const fx = cur(kx, "fx", 50), fy = cur(ky, "fy", 50), z = cur(kz, "z", 100);
  const own = mob && style.mfx != null;
  const differs = mob && own && (style.mfx !== (style.fx ?? 50) || style.mfy !== (style.fy ?? 50) || (style.mz ?? 100) !== (style.z ?? 100));
  const line = darkMode ? "#30363d" : "#e2e8f0", muted = darkMode ? "#8b949e" : "#64748b", text = darkMode ? "#e6edf3" : "#0f172a";

  const shown = mob ? !hideMobile : !style.hpc;   // «Mostrar banner» vale para o dispositivo escolhido em cima
  const setShown = (on) => { if (mob) onHideMobile && onHideMobile(!on); else { const { hpc, ...rest } = style; onStyle(on ? rest : { ...rest, hpc: true }); } };
  const frame = useRef(null), drag = useRef(null);
  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [fw, setFw] = useState(460);
  useEffect(() => {
    const el = frame.current; if (!el) return;
    const measure = () => { const w = el.getBoundingClientRect().width; if (w > 0) setFw(w); };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro && ro.observe(el);
    return () => ro && ro.disconnect();
  }, []);
  // Altura do banner (px reais) e a faixa que ela ocupa na moldura, à escala da largura real do banner
  const cfg = mob ? BANNER_H.mobile : BANNER_H.pc, hkey = mob ? "mh" : "ph";
  const hv = bannerHeight(style, dev);
  const area = mob ? Math.max(320, window.innerWidth || 390) : Math.max(900, (window.innerWidth || 1534) - 245);
  const band = Math.max(24, Math.round(hv * fw / area));
  const H = Math.max(mob ? 150 : 128, band + 28), bandTop = Math.round((H - band) / 2);
  const setH = (v) => onStyle({ ...style, [hkey]: v === cfg.def ? undefined : v });
  const write = (nx, ny, nz) => onStyle({ ...style, [kx]: Math.round(nx), [ky]: Math.round(ny), [kz]: Math.round(nz),
    ...(mob ? { mfx: Math.round(nx), mfy: Math.round(ny), mz: Math.round(nz) } : {}) });
  const clamp = (v) => Math.min(100, Math.max(0, v));
  const down = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, fx, fy }; };
  const move = (e) => {
    const d = drag.current, r = frame.current?.getBoundingClientRect(); if (!d || !r?.width) return;
    const { w, h } = nat; if (!w || !h) return;
    const sc = Math.max(r.width / w, band / h) * (z / 100);            // escala real da imagem na faixa
    const ox = w * sc - r.width, oy = h * sc - band;                     // quanto a imagem sobra em cada eixo
    const nx = ox > 1 ? clamp(d.fx - ((e.clientX - d.x) / ox) * 100) : d.fx;
    const ny = oy > 1 ? clamp(d.fy - ((e.clientY - d.y) / oy) * 100) : d.fy;
    write(nx, ny, z);
  };
  const up = () => { drag.current = null; };
  // A imagem tem o mesmo tamanho que no banner real (cover sobre a faixa + zoom + ponto focal); fora da faixa aparece escurecida
  const sc = nat.w ? Math.max(fw / nat.w, band / nat.h) * (z / 100) : 0;
  const iw = nat.w * sc, ih = nat.h * sc;
  const imgBox = nat.w ? { position: "absolute", width: iw, height: ih, maxWidth: "none", left: fw * fx / 100 - iw * fx / 100, top: bandTop + band * fy / 100 - ih * fy / 100, filter: bannerFilter(style), pointerEvents: "none" } : { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0 };
  const dim = "rgba(5,8,12,0.68)";
  return (
    <div>
      <div ref={frame} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        style={{ position: "relative", width: "100%", maxWidth: mob ? 340 : "100%", marginLeft: "auto", marginRight: "auto", height: H, borderRadius: mob ? 18 : 12, overflow: "hidden", cursor: "grab", touchAction: "none", background: darkMode ? "#05080c" : "#e2e8f0", opacity: shown ? 1 : 0.4, userSelect: "none" }}>
        <img src={url} alt="" draggable={false} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} style={imgBox} />
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: bandTop, background: dim, pointerEvents: "none" }} />
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: bandTop + band, bottom: 0, background: dim, pointerEvents: "none" }} />
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: bandTop, height: band, borderTop: `1.5px solid ${accent}`, borderBottom: `1.5px solid ${accent}`, pointerEvents: "none" }} />
      </div>
      <div style={{ fontSize: 11.5, color: muted, marginTop: 8, lineHeight: 1.5 }}>{en ? "The lit strip is what shows on your profile. Drag the image to frame it." : "A faixa iluminada é o que fica visível no teu perfil. Arrasta a imagem para a enquadrares."}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
        <button type="button" aria-label="−" onClick={() => write(fx, fy, Math.max(100, z - 10))} style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${line}`, background: "transparent", color: text, fontSize: 17, cursor: "pointer", fontFamily: "inherit" }}>−</button>
        <input type="range" min={100} max={250} value={z} onChange={(e) => write(fx, fy, Number(e.target.value))} aria-label="Zoom" style={{ flex: 1, accentColor: accent }} />
        <button type="button" aria-label="+" onClick={() => write(fx, fy, Math.min(250, z + 10))} style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${line}`, background: "transparent", color: text, fontSize: 17, cursor: "pointer", fontFamily: "inherit" }}>+</button>
        <span style={{ width: 42, textAlign: "right", fontSize: 12.5, fontWeight: 800, color: accent }}>{Math.round(z)}%</span>
      </div>
      <div style={{ marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: muted, marginBottom: 6 }}><span>{en ? "Height" : "Altura"}</span><span style={{ color: text, fontWeight: 700 }}>{hv} px</span></div>
        <input type="range" min={cfg.min} max={cfg.max} step={2} value={hv} onChange={(e) => setH(Number(e.target.value))} aria-label={en ? "Banner height" : "Altura do banner"} style={{ width: "100%", accentColor: accent, display: "block" }} />
        <div style={{ position: "relative", height: 20, marginTop: 2 }}>
          {cfg.marks.map(([pt, enL, v]) => (
            <button key={v} type="button" onClick={() => setH(v)} style={{ position: "absolute", left: `${((v - cfg.min) / (cfg.max - cfg.min)) * 100}%`, transform: "translateX(-50%)", top: 0, padding: "2px 4px", border: "none", background: "none", fontFamily: "inherit", fontSize: 10.5, fontWeight: hv === v ? 800 : 500, color: hv === v ? text : muted, cursor: "pointer" }}>{en ? enL : pt}</button>
          ))}
        </div>
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, cursor: "pointer" }}>
        <input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} style={{ width: 18, height: 18, accentColor: accent }} />
        <span style={{ fontSize: 13, color: muted }}>{en ? "Show banner" : "Mostrar banner"}</span>
      </label>
      {differs && (
        <button type="button" onClick={() => { const { mfx, mfy, mz, ...rest } = style; onStyle(rest); }} style={{ display: "block", margin: "10px auto 0", background: "none", border: "none", color: muted, fontFamily: "inherit", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>{en ? "Reset to match PC" : "Repor igual ao PC"}</button>
      )}
    </div>
  );
}
