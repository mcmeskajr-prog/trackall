import { useState, useEffect, useRef } from "react";
import { gradientFor } from "../lib/utils";

// Leque de capas: sobrepostas, a primeira por cima. Mostra as que cabem na largura do cartão
// (pelo menos 20 px de cada) e nunca corta uma capa a meio.
// items: [{ id, title, cover?, customCover?, thumbnailUrl?, _color? }] — _color pinta uma faixa fina na base (tier).
export function CoverFan({ items, height = 124, empty = null }) {
  const boxRef = useRef(null);
  const [boxW, setBoxW] = useState(340);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setBoxW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fw = Math.round(height * 2 / 3);
  const MIN_STEP = 20, MAX_STEP = Math.round(fw * 0.62);
  const shown = Math.max(1, Math.min(items.length, Math.floor((boxW - fw) / MIN_STEP) + 1));
  const step = shown > 1 ? Math.min(MAX_STEP, (boxW - fw) / (shown - 1)) : 0;
  const fan = items.slice(0, shown);
  return (
    <div ref={boxRef}>
      <style>{`
        .tlf { transition: transform .16s ease, filter .16s ease; }
        @media (hover:hover) { .tlf-wrap:hover .tlf:not(:hover) { filter: brightness(.6); } .tlf:hover { transform: translateY(-6px); z-index: 99 !important; } }
      `}</style>
      {items.length === 0 ? (
        <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30 }}>{empty}</div>
      ) : (
        <div className="tlf-wrap" style={{ position: "relative", height, width: fw + step * (fan.length - 1) }}>
          {fan.map((item, k) => {
            const cover = item.customCover || item.cover || item.thumbnailUrl;
            return (
              <div key={item.id} className="tlf" title={item.title} style={{ position: "absolute", left: k * step, top: 0, width: fw, height, zIndex: fan.length - k, borderRadius: 3, overflow: "hidden", background: gradientFor(String(item.id)), boxShadow: "5px 0 10px rgba(0,0,0,0.5)" }}>
                {cover && <img src={cover} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center", display: "block" }} onError={e => { e.currentTarget.style.display = "none"; }} />}
                {item._color && <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: item._color }} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
