import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { computeWrapped } from "../lib/wrapped";
import { renderWrappedImage, centerOut } from "../lib/wrappedImage";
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
function useCoverHue(src, fb) {
  const [h, setH] = useState(fb);
  useEffect(() => {
    setH(fb);
    if (!src) return undefined;
    let dead = false;
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = c.height = 12;
        const x = c.getContext("2d"); x.drawImage(im, 0, 0, 12, 12);
        const d = x.getImageData(0, 0, 12, 12).data;
        let sx = 0, sy = 0, wt = 0;
        for (let k = 0; k < d.length; k += 4) {
          const r = d[k] / 255, g = d[k + 1] / 255, b = d[k + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dl = mx - mn;
          if (dl < 0.12 || l < 0.12 || l > 0.9) continue;
          const sat = dl / (1 - Math.abs(2 * l - 1));
          let hh = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; hh *= 60;
          sx += Math.cos(hh * Math.PI / 180) * sat; sy += Math.sin(hh * Math.PI / 180) * sat; wt += sat;
        }
        if (!dead && wt > 0.8) setH(Math.round((Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360));
      } catch { /* capa sem CORS: fica a cor por omissão */ }
    };
    im.src = src;
    return () => { dead = true; };
  }, [src, fb]);
  return h;
}
const zw = { width: "calc(100% * var(--z, 1))", marginLeft: "auto", marginRight: "auto" };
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

const Fan = ({ items, back = [] }) => {
  const n = items.length, m = back.length;
  const sf = n > 5 ? 10 : 14, sb = 9.2;
  return (
    <div style={{ position: "relative", height: 318, marginBottom: 22, ...zw }}>
      {back.map((src, i) => {
        const o = i - (m - 1) / 2;
        return <div key={"b" + i} className="wr-a wr-bob" style={{ position: "absolute", left: `calc(50% + ${o * sb}%)`, top: Math.abs(o) * 7, marginLeft: -38, rotate: `${o * 5}deg`, opacity: 0.55, filter: "saturate(.8)", zIndex: 0, animationDelay: `${i * 60}ms` }}><Cover it={{ cover: src }} w={76} h={114} /></div>;
      })}
      {items.map((it, i) => {
        const o = i - (n - 1) / 2;
        return <div key={it.id} className="wr-a" style={{ position: "absolute", left: `calc(50% + ${o * sf}%)`, top: 136 + Math.abs(o) * 8, marginLeft: -50, rotate: `${o * (n > 5 ? 6 : 7)}deg`, zIndex: 10 - Math.abs(o), animationDelay: `${300 + i * 90}ms` }}><Cover it={it} w={100} h={150} /></div>;
      })}
    </div>
  );
};

const Strip = ({ covers, h, size = 46, label, center }) => covers && covers.length ? (
  <div style={{ marginTop: 22, textAlign: center ? "center" : "left" }}>
    {label && <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.4, textTransform: "uppercase", color: `hsl(${h},80%,78%)`, marginBottom: 10 }}>{label}</div>}
    <div style={{ display: "flex", gap: 8, justifyContent: center ? "center" : "flex-start" }}>{covers.map((c, i) => (
      <div key={c + i} className="wr-a" style={{ flex: `0 1 ${size}px`, minWidth: 0, ...st(i, 250) }}>
        <div style={{ width: "100%", aspectRatio: "2/3", borderRadius: 6, overflow: "hidden", background: "rgba(255,255,255,0.08)", boxShadow: "0 6px 16px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.12)" }}>
          <img src={c} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </div>
      </div>))}</div>
  </div>
) : null;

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
        <div key={tab} className="wr-a wr-glow" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", margin: "18px 0 10px", "--g": `hsl(${h},90%,65%)` }}>
          <Cover it={list[0]} w={150} h={225} rank={1} />
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 14, lineHeight: 1.2 }}>{list[0].title}</div>
          <div style={{ fontSize: 34, fontWeight: 900, marginTop: 4, color: `hsl(${h},95%,78%)` }}>{list[0].rating}</div>
        </div>
      )}
      {list.slice(1).map((it, i) => <Row key={tab + it.id} it={it} en={en} i={i + 1} right={<Score v={it.rating} h={h} />} />)}
    </>
  );
}

const cardBox = (h) => ({ position: "relative", overflow: "hidden", borderRadius: 14, padding: "20px 20px 18px", background: `radial-gradient(130% 80% at 50% -15%, hsl(${h},75%,34%) 0%, transparent 62%), linear-gradient(170deg, hsl(${h},48%,16%) 0%, hsl(${h},42%,8%) 100%)`, border: `1px solid hsla(${h},80%,70%,0.35)`, boxShadow: `0 24px 60px hsla(${h},80%,40%,0.35), inset 0 1px 0 rgba(255,255,255,0.12)` });
function CardHead({ w, h, name, label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.8, color: `hsl(${h},90%,80%)` }}>
      <span style={{ width: 18, height: 18, borderRadius: 5, background: `hsl(${h},90%,80%)`, color: "#0b0f1a", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>T</span>
      <span>{label || `TRACKALL · WRAPPED ${w.year}`}</span>
      {name && <span style={{ marginLeft: "auto", letterSpacing: 0.4, opacity: 0.75, fontWeight: 700 }}>@{name}</span>}
    </div>
  );
}

function ResumoCard({ w, en, h, types, name }) {
  const T = en ? TYPE_EN : TYPE_PT;
  const M = en ? MONTH_EN : MONTH_PT;
  const tops = centerOut(w.best.slice(0, 5));
  const facts = [
    w.busiestMonth && { k: en ? "Top month" : "Mês top", v: M[w.busiestMonth.month] },
    w.streak?.days > 1 && { k: en ? "Streak" : "Sequência", v: `${w.streak.days} ${en ? "days" : "dias"}` },
    w.genres[0] && { k: en ? "Genre" : "Género", v: w.genres[0].name },
  ].filter(Boolean);
  return (
    <div className="wr-card" style={cardBox(h)}>
      <div className="wr-shine" aria-hidden="true" />
      <CardHead w={w} h={h} name={name} />
      <div style={{ display: "flex", alignItems: "flex-end", gap: 12, marginTop: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Count n={w.total} size={88} />
          <div style={{ fontSize: 14, color: "rgba(241,245,249,0.75)", marginTop: 6 }}>{en ? "titles completed" : "títulos completados"}</div>
        </div>
        {w.avgRating > 0 && <div style={{ textAlign: "right", paddingBottom: 2 }}><div style={{ fontSize: 26, fontWeight: 900, color: `hsl(${h},95%,78%)` }}>{w.avgRating.toFixed(1)}</div><div style={{ fontSize: 11, color: "rgba(241,245,249,0.6)" }}>{en ? "average" : "média"}</div></div>}
      </div>
      <div style={{ position: "relative", height: 128, margin: "18px auto 6px", ...zw }}>
        {tops.map((it, i) => { const o = i - (tops.length - 1) / 2; return <div key={it.id} className="wr-a" style={{ position: "absolute", left: `calc(50% + ${o * 19.5}%)`, top: Math.abs(o) * 9, marginLeft: -36, rotate: `${o * 6}deg`, zIndex: 9 - Math.abs(o), animationDelay: `${300 + i * 110}ms` }}><Cover it={it} w={72} h={108} /></div>; })}
      </div>
      <div style={{ height: 1, background: "rgba(255,255,255,0.14)", margin: "16px 0 14px" }} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px 10px" }}>
        {types.slice(0, 6).map(([t, n], i) => (
          <div key={t} className="wr-a" style={{ paddingTop: 8, borderTop: `3px solid ${TYPE_COLORS[t] || `hsl(${h},80%,65%)`}`, ...st(i, 500) }}>
            <Count n={n} size={28} />
            <div style={{ fontSize: 11.5, color: "rgba(241,245,249,0.68)", marginTop: 3 }}>{T[t] || t}</div>
          </div>))}
      </div>
      {facts.length > 0 && <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        {facts.map((f, i) => <div key={f.k} className="wr-a" style={{ flex: 1, minWidth: 0, padding: "9px 10px", borderRadius: 8, background: "rgba(255,255,255,0.08)", ...st(i, 900) }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "rgba(241,245,249,0.55)" }}>{f.k}</div>
          <div style={{ fontSize: 14, fontWeight: 800, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.v}</div>
        </div>)}
      </div>}
    </div>
  );
}

function Top9Card({ w, en, h, name }) {
  const list = w.best.slice(0, 9);
  return (
    <div className="wr-card" style={cardBox(h)}>
      <div className="wr-shine" aria-hidden="true" />
      <CardHead w={w} h={h} name={name} />
      <div style={{ fontSize: 24, fontWeight: 900, marginTop: 14 }}>{en ? "The best of the year" : "Os melhores do ano"}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px 10px", marginTop: 14, width: "calc(100% * var(--z, 1))", marginLeft: "auto", marginRight: "auto" }}>
        {list.map((it, i) => (
          <div key={it.id} className="wr-a" style={{ minWidth: 0, ...st(i, 150) }}>
            <div style={{ position: "relative", width: "100%", aspectRatio: "2/3", borderRadius: 6, overflow: "hidden", background: "rgba(255,255,255,0.08)", boxShadow: "0 6px 14px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.12)" }}>
              {it.cover && <img src={it.cover} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
              <div style={{ position: "absolute", left: 4, top: 4, minWidth: 18, height: 18, padding: "0 4px", boxSizing: "border-box", borderRadius: 5, background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, marginTop: 5, lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</div>
          </div>))}
      </div>
    </div>
  );
}

function CategoriaCard({ w, en, h, types, name, cat, setCat }) {
  const T = en ? TYPE_EN : TYPE_PT;
  const avail = types.map(([t]) => t).filter(t => (w.topByType[t] || []).length);
  if (!cat || !w.topByType[cat]) return <div className="wr-card" style={cardBox(h)}><CardHead w={w} h={h} name={name} /><Sub>{en ? "No rated titles yet." : "Ainda sem títulos com nota."}</Sub></div>;
  const list = w.topByType[cat];
  const n = w.byType[cat];
  return (
    <div className="wr-card" style={cardBox(h)}>
      <div className="wr-shine" aria-hidden="true" />
      <CardHead w={w} h={h} name={name} />
      <div style={{ display: "flex", gap: 14, marginTop: 14, flexWrap: "wrap" }} onClick={e => e.stopPropagation()}>
        {avail.map(t => <button key={t} type="button" onClick={() => setCat(t)} style={{ background: "none", border: "none", padding: "3px 0", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, color: t === cat ? "#fff" : "rgba(241,245,249,0.45)", borderBottom: `2px solid ${t === cat ? (TYPE_COLORS[t] || "#fff") : "transparent"}` }}>{T[t] || t}</button>)}
      </div>
      <div key={cat}>
        <div style={{ fontSize: 44, fontWeight: 900, lineHeight: 1, letterSpacing: -1, marginTop: 14 }}>{T[cat] || cat}</div>
        <div style={{ fontSize: 14, color: "rgba(241,245,249,0.75)", marginTop: 6 }}>{en ? `${n} completed` : `${n} completados`}</div>
        {list.map((it, i) => (
          <div key={it.id} className="wr-a" style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, ...st(i, 100) }}>
            <Cover it={it} w={i === 0 ? 62 : 46} h={i === 0 ? 93 : 69} rank={i + 1} />
            <div style={{ flex: 1, minWidth: 0, fontSize: i === 0 ? 16 : 14, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</div>
            <Score v={it.rating} h={h} />
          </div>))}
      </div>
    </div>
  );
}

function FinalScreen({ w, en, h, types, name }) {
  const [v, setV] = useState("resumo");
  const avail = types.map(([t]) => t).filter(t => (w.topByType[t] || []).length);
  const [cat, setCat] = useState(avail[0]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState(false);
  const opts = [["resumo", en ? "Summary" : "Resumo"], ["top9", "Top 9"], ["cat", en ? "Category" : "Categoria"]];
  const Card = v === "top9" ? Top9Card : v === "cat" ? CategoriaCard : ResumoCard;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const data = { variant: v, w, en, hue: h, name, types, cat };
  const save = (blob, ext) => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `trackall-wrapped-${w.year}-${v}.${ext}`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const run = (kind) => async () => {
    if (busy) return;
    setBusy(kind); setErr(false);
    try {
      const blob = await renderWrappedImage(data);
      if (kind === "share") {
        const file = new File([blob], `trackall-wrapped-${w.year}.png`, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `TrackAll Wrapped ${w.year}` });
        else save(blob, "png");
      } else save(blob, "png");
    } catch (e) { if (e?.name !== "AbortError") setErr(true); }
    setBusy("");
  };
  const act = { display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: "8px 2px", cursor: busy ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: "rgba(241,245,249,0.7)" };
  const ico = (d2) => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d2}</svg>;
  const lbl = (kind, text) => (busy === kind ? (en ? "Creating…" : "A criar…") : text);
  return (
    <div style={{ paddingBottom: 46 }}>
      <Card key={v} w={w} en={en} h={h} types={types} name={name} cat={cat} setCat={setCat} />
      <div onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 10, background: "rgba(255,255,255,0.08)", marginTop: 16 }}>
          {opts.map(([k, l]) => <button key={k} type="button" onClick={() => setV(k)} style={{ flex: 1, height: 36, borderRadius: 7, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800, color: v === k ? "#0b0f1a" : "rgba(241,245,249,0.75)", background: v === k ? `hsl(${h},90%,80%)` : "transparent" }}>{l}</button>)}
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 20, marginTop: 6 }}>
          {canShare && <button type="button" onClick={run("share")} style={act}>{ico(<><path d="M12 15V3" /><path d="M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></>)}{lbl("share", en ? "Share" : "Partilhar")}</button>}
          <button type="button" onClick={run("image")} style={act}>{ico(<><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="1.6" /><path d="M21 16l-5-5-9 9" /></>)}{lbl("image", en ? "Save image" : "Guardar imagem")}</button>
        </div>
        {err && <div style={{ fontSize: 12.5, marginTop: 6, textAlign: "center", color: "#fda4af" }}>{en ? "Couldn't create it. Try again." : "Não foi possível criar. Tenta outra vez."}</div>}
      </div>
    </div>
  );
}

const REV_CAP = 40;
const REV_BOX = "min(400px, 48vh)";
// Fase 1: as reviews passam depressa e abrandam até assentarem na melhor
const tickPool = (list) => list.slice(0, 12).reverse();
const tickDelays = (m) => Array.from({ length: m }, (_, j) => Math.round(75 * Math.pow(1.17, j)));
const fmtRating = (r) => (r > 0 ? (Number.isInteger(r) ? r : r.toFixed(1)) : "");

function RevRow({ it, open, onToggle, h, en, clamp, anim, delay = 0 }) {
  const rating = fmtRating(it.rating);
  return (
    <div onClick={onToggle} className={anim ? "wr-a" : undefined} style={{ display: "flex", gap: 12, padding: open ? 14 : 10, marginBottom: 8, borderRadius: 12, cursor: onToggle ? "pointer" : "default", animationDelay: `${delay}ms`,
      background: open ? "rgba(18,22,32,0.9)" : "rgba(255,255,255,0.06)", border: `1px solid ${open ? `hsla(${h},80%,70%,0.4)` : "rgba(255,255,255,0.08)"}`, boxShadow: open ? "0 14px 32px rgba(0,0,0,0.45)" : "none" }}>
      <div style={{ flexShrink: 0 }}><Cover it={it} w={open ? 84 : 40} h={open ? 126 : 60} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: open ? 16 : 14, fontWeight: 800, lineHeight: 1.2, ...(open ? {} : { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }) }}>{it.title}</div>
          {rating && <div style={{ fontSize: open ? 22 : 15, fontWeight: 900, color: `hsl(${h},95%,80%)`, fontVariantNumeric: "tabular-nums" }}>{rating}</div>}
        </div>
        {open && <div style={{ fontSize: 12, marginTop: 2, color: "rgba(241,245,249,0.5)" }}>{fmtDay(it.reviewAt, en)}</div>}
        <div style={{ fontSize: open ? 14.5 : 12.5, lineHeight: open ? 1.5 : 1.4, marginTop: open ? 8 : 3, color: open ? "rgba(241,245,249,0.9)" : "rgba(241,245,249,0.62)", whiteSpace: "pre-line", overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: open ? (clamp || 999) : 2 }}>{it.review}</div>
      </div>
    </div>
  );
}

function ReviewsScreen({ w, en, h, paused, ctl }) {
  const list = useMemo(() => w.reviews.slice(0, REV_CAP), [w]);
  const more = w.reviews.length - list.length;
  const calm = useMemo(() => reduced(), []);
  const pool = useMemo(() => tickPool(list), [list]);
  const delays = useMemo(() => tickDelays(pool.length), [pool]);
  const [ph, setPh] = useState(calm || list.length < 2 ? 1 : 0);
  const [j, setJ] = useState(0);
  const [open, setOpen] = useState(0);
  useEffect(() => {
    if (ph !== 0 || paused) return undefined;
    const t = setTimeout(() => { if (j >= pool.length - 1) setPh(1); else setJ(x => x + 1); }, delays[j]);
    return () => clearTimeout(t);
  }, [ph, j, paused, pool, delays]);
  const freeze = () => { if (ph === 1) ctl.freeze(); };
  const total = w.reviews.length;
  return (<>
    <Kicker h={h}>{en ? "Your reviews" : "As tuas reviews"}</Kicker>
    <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}><Count n={total} size={72} /><div style={{ fontSize: 15, color: "rgba(241,245,249,0.72)" }}>{en ? (total === 1 ? "review written this year" : "reviews written this year") : (total === 1 ? "review escrita este ano" : "reviews escritas este ano")}</div></div>
    <div style={{ height: 22, marginTop: 10, fontSize: 11.5, fontWeight: 700, letterSpacing: 0.4, color: "rgba(241,245,249,0.5)", opacity: ph === 1 && list.length > 2 && !ctl.frozen ? 1 : 0, transition: "opacity .3s" }}>↓ {en ? "scroll for all of them" : "desliza para ver todas"}</div>
    <div onPointerDown={(e) => { e.stopPropagation(); freeze(); }} onClick={(e) => e.stopPropagation()} onScroll={(e) => { if (e.currentTarget.scrollTop > 4) freeze(); }}
      style={{ height: REV_BOX, overflowY: ph === 1 ? "auto" : "hidden", touchAction: "pan-y", overscrollBehavior: "contain", scrollbarWidth: "none",
        WebkitMaskImage: ph === 1 ? "linear-gradient(to bottom,#000 calc(100% - 26px),transparent)" : "none", maskImage: ph === 1 ? "linear-gradient(to bottom,#000 calc(100% - 26px),transparent)" : "none" }}>
      {ph === 0 ? (<>
        <RevRow it={pool[j]} open h={h} en={en} clamp={4} />
        {list.slice(1, 4).map((_, n) => <div key={n} aria-hidden="true" style={{ height: 60, marginBottom: 8, borderRadius: 12, background: "rgba(255,255,255,0.04)" }} />)}
      </>) : (<>
        {list.map((r, n) => <RevRow key={n} it={r} open={open === n} h={h} en={en} anim={n > 0} delay={Math.min(n, 8) * 70}
          onToggle={list.length > 1 ? () => { ctl.freeze(); setOpen(o => (o === n ? null : n)); } : undefined} />)}
        {more > 0 && <div style={{ textAlign: "center", fontSize: 12.5, margin: "4px 0 10px", color: "rgba(241,245,249,0.5)" }}>{en ? `+ ${more} more in your profile` : `+ ${more} no teu perfil`}</div>}
        {list.length > 2 && <button type="button" onClick={(e) => { e.stopPropagation(); ctl.next(); }} style={{ width: "100%", height: 40, marginBottom: 30, borderRadius: 8, border: "1px solid rgba(255,255,255,0.18)", background: "transparent", color: "rgba(241,245,249,0.85)", fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, cursor: "pointer" }}>{en ? "Continue" : "Continuar"} ›</button>}
      </>)}
    </div>
  </>);
}

export function buildScreens(w, en, name = "") {
  const T = en ? TYPE_EN : TYPE_PT;
  const M = en ? MONTH_EN : MONTH_PT;
  const S = [];
  const types = Object.entries(w.byType).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  S.push({ id: "open", render: (h) => (<>
    {w.best.length >= 3 && <Fan items={w.best.slice(0, 7)} back={w.covers.filter(c => !w.best.slice(0, 7).some(b => b.cover === c)).slice(0, 9)} />}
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
    <Strip center covers={w.busiestMonth.covers} h={h} size={52} label={en ? `In ${M[w.busiestMonth.month]}` : `Em ${M[w.busiestMonth.month]}`} />
  </>) });
  if (w.best.length) S.push({ id: "top", render: (h) => <TopScreen w={w} en={en} h={h} /> });
  if (w.genres.length) S.push({ id: "genres", render: (h) => (<>
    <Kicker h={h}>{en ? "Favourite genres" : "Géneros favoritos"}</Kicker>
    <Big size={56}>{w.genres[0].name}</Big>
    <Sub>{en ? "is your genre of the year." : "é o teu género do ano."}</Sub>
    <div style={{ marginTop: 26 }}>
      {w.genres.map((g, gi) => <div key={g.name} className="wr-a" style={{ marginTop: gi ? 18 : 0, ...st(gi, 120) }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: gi ? 16 : 17, fontWeight: 800 }}><span>{g.name}</span><span style={{ color: gi ? "rgba(241,245,249,0.6)" : `hsl(${h},95%,78%)`, fontVariantNumeric: "tabular-nums" }}>{g.count} {en ? "titles" : "títulos"}</span></div>
        <div style={{ height: 6, borderRadius: 3, marginTop: 7, background: "rgba(255,255,255,0.12)" }}><div className="wr-bar" style={{ height: 6, borderRadius: 3, width: `${(g.count / w.genres[0].count) * 100}%`, background: `hsl(${h},${gi ? 80 : 92}%,${gi ? 66 - gi * 4 : 72}%)`, animationDelay: `${gi * 90 + 250}ms` }} /></div>
      </div>)}
    </div>
    <Strip covers={w.genres[0].covers} h={h} size={54} label={en ? `Your best ${w.genres[0].name}` : `Os teus melhores de ${w.genres[0].name}`} />
  </>) });
  if (w.reviews.length) S.push({ id: "reviews", render: (h, paused, ctl) => <ReviewsScreen w={w} en={en} h={h} paused={paused} ctl={ctl} /> });
  if (w.worst) S.push({ id: "worst", render: (h) => (<>
    <Kicker h={h}>{en ? "The lowest rating" : "A pior nota"}</Kicker>
    <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}><div className="wr-a"><Cover it={w.worst} w={130} h={195} /></div><Count n={w.worst.rating} size={130} /></div>
    <Sub>{w.worst.title}</Sub>
    {w.avgRating > 0 && <Sub>{en ? `Your average this year: ${w.avgRating.toFixed(1)}.` : `A tua média este ano: ${w.avgRating.toFixed(1)}.`}</Sub>}
  </>) });
  if (w.marathon || w.streak?.days > 1) S.push({ id: "moments", render: (h) => {
    const yearBar = (from, to) => {
      const y0 = new Date(w.year, 0, 1).getTime(), span = 365 * 86400000;
      const l = Math.max(0, (from - y0) / span) * 100, wd = Math.max(1.6, ((to - from + 86400000) / span) * 100);
      return (
        <div style={{ marginTop: 18 }}>
          <div style={{ position: "relative", height: 6, borderRadius: 3, background: "rgba(255,255,255,0.12)" }}><div className="wr-bar" style={{ position: "absolute", left: `${l}%`, width: `${Math.min(wd, 100 - l)}%`, height: 6, borderRadius: 3, background: `hsl(${h},92%,72%)`, animationDelay: "400ms" }} /></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, marginTop: 6, color: "rgba(241,245,249,0.45)" }}>{(en ? MONTH_EN : MONTH_PT).map(m => <span key={m}>{m[0]}</span>)}</div>
        </div>
      );
    };
    const panel = { padding: "20px 18px", borderRadius: 12, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)" };
    return (<>
      <Kicker h={h}>{en ? "Moments" : "Momentos"}</Kicker>
      {w.marathon && <div className="wr-a" style={{ ...panel, marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.4, textTransform: "uppercase", color: `hsl(${h},80%,78%)` }}>{en ? "Marathon" : "Maratona"}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 8 }}><Count n={w.marathon.count} size={64} /><div style={{ fontSize: 15, lineHeight: 1.4, color: "rgba(241,245,249,0.8)" }}>{en ? "titles in 7 days" : "títulos em 7 dias"}<div style={{ fontSize: 13, color: "rgba(241,245,249,0.55)" }}>{fmtDay(w.marathon.from, en)} – {fmtDay(w.marathon.to, en)}</div></div></div>
        {yearBar(w.marathon.from, w.marathon.to)}
        <Strip covers={w.marathon.covers} h={h} size={36} />
      </div>}
      {w.streak?.days > 1 && <div className="wr-a" style={{ ...panel, ...st(2) }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.4, textTransform: "uppercase", color: `hsl(${h},80%,78%)` }}>{en ? "Longest streak" : "Maior sequência"}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 8 }}><Count n={w.streak.days} size={64} /><div style={{ fontSize: 15, lineHeight: 1.4, color: "rgba(241,245,249,0.8)" }}>{en ? "days in a row" : "dias seguidos"}<div style={{ fontSize: 13, color: "rgba(241,245,249,0.55)" }}>{fmtDay(w.streak.from, en)} – {fmtDay(w.streak.to, en)}</div></div></div>
        {yearBar(w.streak.from, w.streak.to)}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 16 }}>
          {Array.from({ length: Math.min(w.streak.days, 42) }, (_, n) => <div key={n} className="wr-dot" style={{ width: 22, height: 22, borderRadius: 5, background: `hsl(${h},90%,${60 + (n % 3) * 4}%)`, animationDelay: `${300 + n * 40}ms` }} />)}
        </div>
      </div>}
    </>);
  } });
  if (w.repeats.list.length) S.push({ id: "again", render: (h) => (<>
    <Kicker h={h}>{en ? "Once more" : "Outra vez"}</Kicker>
    <Count n={w.repeats.events} size={72} />
    <Sub>{en ? "times you completed something again." : "vezes que completaste algo outra vez."}</Sub>
    {w.repeats.list.slice(0, 4).map((it, ri) => <Row key={it.id} i={ri} it={it} en={en} right={<div style={{ fontSize: 18, fontWeight: 900, color: `hsl(${h},95%,78%)` }}>{it.times}×</div>} />)}
  </>) });
  if (w.community && (w.community.above || w.community.below)) S.push({ id: "vs", render: (h) => {
    const f1 = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
    const bar = (label, v, color, d) => (
      <div style={{ marginTop: 9 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "rgba(241,245,249,0.75)" }}><span>{label}</span><span style={{ fontVariantNumeric: "tabular-nums", color: "#fff" }}>{f1(v)}</span></div>
        <div style={{ height: 6, borderRadius: 3, marginTop: 4, background: "rgba(255,255,255,0.12)" }}><div className="wr-bar" style={{ height: 6, borderRadius: 3, width: `${v * 10}%`, background: color, animationDelay: `${d}ms` }} /></div>
      </div>
    );
    const card = (it, title, i) => (
      <div className="wr-a" style={{ display: "flex", gap: 16, padding: 16, borderRadius: 12, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)", marginTop: 14, ...st(i, 100) }}>
        <Cover it={it} w={92} h={138} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", color: `hsl(${h},85%,78%)` }}>{title}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: `hsl(${h},95%,80%)`, fontVariantNumeric: "tabular-nums" }}>{it.diff > 0 ? "+" : "−"}{Math.abs(it.diff).toFixed(1)}</div>
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, marginTop: 6, lineHeight: 1.2, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{it.title}</div>
          {bar(en ? "You" : "Tu", it.rating, `hsl(${h},92%,72%)`, 300 + i * 120)}
          {bar(en ? "Community" : "Comunidade", it.score, "rgba(255,255,255,0.5)", 420 + i * 120)}
        </div>
      </div>
    );
    const c = w.community;
    const higher = c.avgMine >= c.avgPublic;
    return (<>
      <Kicker h={h}>{en ? "You vs community" : "Tu vs comunidade"}</Kicker>
      <Big size={44}>{en ? "Where you disagreed" : "Onde discordaste"}</Big>
      {c.above && card(c.above, en ? "You liked it more" : "Gostaste mais", 0)}
      {c.below && card(c.below, en ? "You liked it less" : "Gostaste menos", 1)}
      <div className="wr-a" style={{ marginTop: 22, ...st(3, 200) }}>
        <div style={{ display: "flex", gap: 22 }}>
          <div style={{ flex: 1 }}><div style={{ fontSize: 30, fontWeight: 900, color: `hsl(${h},95%,80%)`, fontVariantNumeric: "tabular-nums" }}>{c.avgMine.toFixed(1)}</div><div style={{ fontSize: 12, color: "rgba(241,245,249,0.65)" }}>{en ? "your average" : "a tua média"}</div></div>
          <div style={{ flex: 1 }}><div style={{ fontSize: 30, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{c.avgPublic.toFixed(1)}</div><div style={{ fontSize: 12, color: "rgba(241,245,249,0.65)" }}>{en ? "community average" : "média da comunidade"}</div></div>
        </div>
        <Sub>{Math.abs(c.avgMine - c.avgPublic) < 0.3 ? (en ? "You and the community are almost always on the same page." : "Tu e a comunidade costumam estar de acordo.") : higher ? (en ? "You rate higher than the community." : "Dás notas mais altas do que a comunidade.") : (en ? "You rate lower than the community." : "Dás notas mais baixas do que a comunidade.")}</Sub>
      </div>
    </>);
  } });
  if (w.firstLast && w.total > 1) S.push({ id: "firstlast", render: (h) => {
    const entry = (it, label, i) => (
      <div className="wr-a" style={{ display: "flex", alignItems: "center", gap: 18, ...st(i * 2, 100) }}>
        <Cover it={it} w={118} h={177} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 13, color: "rgba(241,245,249,0.65)" }}>{label}</div>
          <div style={{ fontSize: 22, fontWeight: 900, marginTop: 4, lineHeight: 1.15, letterSpacing: -0.3 }}>{it.title}</div>
          <div style={{ fontSize: 13, marginTop: 6, color: `hsl(${h},90%,78%)`, fontWeight: 700 }}>{fmtDay(it.at, en)} · {(en ? TYPE_EN : TYPE_PT)[it.type] || it.type}</div>
          {it.rating > 0 && <div aria-label={en ? "Your rating" : "A tua nota"} style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 6, fontSize: 15, fontWeight: 800, color: "rgba(241,245,249,0.7)", fontVariantNumeric: "tabular-nums" }}>{Number.isInteger(it.rating) ? it.rating : it.rating.toFixed(1)}<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.2 1.2-6.5L2.5 9.5l6.6-.9z" /></svg></div>}
        </div>
      </div>
    );
    return (<>
      <Kicker h={h}>{en ? "First and last" : "Primeiro e último do ano"}</Kicker>
      {entry(w.firstLast.first, en ? "You started with" : "Começaste com", 0)}
      <div style={{ height: 34 }} />
      {entry(w.firstLast.last, en ? "And finished with" : "E acabaste com", 1)}
    </>);
  } });
  S.push({ id: "final", render: (h) => <FinalScreen w={w} en={en} h={h} types={types} name={name} /> });
  const covers = [...w.best, ...(w.reviews || []), ...(w.repeats.list || [])].map(x => x.cover).filter(Boolean);
  const heroOf = { open: w.best[0], cats: w.best[1], months: w.best[2], top: w.best[0], genres: w.best[3], reviews: w.reviews[0], worst: w.worst, moments: w.best[4], again: w.repeats.list[0], vs: w.community?.above || w.community?.below, firstlast: w.firstLast?.first, final: w.best[0] };
  S.forEach((x, n) => { x.hero = (heroOf[x.id] && heroOf[x.id].cover) || covers[n % Math.max(1, covers.length)] || ""; });
  return S;
}

export function WrappedView({ library, lang, name = "", onClose }) {
  const en = lang === "en";
  const w = useMemo(() => computeWrapped(library), [library]);
  const screens = useMemo(() => (w.isEmpty ? [] : buildScreens(w, en, name)), [w, en, name]);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [paused, setPaused] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const held = useRef(0);
  const last = screens.length - 1;
  const go = useCallback((d) => { setDir(d); setFrozen(false); setI(x => Math.min(last, Math.max(0, x + d))); }, [last]);
  const freeze = useCallback(() => setFrozen(true), []);
  const ctl = { frozen, freeze, next: () => go(1) };

  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [go, onClose]);

  const [hueOv, setHueOv] = useState(null);
  const hCover = useCoverHue(screens[i]?.hero, HUES[i % HUES.length]);
  const onFinal = screens[i]?.id === "final";
  const h = onFinal && hueOv != null ? hueOv : hCover;
  const shuffleHue = () => setHueOv(() => { let n; do { n = Math.floor(Math.random() * 360); } while (Math.abs(((n - h + 540) % 360) - 180) < 40); return n; });
  // Telemóveis baixos: mede o conteúdo de cada ecrã e encolhe só o necessário para caber sem scroll
  const boxRef = useRef(null), bodyRef = useRef(null);
  useLayoutEffect(() => {
    const box = boxRef.current, body = bodyRef.current;
    if (!box || !body) return undefined;
    let raf = 0;
    const fit = () => {
      body.style.zoom = ""; body.style.setProperty("--z", "1");
      const cs = getComputedStyle(box);
      const avail = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 12;
      const nat = body.offsetHeight;
      if (nat > avail && avail > 0) { const z = Math.max(0.64, avail / nat); body.style.zoom = String(z); body.style.setProperty("--z", String(z)); }
    };
    const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
    fit();
    const mo = new MutationObserver(again);
    mo.observe(body, { childList: true, subtree: true });
    window.addEventListener("resize", again);
    return () => { mo.disconnect(); window.removeEventListener("resize", again); cancelAnimationFrame(raf); };
  }, [i, w.isEmpty]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Wrapped" style={{ position: "fixed", inset: 0, zIndex: 500, background: "#05070b", display: "flex", alignItems: "center", justifyContent: "center", color: "#f1f5f9" }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 440, height: "100%", maxHeight: 860, background: bg(h), overflow: "hidden", userSelect: "none" }}
        onPointerDown={() => { held.current = Date.now(); setPaused(true); }} onPointerUp={() => setPaused(false)} onPointerCancel={() => setPaused(false)} onPointerLeave={() => setPaused(false)}
        onClick={(e) => { if (Date.now() - held.current > 280) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 3) go(-1); else go(1); }}>
        <Backdrop src={screens[i]?.hero} h={h} covers={w.covers} seed={i} />
        <div style={{ position: "absolute", left: 12, right: 12, top: "calc(10px + env(safe-area-inset-top))", display: "flex", gap: 4, zIndex: 2 }}>
          {screens.map((s, n) => <div key={s.id} style={{ flex: 1, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.22)", overflow: "hidden" }}>
            {n <= i ? <div style={{ height: "100%", background: "rgba(255,255,255,0.92)" }} /> : null}
          </div>)}
        </div>
        <button type="button" aria-label={en ? "Close" : "Fechar"} onClick={(e) => { e.stopPropagation(); onClose(); }}
          style={{ position: "absolute", right: 10, top: "calc(22px + env(safe-area-inset-top))", zIndex: 3, width: 40, height: 40, borderRadius: 8, border: "none", background: "rgba(0,0,0,0.3)", color: "#fff", cursor: "pointer", fontSize: 20, lineHeight: 1 }}>×</button>
        {onFinal && <button type="button" aria-label={en ? "Change colour" : "Trocar cor"} title={en ? "Change colour" : "Trocar cor"} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); shuffleHue(); }}
          style={{ position: "absolute", right: 56, top: "calc(22px + env(safe-area-inset-top))", zIndex: 3, width: 40, height: 40, borderRadius: 8, border: "none", background: "rgba(0,0,0,0.18)", color: "rgba(255,255,255,0.7)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></svg></button>}
        <div ref={boxRef} style={{ position: "absolute", inset: 0, padding: "calc(70px + env(safe-area-inset-top)) 26px calc(40px + env(safe-area-inset-bottom))", boxSizing: "border-box", overflowY: "auto", display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {w.isEmpty
            ? <div><Kicker h={225}>TrackAll Wrapped {w.year}</Kicker><Sub>{en ? "No titles completed with a date this year yet." : "Ainda não tens títulos completados com data neste ano."}</Sub></div>
            : <div key={screens[i].id} ref={bodyRef} className="wr-screen" style={{ "--dx": `${dir * 26}px` }}>{screens[i].render(h, paused, ctl)}</div>}
        </div>
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: "calc(14px + env(safe-area-inset-bottom))", display: "flex", justifyContent: "center", alignItems: "center", gap: 8, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.8, color: "rgba(241,245,249,0.38)", pointerEvents: "none" }}>
          <span style={{ width: 16, height: 16, borderRadius: 4, background: "rgba(241,245,249,0.38)", color: "#0b0f1a", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10 }}>T</span>TRACKALL · {w.year}
        </div>
        <style>{".wr-a{animation:wrIn .55s cubic-bezier(.2,.7,.2,1) both}.wr-fade{animation:wrFade .8s ease both}.wr-bar{transform-origin:left;animation:wrBar .8s cubic-bezier(.2,.7,.2,1) both}.wr-grow{transform-origin:bottom;animation:wrGrow .7s cubic-bezier(.2,.7,.2,1) both}@keyframes wrFill{from{transform:scaleX(0)}to{transform:none}}@keyframes wrScreen{from{opacity:0;transform:translateX(var(--dx)) scale(.985)}to{opacity:1;transform:none}}.wr-screen{animation:wrScreen .45s cubic-bezier(.2,.7,.2,1) both}@keyframes wrDot{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:none}}.wr-dot{animation:wrDot .35s ease both}@keyframes wrGlow{0%,100%{filter:drop-shadow(0 0 14px color-mix(in srgb,var(--g) 35%,transparent))}50%{filter:drop-shadow(0 0 30px color-mix(in srgb,var(--g) 70%,transparent))}}.wr-glow{animation:wrIn .55s cubic-bezier(.2,.7,.2,1) both,wrGlow 3s ease-in-out .6s infinite}.wr-shine{position:absolute;top:0;bottom:0;width:60%;left:-70%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16),transparent);animation:wrShine 3.6s ease-in-out 1.2s infinite;pointer-events:none}@keyframes wrShine{0%{left:-70%}55%,100%{left:130%}}.wr-card{animation:wrCard .7s cubic-bezier(.2,.8,.2,1) both}@keyframes wrCard{from{opacity:0;transform:translateY(30px) scale(.94) rotate(-1.5deg)}to{opacity:1;transform:none}}@keyframes wrBob{from{translate:0 0}to{translate:0 -6px}}.wr-bob{animation:wrIn .55s cubic-bezier(.2,.7,.2,1) both}@keyframes wrRev{from{opacity:0;transform:translateX(var(--rx,0px)) translateY(18px) scale(.96)}to{opacity:1;transform:none}}.wr-rev{animation:wrRev .5s cubic-bezier(.2,.8,.2,1) both}@keyframes wrDrift{from{translate:0 0}to{translate:0 -22px}}.wr-drift{animation:wrDrift 12s ease-in-out infinite alternate}@keyframes wrIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}@keyframes wrFade{from{opacity:0}to{opacity:.55}}@keyframes wrBar{from{transform:scaleX(0)}to{transform:none}}@keyframes wrGrow{from{transform:scaleY(0)}to{transform:none}}@media (prefers-reduced-motion:reduce){.wr-a,.wr-bob,.wr-fade,.wr-bar,.wr-grow,.wr-drift,.wr-screen,.wr-dot,.wr-glow,.wr-shine,.wr-card,.wr-rev{animation:none!important}}"}</style>
      </div>
    </div>, document.body);
}
