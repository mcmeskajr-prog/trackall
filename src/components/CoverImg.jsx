import { useState, useRef, useLayoutEffect, useEffect } from "react";
import { hiRes } from "../lib/utils";

// Vigia de capas presas: obriga a carregar capas visíveis que o lazy nativo não arrancou e corrige o estado de capas que já carregaram. Um só temporizador para todas.
const watching = new Map(); // img → { since, fix }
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
    if (waited > 150 && el.loading === "lazy") { el.loading = "eager"; }
  });
  if (!watching.size) { clearInterval(watchTimer); watchTimer = 0; }
}
function watch(el, fix) { watching.set(el, { since: 0, fix }); if (!watchTimer) watchTimer = setInterval(tick, 250); }


// Imagem de capa com esqueleto: mostra um brilho enquanto carrega e aparece com fade.
// O elemento pai tem de ter position: relative (todos os cartões de capa já têm).
// hi: pede a versão de maior resolução (TMDB/IGDB/AniList) e, se falhar, volta ao URL original.
export function CoverImg({ src, hi = false, style, onLoad, onError, ...rest }) {
  const [state, setState] = useState("loading");
  const [useOrig, setUseOrig] = useState(false);
  const ref = useRef(null);
  const tries = useRef(0);
  const timer = useRef(0);
  const shown = hi && !useOrig ? hiRes(src) : src;

  // Falhou (ex.: rede ainda a arrancar ao abrir a app, VPN a ligar): tenta de novo ao fim de 1,2 s e 3,5 s (e logo que a rede volta)
  // antes de dar a capa como falhada. Só então avisa o dono (onError), que costuma esconder a imagem ou trocar por um ícone.
  const retryNow = () => {
    clearTimeout(timer.current);
    const el = ref.current;
    if (!el || !el.isConnected) return;
    if (el.complete && el.naturalWidth > 0) { setState("ok"); return; }
    const s = el.getAttribute("src");
    el.removeAttribute("src");
    el.setAttribute("src", s);
  };
  const scheduleRetry = () => {
    const wait = [1200, 3500][tries.current];
    if (wait == null) return false;
    tries.current += 1;
    clearTimeout(timer.current);
    timer.current = setTimeout(retryNow, wait);
    return true;
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (state !== "loading" || !tries.current) return undefined;
    window.addEventListener("online", retryNow);
    return () => window.removeEventListener("online", retryNow);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { tries.current = 0; }, [src]);

  useLayoutEffect(() => { setUseOrig(false); }, [src]);
  // O brilho é absoluto: se o pai não for posicionado, esticava-se pela página inteira (listras brancas sobre a Home)
  useLayoutEffect(() => {
    const p = ref.current && ref.current.parentElement;
    if (p && getComputedStyle(p).position === "static") p.style.position = "relative";
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.complete) setState(el.naturalWidth > 0 ? "ok" : "error");
    else {
      setState("loading");
      // Já está à vista: não esperar pelo lazy nativo (no Firefox deixava capas visíveis por arrancar)
      if (el && el.loading === "lazy" && onScreen(el)) el.loading = "eager";
    }
  }, [shown]);

  useEffect(() => {
    const el = ref.current;
    if (state !== "loading" || !el) return undefined;
    watch(el, () => { if (el.naturalWidth > 0) setState("ok"); }); // só corrige «carregou mas ficou a carregar»; falhas tratam-se no onError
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
        onError={(e) => { if (hi && !useOrig && shown !== src) { setUseOrig(true); return; } if (scheduleRetry()) { setState("loading"); return; } setState("error"); if (onError) onError(e); }}
        style={{ ...style, opacity: state === "loading" ? 0 : 1, transition: "opacity 0.3s ease" }}
      />
    </>
  );
}
