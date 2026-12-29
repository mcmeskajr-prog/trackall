import { useState, useRef, useLayoutEffect, useEffect } from "react";
import { hiRes } from "../lib/utils";

// Vigia de capas presas: se uma capa visível continua a «carregar» (pedido lazy que nunca arrancou ou pedido parado),
// obriga-a a carregar e, se ainda assim não vier, repete o pedido uma vez. Um só temporizador para todas.
const watching = new Map(); // img → { since, retried }
let watchTimer = 0;
const onScreen = (el) => {
  if (!el.isConnected || el.offsetParent === null) return false;
  const r = el.getBoundingClientRect();
  return r.bottom > -200 && r.top < (window.innerHeight || 800) + 200 && r.right > 0 && r.left < (window.innerWidth || 1200);
};
function tick() {
  const now = Date.now();
  watching.forEach((w, el) => {
    if (!el.isConnected) { watching.delete(el); return; }
    if (el.complete) { watching.delete(el); w.fix(); return; } // já carregou mas o estado ficou em «a carregar»: corrige
    if (!onScreen(el)) { w.since = 0; return; }
    if (!w.since) { w.since = now; return; }
    const waited = now - w.since;
    if (waited > 800 && el.loading === "lazy") el.loading = "eager";
    if (waited > 7000 && !w.retried && /^https?:/.test(el.src)) { w.retried = true; const s = el.src; el.removeAttribute("src"); el.src = s + (s.includes("?") ? "&" : "?") + "_r=" + now; } // novo pedido (o mesmo URL reaproveitaria o pedido parado)
  });
  if (!watching.size) { clearInterval(watchTimer); watchTimer = 0; }
}
function watch(el, fix) { watching.set(el, { since: 0, retried: false, fix }); if (!watchTimer) watchTimer = setInterval(tick, 1000); }

// Imagem de capa com esqueleto: mostra um brilho enquanto carrega e aparece com fade.
// O elemento pai tem de ter position: relative (todos os cartões de capa já têm).
// hi: pede a versão de maior resolução (TMDB/IGDB/AniList) e, se falhar, volta ao URL original.
export function CoverImg({ src, hi = false, style, onLoad, onError, ...rest }) {
  const [state, setState] = useState("loading");
  const [useOrig, setUseOrig] = useState(false);
  const ref = useRef(null);
  const shown = hi && !useOrig ? hiRes(src) : src;

  useLayoutEffect(() => { setUseOrig(false); }, [src]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.complete) setState(el.naturalWidth > 0 ? "ok" : "error");
    else setState("loading");
  }, [shown]);

  useEffect(() => {
    const el = ref.current;
    if (state !== "loading" || !el) return undefined;
    watch(el, () => setState(el.naturalWidth > 0 ? "ok" : "error"));
    return () => { watching.delete(el); };
  }, [state, shown]);

  return (
    <>
      {state === "loading" && <span className="sk-cover" aria-hidden="true" />}
      <img
        ref={ref}
        src={shown}
        decoding="async"
        {...rest}
        onLoad={(e) => { setState("ok"); if (onLoad) onLoad(e); }}
        onError={(e) => { if (hi && !useOrig && shown !== src) { setUseOrig(true); return; } setState("error"); if (onError) onError(e); }}
        style={{ ...style, opacity: state === "loading" ? 0 : 1, transition: "opacity 0.3s ease" }}
      />
    </>
  );
}
