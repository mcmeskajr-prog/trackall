import { useEffect, useRef, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { bannerFilter, bannerHeight, BANNER_H, BANNER_REF_W, esbaterWidth } from "../lib/bannerColors";
import { BannerImg } from "./BannerImg";

// Enquadramento do banner: seletor PC | Telemóvel, pré-visualização que se arrasta com o dedo/rato e zoom.
// Cada dispositivo guarda o seu enquadramento (PC: fx, fy, z · telemóvel: mfx, mfy, mz). Sem enquadramento próprio, o telemóvel acompanha o PC.
// Usado no editor do PC (Editar perfil) e na folha do banner do telemóvel — é o mesmo componente nos dois.
export function BannerFraming({ url, style, onStyle, lang, initialDevice = "pc", accent: accentProp, hideMobile = false, onHideMobile, children }) {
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
  const [more, setMore] = useState(false);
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
  const area = mob ? BANNER_REF_W.mobile : BANNER_REF_W.pc;   // o banner real mantém esta proporção em qualquer ecrã
  const es = !!style.es;
  const pw = es ? fw * esbaterWidth(style, dev) / 100 : fw;   // largura da parte nítida: no modo Esbater é só uma parte do banner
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
    const sc = Math.max((r.width * (pw / fw)) / w, band / h) * (z / 100);            // escala real da imagem na faixa
    const ox = w * sc - r.width * (pw / fw), oy = h * sc - band;                     // quanto a imagem sobra em cada eixo
    const nx = ox > 1 ? clamp(d.fx - ((e.clientX - d.x) / ox) * 100) : d.fx;
    const ny = oy > 1 ? clamp(d.fy - ((e.clientY - d.y) / oy) * 100) : d.fy;
    write(nx, ny, z);
  };
  const up = () => { drag.current = null; };
  // A imagem tem o mesmo tamanho que no banner real (cover sobre a faixa + zoom + ponto focal); fora da faixa aparece escurecida
  const sc = nat.w ? Math.max(pw / nat.w, band / nat.h) * (z / 100) : 0;
  const iw = nat.w * sc, ih = nat.h * sc;
  const imgBox = nat.w ? { position: "absolute", width: iw, height: ih, maxWidth: "none", left: (fw - pw) / 2 + pw * fx / 100 - iw * fx / 100, top: bandTop + band * fy / 100 - ih * fy / 100, filter: bannerFilter(style), pointerEvents: "none" } : { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0 };
  const dim = "rgba(5,8,12,0.68)";
  return (
    <div>
      <div ref={frame} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        style={{ position: "relative", width: "100%", maxWidth: mob ? 340 : "100%", marginLeft: "auto", marginRight: "auto", height: H, borderRadius: mob ? 18 : 12, overflow: "hidden", cursor: "grab", touchAction: "none", background: darkMode ? "#05080c" : "#e2e8f0", opacity: shown ? 1 : 0.4, userSelect: "none" }}>
        <img src={url} alt="" draggable={false} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} style={es ? { ...imgBox, opacity: 0 } : imgBox} />
        {es && <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: bandTop, height: band, overflow: "hidden", pointerEvents: "none" }}><BannerImg url={url} st={style} device={dev} filter={bannerFilter(style)} crossOrigin={null} /></div>}
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: bandTop, background: dim, pointerEvents: "none" }} />
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: bandTop + band, bottom: 0, background: dim, pointerEvents: "none" }} />
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: bandTop, height: band, borderTop: `1.5px solid ${accent}`, borderBottom: `1.5px solid ${accent}`, pointerEvents: "none" }} />
      </div>
      <div style={{ fontSize: 11.5, color: muted, marginTop: 8, lineHeight: 1.5 }}>{en ? "The lit strip is what shows on your profile. Drag the image to frame it." : "A faixa iluminada é o que fica visível no teu perfil. Arrasta a imagem para a enquadrares."}</div>
      <div role="group" aria-label={en ? "Banner fit" : "Ajuste do banner"} style={{ display: "flex", gap: 4, padding: 4, borderRadius: 9, marginTop: 14, background: darkMode ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)", border: `1px solid ${line}` }}>
        {[[0, en ? "Fill" : "Preencher"], [1, en ? "Fade" : "Esbater"]].map(([v, label]) => (
          <button key={v} type="button" aria-pressed={(es ? 1 : 0) === v} onClick={() => { const { es: _e, ...rest } = style; onStyle(v ? { ...rest, es: 1 } : rest); }}
            style={{ flex: 1, padding: "8px 0", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, background: (es ? 1 : 0) === v ? accent : "transparent", color: (es ? 1 : 0) === v ? "#fff" : muted }}>{label}</button>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: muted, marginTop: 7, lineHeight: 1.5 }}>{es ? (en ? "Sharp in the middle, the rest softly blurred. Good for tall or small images." : "Nítida ao centro e o resto desfocado. Bom para imagens verticais ou pequenas.") : (en ? "The image fills the whole banner." : "A imagem ocupa o banner todo.")}</div>
      <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} style={{ display: "flex", width: "100%", alignItems: "center", gap: 8, marginTop: 14, padding: "12px 0 0", border: "none", borderTop: `1px solid ${line}`, background: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: text, textAlign: "left" }}>
        <span aria-hidden="true" style={{ color: muted, fontSize: 11 }}>{more ? "▾" : "▸"}</span>{en ? "More adjustments" : "Mais ajustes"}
      </button>
      {more && (<div>
      {es && (<div style={{ marginTop: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: muted, marginBottom: 6 }}><span>{en ? "Sharp area" : "Parte nítida"}</span><span style={{ color: text, fontWeight: 700 }}>{esbaterWidth(style, dev)}%</span></div>
        <input type="range" min={30} max={95} value={esbaterWidth(style, dev)} onChange={(e) => { const v = Number(e.target.value); const d = mob ? 72 : 62; const { ew: _w, ...rest } = style; onStyle(v === d ? rest : { ...rest, ew: v }); }} aria-label={en ? "Sharp area" : "Parte nítida"} style={{ width: "100%", accentColor: accent, display: "block" }} />
        <div style={{ fontSize: 11.5, color: muted, marginTop: 4 }}>{en ? "Smaller = more fade on the sides." : "Menor = mais esbatimento nos lados."}</div>
      </div>)}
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
      {children}
      </div>)}
    </div>
  );
}
