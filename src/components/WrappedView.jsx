import { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { computeWrapped } from "../lib/wrapped";
import { TYPE_COLORS, MONTH_PT, MONTH_EN } from "../config/constants";

// Wrapped do ano em «histórias»: toca à direita para avançar, à esquerda para voltar, Esc fecha.
// Só mostra os ecrãs de que há dados. A imagem para partilhar vem num passo seguinte.
const TYPE_PT = { anime: "Anime", manga: "Manga", series: "Séries", filmes: "Filmes", jogos: "Jogos", livros: "Livros", visualnovels: "Visual Novels", manhwa: "Manhwa", lightnovels: "Light Novels", comics: "Comics" };
const TYPE_EN = { ...TYPE_PT, series: "Series", filmes: "Movies", jogos: "Games", livros: "Books" };
const HUES = [225, 265, 200, 22, 335, 160, 48, 290, 12, 190, 240, 120];
const bg = (h) => `radial-gradient(120% 70% at 50% -10%, hsl(${h},70%,26%) 0%, transparent 60%), linear-gradient(180deg, hsl(${h},45%,12%) 0%, hsl(${h},40%,7%) 100%)`;
const fmtDay = (ms, en) => new Date(ms).toLocaleDateString(en ? "en-GB" : "pt-PT", { day: "numeric", month: "short" });

const reduced = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
function useCountUp(n, ms = 900) {
  const [v, setV] = useState(() => (reduced() ? n : 0));
  useEffect(() => {
    if (reduced()) { setV(n); return undefined; }
    let raf; const t0 = performance.now();
    const tick = (t) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, ms]);
  return v;
}
const st = (i, base = 0) => ({ animationDelay: `${base + i * 90}ms` });
const Count = ({ n, size = 96 }) => <Big size={size}>{useCountUp(n)}</Big>;

function Mosaic({ covers, seed, bottom }) {
  const list = Array.from({ length: 20 }, (_, n) => covers[(n + seed * 3) % covers.length]);
  const cols = [0, 1, 2, 3, 4].map(c => list.filter((_, n) => n % 5 === c).slice(0, 4));
  return (
    <div className="wr-drift" style={{ position: "absolute", left: -40, right: -40, [bottom ? "bottom" : "top"]: bottom ? -60 : -30, height: bottom ? "30%" : "50%", transform: `rotate(${bottom ? 7 : -8}deg) scale(1.1)`, display: "flex", gap: 8, opacity: bottom ? 0.2 : 0.34, WebkitMaskImage: `linear-gradient(${bottom ? 0 : 180}deg, #000 15%, transparent 95%)`, maskImage: `linear-gradient(${bottom ? 0 : 180}deg, #000 15%, transparent 95%)` }}>
      {cols.map((col, c) => <div key={c} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, marginTop: c % 2 ? 46 : 0 }}>
        {col.map((src, n) => <img key={n} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: "100%", aspectRatio: "2/3", objectFit: "cover", borderRadius: 6, display: "block" }} />)}
      </div>)}
    </div>
  );
}

function Backdrop({ src, h, covers = [], seed = 0 }) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      {covers.length >= 8 && <Mosaic covers={covers} seed={seed} />}
      {covers.length >= 8 && <Mosaic covers={covers} seed={seed + 5} bottom />}
      {src && <img key={src} src={src} alt="" referrerPolicy="no-referrer" className="wr-fade" style={{ position: "absolute", left: "-20%", top: "-10%", width: "140%", height: "75%", objectFit: "cover", filter: "blur(38px) saturate(1.5)", opacity: 0.55 }} />}
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, hsla(${h},50%,10%,0.10) 0%, hsla(${h},45%,8%,0.55) 55%, hsl(${h},40%,6%) 100%)` }} />
    </div>
  );
}

const Fan = ({ items }) => {
  const n = items.length;
  return (
    <div style={{ position: "relative", height: 200, marginBottom: 30 }}>
      {items.map((it, i) => {
        const o = i - (n - 1) / 2;
        return <div key={it.id} className="wr-a" style={{ position: "absolute", left: "50%", top: 20 + Math.abs(o) * 8, marginLeft: -50 + o * (n > 5 ? 46 : 62), transform: `rotate(${o * (n > 5 ? 6 : 7)}deg)`, zIndex: 10 - Math.abs(o), animationDelay: `${i * 90}ms` }}><Cover it={it} w={100} h={150} /></div>;
      })}
    </div>
  );
};

function Cover({ it, w = 56, h = 84, rank }) {
  return (
    <div style={{ position: "relative", width: w, height: h, flexShrink: 0, borderRadius: 6, overflow: "hidden", background: "rgba(255,255,255,0.08)", boxShadow: "0 6px 16px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.12)" }}>
      {it.cover && <img src={it.cover} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      {rank && <div style={{ position: "absolute", left: 4, top: 4, minWidth: 18, height: 18, padding: "0 4px", boxSizing: "border-box", borderRadius: 5, background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{rank}</div>}
    </div>
  );
}

const Big = ({ children, size = 84 }) => <div style={{ fontSize: size, fontWeight: 900, lineHeight: 1, letterSpacing: -2, fontVariantNumeric: "tabular-nums" }}>{children}</div>;
const Kicker = ({ children, h }) => <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.6, textTransform: "uppercase", color: `hsl(${h},90%,76%)`, marginBottom: 14 }}>{children}</div>;
const Sub = ({ children }) => <div style={{ fontSize: 15, lineHeight: 1.5, color: "rgba(241,245,249,0.72)", marginTop: 10 }}>{children}</div>;

function Row({ it, en, right, i = 0 }) {
  return (
    <div className="wr-a" style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 14, ...st(i, 100) }}>
      <Cover it={it} w={52} h={78} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 15, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</div>
        <div style={{ fontSize: 12, color: "rgba(241,245,249,0.6)", marginTop: 2 }}>{(en ? TYPE_EN : TYPE_PT)[it.type] || it.type}</div>
      </div>
      {right}
    </div>
  );
}
const Score = ({ v, h }) => <div style={{ fontSize: 22, fontWeight: 900, color: `hsl(${h},95%,78%)`, fontVariantNumeric: "tabular-nums" }}>{Number.isInteger(v) ? v : v.toFixed(1)}</div>;

function TopScreen({ w, en, h }) {
  const tabs = ["all", ...Object.keys(w.topByType)];
  const [tab, setTab] = useState("all");
  const list = tab === "all" ? w.best.slice(0, 5) : w.topByType[tab] || [];
  return (
    <>
      <Kicker h={h}>{en ? "The best of the year" : "O top do ano"}</Kicker>
      {tabs.length > 2 && (
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 6 }} onClick={e => e.stopPropagation()}>
          {tabs.map(t => <button key={t} type="button" onClick={() => setTab(t)} style={{ background: "none", border: "none", padding: "4px 0", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800, color: t === tab ? "#fff" : "rgba(241,245,249,0.45)", borderBottom: `2px solid ${t === tab ? `hsl(${h},90%,70%)` : "transparent"}` }}>{t === "all" ? (en ? "All" : "Geral") : (en ? TYPE_EN : TYPE_PT)[t] || t}</button>)}
        </div>
      )}
      {list[0] && (
        <div key={tab} className="wr-a" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", margin: "18px 0 10px" }}>
          <Cover it={list[0]} w={150} h={225} rank={1} />
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 14, lineHeight: 1.2 }}>{list[0].title}</div>
          <div style={{ fontSize: 34, fontWeight: 900, marginTop: 4, color: `hsl(${h},95%,78%)` }}>{list[0].rating}</div>
        </div>
      )}
      {list.slice(1).map((it, i) => <Row key={tab + it.id} it={it} en={en} i={i + 1} right={<Score v={it.rating} h={h} />} />)}
    </>
  );
}

export function buildScreens(w, en) {
  const T = en ? TYPE_EN : TYPE_PT;
  const M = en ? MONTH_EN : MONTH_PT;
  const S = [];
  const types = Object.entries(w.byType).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  S.push({ id: "open", render: (h) => (<>
    {w.best.length >= 3 && <Fan items={w.best.slice(0, 7)} />}
    <Kicker h={h}>TrackAll Wrapped {w.year}</Kicker>
    <Count n={w.total} size={128} />
    <Sub>{en ? "titles completed this year" : "títulos completados este ano"}</Sub>
    {w.undated > 0 && <Sub>{en ? `${w.undated} completed without a date were left out.` : `${w.undated} completos sem data ficaram de fora.`}</Sub>}
  </>) });
  if (types.length) S.push({ id: "cats", render: (h) => (<>
    <Kicker h={h}>{en ? "By category" : "Por categoria"}</Kicker>
    <Big size={56}>{T[types[0][0]] || types[0][0]}</Big>
    <Sub>{en ? `${Math.round((types[0][1] / w.total) * 100)}% of your year (${types[0][1]} of ${w.total}).` : `${Math.round((types[0][1] / w.total) * 100)}% do teu ano (${types[0][1]} de ${w.total}).`}</Sub>
    <div style={{ display: "flex", gap: 3, height: 10, borderRadius: 5, overflow: "hidden", marginTop: 22 }}>
      {types.map(([t, n]) => <div key={t} className="wr-bar" style={{ flex: n, background: TYPE_COLORS[t] || `hsl(${h},80%,65%)` }} />)}
    </div>
    {types.map(([t, n], ci) => (
      <div key={t} className="wr-a" style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 12, ...st(ci) }}>
        <Cover it={{ cover: w.coverByType[t] }} w={34} h={51} />
        <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700 }}><span>{T[t] || t}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{n}</span></div>
        <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,0.12)", marginTop: 8 }}><div className="wr-bar" style={{ height: 6, borderRadius: 3, width: `${(n / types[0][1]) * 100}%`, background: TYPE_COLORS[t] || `hsl(${h},80%,65%)`, animationDelay: `${ci * 90 + 150}ms` }} /></div>
        </div>
      </div>
    ))}
  </>) });
  if (w.busiestMonth) S.push({ id: "months", render: (h) => (<>
    <Kicker h={h}>{en ? "Month by month" : "Mês a mês"}</Kicker>
    <Big size={64}>{M[w.busiestMonth.month]}</Big>
    <Sub>{en ? `Your busiest month: ${w.busiestMonth.count} titles.` : `O teu mês mais ativo: ${w.busiestMonth.count} títulos.`}</Sub>
    <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 150, marginTop: 30 }}>
      {w.months.map((n, i) => <div key={i} style={{ flex: 1, textAlign: "center" }}>
        <div className="wr-grow" style={{ animationDelay: `${i * 50}ms`, height: Math.max(4, (n / w.busiestMonth.count) * 110), borderRadius: 3, background: i === w.busiestMonth.month ? `hsl(${h},90%,72%)` : "rgba(255,255,255,0.22)" }} />
        <div style={{ fontSize: 9, marginTop: 6, color: "rgba(241,245,249,0.5)" }}>{M[i][0]}</div></div>)}
    </div>
  </>) });
  if (w.best.length) S.push({ id: "top", render: (h) => <TopScreen w={w} en={en} h={h} /> });
  if (w.genres.length) S.push({ id: "genres", render: (h) => (<>
    <Kicker h={h}>{en ? "Favourite genres" : "Géneros favoritos"}</Kicker>
    <Big size={56}>{w.genres[0].name}</Big>
    <Sub>{en ? `${w.genres[0].count} titles.` : `${w.genres[0].count} títulos.`}</Sub>
    {w.genres.slice(1).map(g => <div key={g.name} style={{ display: "flex", justifyContent: "space-between", marginTop: 16, fontSize: 16, fontWeight: 700 }}><span>{g.name}</span><span style={{ color: "rgba(241,245,249,0.6)", fontVariantNumeric: "tabular-nums" }}>{g.count}</span></div>)}
  </>) });
  if (w.reviews.length) S.push({ id: "reviews", render: (h) => (<>
    <Kicker h={h}>{en ? "Your reviews" : "As tuas reviews"}</Kicker>
    <Big size={64}>{w.reviews.length}</Big>
    <Sub>{en ? "reviews written this year." : "reviews escritas este ano."}</Sub>
    {w.reviews.slice(0, 3).map(r => (
      <div key={r.id} style={{ marginTop: 16, padding: 12, borderRadius: 8, background: "rgba(255,255,255,0.07)", display: "flex", gap: 12 }}>
        <Cover it={r} w={40} h={60} />
        <div style={{ minWidth: 0 }}><div style={{ fontSize: 13, fontWeight: 800 }}>{r.title}{r.rating ? ` · ${r.rating}` : ""}</div>
          <div style={{ fontSize: 13, lineHeight: 1.45, marginTop: 4, color: "rgba(241,245,249,0.78)", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.review}</div></div>
      </div>))}
  </>) });
  if (w.worst) S.push({ id: "worst", render: (h) => (<>
    <Kicker h={h}>{en ? "The lowest rating" : "A pior nota"}</Kicker>
    <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}><div className="wr-a"><Cover it={w.worst} w={130} h={195} /></div><Big size={130}>{w.worst.rating}</Big></div>
    <Sub>{w.worst.title}</Sub>
  </>) });
  if (w.marathon || w.streak?.days > 1) S.push({ id: "moments", render: (h) => (<>
    <Kicker h={h}>{en ? "Moments" : "Momentos"}</Kicker>
    {w.marathon && <div style={{ marginBottom: 30 }}><Big size={64}>{w.marathon.count}</Big><Sub>{en ? `titles in 7 days, ${fmtDay(w.marathon.from, true)} to ${fmtDay(w.marathon.to, true)}.` : `títulos em 7 dias, de ${fmtDay(w.marathon.from)} a ${fmtDay(w.marathon.to)}.`}</Sub></div>}
    {w.streak?.days > 1 && <div><Big size={64}>{w.streak.days}</Big><Sub>{en ? `days in a row, ${fmtDay(w.streak.from, true)} to ${fmtDay(w.streak.to, true)}.` : `dias seguidos, de ${fmtDay(w.streak.from)} a ${fmtDay(w.streak.to)}.`}</Sub></div>}
  </>) });
  if (w.repeats.list.length) S.push({ id: "again", render: (h) => (<>
    <Kicker h={h}>{en ? "Once more" : "Outra vez"}</Kicker>
    <Big size={64}>{w.repeats.events}</Big>
    <Sub>{en ? "times you completed something again." : "vezes que completaste algo outra vez."}</Sub>
    {w.repeats.list.slice(0, 4).map((it, ri) => <Row key={it.id} i={ri} it={it} en={en} right={<div style={{ fontSize: 18, fontWeight: 900, color: `hsl(${h},95%,78%)` }}>{it.times}×</div>} />)}
  </>) });
  if (w.community && (w.community.above || w.community.below)) S.push({ id: "vs", render: (h) => (<>
    <Kicker h={h}>{en ? "You vs community" : "Tu vs comunidade"}</Kicker>
    {w.community.above && <div style={{ marginBottom: 12 }}><Sub>{en ? "You liked it much more:" : "Gostaste muito mais:"}</Sub><Row it={w.community.above} en={en} right={<div style={{ textAlign: "right", fontSize: 12 }}><Score v={w.community.above.rating} h={h} /><div style={{ color: "rgba(241,245,249,0.6)" }}>{w.community.above.score.toFixed(1)}</div></div>} /></div>}
    {w.community.below && <div><Sub>{en ? "Much less than everyone else:" : "Muito menos do que os outros:"}</Sub><Row it={w.community.below} en={en} right={<div style={{ textAlign: "right", fontSize: 12 }}><Score v={w.community.below.rating} h={h} /><div style={{ color: "rgba(241,245,249,0.6)" }}>{w.community.below.score.toFixed(1)}</div></div>} /></div>}
  </>) });
  if (w.firstLast && w.total > 1) S.push({ id: "firstlast", render: (h) => (<>
    <Kicker h={h}>{en ? "First and last" : "Primeiro e último do ano"}</Kicker>
    <Sub>{en ? "You started with" : "Começaste com"} · {fmtDay(w.firstLast.first.at, en)}</Sub><Row it={w.firstLast.first} en={en} />
    <div style={{ height: 24 }} />
    <Sub>{en ? "And finished with" : "E acabaste com"} · {fmtDay(w.firstLast.last.at, en)}</Sub><Row it={w.firstLast.last} en={en} i={2} />
  </>) });
  S.push({ id: "final", render: (h) => (<>
    <Kicker h={h}>{en ? "Summary" : "Resumo"} {w.year}</Kicker>
    <Count n={w.total} size={110} />
    <Sub>{en ? "titles completed" : "títulos completados"}</Sub>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "18px 12px", marginTop: 30 }}>
      {types.map(([t, n]) => <div key={t}><div style={{ fontSize: 28, fontWeight: 900, color: `hsl(${h},95%,78%)`, fontVariantNumeric: "tabular-nums" }}>{n}</div><div style={{ fontSize: 12, color: "rgba(241,245,249,0.65)", marginTop: 2 }}>{T[t] || t}</div></div>)}
    </div>
  </>) });
  const covers = [...w.best, ...(w.reviews || []), ...(w.repeats.list || [])].map(x => x.cover).filter(Boolean);
  const heroOf = { open: w.best[0], cats: w.best[1], months: w.best[2], top: w.best[0], genres: w.best[3], reviews: w.reviews[0], worst: w.worst, moments: w.best[4], again: w.repeats.list[0], vs: w.community?.above || w.community?.below, firstlast: w.firstLast?.first, final: w.best[0] };
  S.forEach((x, n) => { x.hero = (heroOf[x.id] && heroOf[x.id].cover) || covers[n % Math.max(1, covers.length)] || ""; });
  return S;
}

export function WrappedView({ library, lang, onClose }) {
  const en = lang === "en";
  const w = useMemo(() => computeWrapped(library), [library]);
  const screens = useMemo(() => (w.isEmpty ? [] : buildScreens(w, en)), [w, en]);
  const [i, setI] = useState(0);
  const last = screens.length - 1;
  const go = useCallback((d) => setI(x => Math.min(last, Math.max(0, x + d))), [last]);

  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [go, onClose]);

  const h = HUES[i % HUES.length];
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Wrapped" style={{ position: "fixed", inset: 0, zIndex: 500, background: "#05070b", display: "flex", alignItems: "center", justifyContent: "center", color: "#f1f5f9" }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 440, height: "100%", maxHeight: 860, background: bg(h), overflow: "hidden", userSelect: "none" }}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 3) go(-1); else go(1); }}>
        <Backdrop src={screens[i]?.hero} h={h} covers={w.covers} seed={i} />
        <div style={{ position: "absolute", left: 12, right: 12, top: "calc(10px + env(safe-area-inset-top))", display: "flex", gap: 4, zIndex: 2 }}>
          {screens.map((s, n) => <div key={s.id} style={{ flex: 1, height: 3, borderRadius: 2, background: n <= i ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.22)" }} />)}
        </div>
        <button type="button" aria-label={en ? "Close" : "Fechar"} onClick={(e) => { e.stopPropagation(); onClose(); }}
          style={{ position: "absolute", right: 10, top: "calc(22px + env(safe-area-inset-top))", zIndex: 3, width: 40, height: 40, borderRadius: 8, border: "none", background: "rgba(0,0,0,0.3)", color: "#fff", cursor: "pointer", fontSize: 20, lineHeight: 1 }}>×</button>
        <div style={{ position: "absolute", inset: 0, padding: "calc(70px + env(safe-area-inset-top)) 26px calc(40px + env(safe-area-inset-bottom))", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {w.isEmpty
            ? <div><Kicker h={225}>TrackAll Wrapped {w.year}</Kicker><Sub>{en ? "No titles completed with a date this year yet." : "Ainda não tens títulos completados com data neste ano."}</Sub></div>
            : <div key={screens[i].id}>{screens[i].render(h)}</div>}
        </div>
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: "calc(14px + env(safe-area-inset-bottom))", display: "flex", justifyContent: "center", alignItems: "center", gap: 8, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.8, color: "rgba(241,245,249,0.38)", pointerEvents: "none" }}>
          <span style={{ width: 16, height: 16, borderRadius: 4, background: "rgba(241,245,249,0.38)", color: "#0b0f1a", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10 }}>T</span>TRACKALL · {w.year}
        </div>
        <style>{".wr-a{animation:wrIn .55s cubic-bezier(.2,.7,.2,1) both}.wr-fade{animation:wrFade .8s ease both}.wr-bar{transform-origin:left;animation:wrBar .8s cubic-bezier(.2,.7,.2,1) both}.wr-grow{transform-origin:bottom;animation:wrGrow .7s cubic-bezier(.2,.7,.2,1) both}@keyframes wrDrift{from{translate:0 0}to{translate:0 -22px}}.wr-drift{animation:wrDrift 12s ease-in-out infinite alternate}@keyframes wrIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}@keyframes wrFade{from{opacity:0}to{opacity:.55}}@keyframes wrBar{from{transform:scaleX(0)}to{transform:none}}@keyframes wrGrow{from{transform:scaleY(0)}to{transform:none}}@media (prefers-reduced-motion:reduce){.wr-a,.wr-fade,.wr-bar,.wr-grow,.wr-drift{animation:none!important}}"}</style>
      </div>
    </div>, document.body);
}
