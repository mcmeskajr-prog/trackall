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

function Row({ it, en, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
      <Cover it={it} w={44} h={66} />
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
      {list.map((it, i) => <Row key={it.id} it={it} en={en} right={<Score v={it.rating} h={h} />} />)}
    </>
  );
}

export function buildScreens(w, en) {
  const T = en ? TYPE_EN : TYPE_PT;
  const M = en ? MONTH_EN : MONTH_PT;
  const S = [];
  const types = Object.entries(w.byType).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  S.push({ id: "open", render: (h) => (<>
    <Kicker h={h}>TrackAll Wrapped {w.year}</Kicker>
    <Big size={120}>{w.total}</Big>
    <Sub>{en ? "titles completed this year" : "títulos completados este ano"}</Sub>
    {w.undated > 0 && <Sub>{en ? `${w.undated} completed without a date were left out.` : `${w.undated} completos sem data ficaram de fora.`}</Sub>}
  </>) });
  if (types.length) S.push({ id: "cats", render: (h) => (<>
    <Kicker h={h}>{en ? "By category" : "Por categoria"}</Kicker>
    {types.map(([t, n]) => (
      <div key={t} style={{ marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700 }}><span>{T[t] || t}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{n}</span></div>
        <div style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,0.12)", marginTop: 6 }}><div style={{ height: 4, borderRadius: 2, width: `${(n / types[0][1]) * 100}%`, background: TYPE_COLORS[t] || `hsl(${h},80%,65%)` }} /></div>
      </div>
    ))}
  </>) });
  if (w.busiestMonth) S.push({ id: "months", render: (h) => (<>
    <Kicker h={h}>{en ? "Month by month" : "Mês a mês"}</Kicker>
    <Big size={64}>{M[w.busiestMonth.month]}</Big>
    <Sub>{en ? `Your busiest month: ${w.busiestMonth.count} titles.` : `O teu mês mais ativo: ${w.busiestMonth.count} títulos.`}</Sub>
    <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 130, marginTop: 28 }}>
      {w.months.map((n, i) => <div key={i} style={{ flex: 1, textAlign: "center" }}>
        <div style={{ height: Math.max(3, (n / w.busiestMonth.count) * 100), borderRadius: 3, background: i === w.busiestMonth.month ? `hsl(${h},90%,72%)` : "rgba(255,255,255,0.22)" }} />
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
    <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}><Cover it={w.worst} w={96} h={144} /><Big size={96}>{w.worst.rating}</Big></div>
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
    {w.repeats.list.slice(0, 4).map(it => <Row key={it.id} it={it} en={en} right={<div style={{ fontSize: 18, fontWeight: 900, color: `hsl(${h},95%,78%)` }}>{it.times}×</div>} />)}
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
    <Sub>{en ? "And finished with" : "E acabaste com"} · {fmtDay(w.firstLast.last.at, en)}</Sub><Row it={w.firstLast.last} en={en} />
  </>) });
  S.push({ id: "final", render: (h) => (<>
    <Kicker h={h}>{en ? "Summary" : "Resumo"} {w.year}</Kicker>
    <Big size={96}>{w.total}</Big>
    <Sub>{en ? "titles completed" : "títulos completados"}</Sub>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "18px 12px", marginTop: 30 }}>
      {types.map(([t, n]) => <div key={t}><div style={{ fontSize: 28, fontWeight: 900, color: `hsl(${h},95%,78%)`, fontVariantNumeric: "tabular-nums" }}>{n}</div><div style={{ fontSize: 12, color: "rgba(241,245,249,0.65)", marginTop: 2 }}>{T[t] || t}</div></div>)}
    </div>
  </>) });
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
      <div style={{ position: "relative", width: "100%", maxWidth: 440, height: "100%", maxHeight: 860, background: bg(h), overflow: "hidden", transition: "background .4s", userSelect: "none" }}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 3) go(-1); else go(1); }}>
        <div style={{ position: "absolute", left: 12, right: 12, top: "calc(10px + env(safe-area-inset-top))", display: "flex", gap: 4, zIndex: 2 }}>
          {screens.map((s, n) => <div key={s.id} style={{ flex: 1, height: 3, borderRadius: 2, background: n <= i ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.22)" }} />)}
        </div>
        <button type="button" aria-label={en ? "Close" : "Fechar"} onClick={(e) => { e.stopPropagation(); onClose(); }}
          style={{ position: "absolute", right: 10, top: "calc(22px + env(safe-area-inset-top))", zIndex: 3, width: 40, height: 40, borderRadius: 8, border: "none", background: "rgba(0,0,0,0.3)", color: "#fff", cursor: "pointer", fontSize: 20, lineHeight: 1 }}>×</button>
        <div style={{ position: "absolute", inset: 0, padding: "calc(70px + env(safe-area-inset-top)) 26px calc(40px + env(safe-area-inset-bottom))", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {w.isEmpty
            ? <div><Kicker h={225}>TrackAll Wrapped {w.year}</Kicker><Sub>{en ? "No titles completed with a date this year yet." : "Ainda não tens títulos completados com data neste ano."}</Sub></div>
            : <div key={screens[i].id} style={{ animation: "wrIn .35s ease" }}>{screens[i].render(h)}</div>}
        </div>
        <style>{"@keyframes wrIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){[style*='wrIn']{animation:none!important}}"}</style>
      </div>
    </div>, document.body);
}
