// ─── Wrapped: todos os números do ano, calculados a partir da biblioteca ───
// Só conta o que tem data (addedAt = dia em que completaste). Completos sem data ficam em `undated`.
// Planeados e largados não entram: a app não guarda a data em que isso aconteceu.
import { revisionsOf } from "./revisions.js";

export const WRAPPED_YEAR = 2026;
const DAY = 86400000;
const MEDIA = ["anime", "manga", "jogos", "filmes", "series", "livros", "comics"];

const dayStart = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const rating = (it) => (Number(it.userRating) > 0 ? Number(it.userRating) : 0);
const brief = (it, extra = {}) => ({ id: it.id, type: it.type, title: it.title, cover: it.customCover || it.cover || it.image || "", rating: rating(it), ...extra });
// Nota pública em escala 0–10: algumas fontes (ex.: mangas) vêm em 0–100
const pubScore = (it) => { let v = Number(it.score); if (v > 10) v /= 10; return v > 0 && v <= 10 ? v : 0; };
const coverOf = (it) => it.customCover || it.cover || it.image || "";
const coversOf = (list, n = 6) => [...new Set([...list].filter(coverOf).sort((a, b) => rating(b) - rating(a) || b.addedAt - a.addedAt).map(coverOf))].slice(0, n);
const genreNames = (it) => (Array.isArray(it.genres) ? it.genres : []).map(g => (typeof g === "string" ? g : g?.name)).filter(Boolean);

export function computeWrapped(library, { year = WRAPPED_YEAR } = {}) {
  const from = new Date(year, 0, 1).getTime();
  const to = new Date(year + 1, 0, 1).getTime();
  const inYear = (t) => Number(t) >= from && Number(t) < to;

  const all = Object.entries(library || {}).filter(([k, it]) => !k.startsWith("__") && it && it.userStatus === "completo").map(([k, it]) => ({ ...it, id: it.id ?? k }));
  const undated = all.filter(it => !(Number(it.addedAt) > 0) && !revisionsOf(it).length).length;

  // Títulos completados no ano (a primeira vez) e as repetições (revisões) no ano
  const titles = all.filter(it => inYear(it.addedAt));
  const repeatEvents = [];
  all.forEach(it => revisionsOf(it).forEach((r, i) => { if (inYear(r.at)) repeatEvents.push({ it, at: r.at, n: i + 2 }); }));

  const byType = {};
  MEDIA.forEach(t => { byType[t] = 0; });
  titles.forEach(it => { byType[it.type] = (byType[it.type] || 0) + 1; });

  const rated = titles.filter(it => rating(it) > 0);
  const byRating = (a, b) => rating(b) - rating(a) || (Number(b.score) || 0) - (Number(a.score) || 0) || b.addedAt - a.addedAt;
  const best = [...rated].sort(byRating);
  const topByType = {};
  Object.keys(byType).forEach(t => { if (byType[t]) topByType[t] = best.filter(it => it.type === t).slice(0, 5).map(it => brief(it)); });

  const months = Array(12).fill(0);
  titles.forEach(it => { months[new Date(it.addedAt).getMonth()]++; });
  const maxMonth = Math.max(...months);
  const busiestMonth = maxMonth > 0 ? { month: months.indexOf(maxMonth), count: maxMonth, covers: coversOf(titles.filter(it => new Date(it.addedAt).getMonth() === months.indexOf(maxMonth))) } : null;

  // Sequência: dias seguidos com pelo menos um completado (repetições contam, como no Diário)
  const eventTimes = [...titles.map(it => it.addedAt), ...repeatEvents.map(e => e.at)];
  const days = [...new Set(eventTimes.map(dayStart))].sort((a, b) => a - b);
  let streak = null, runStart = 0;
  days.forEach((d, i) => {
    if (i > 0 && Math.round((d - days[i - 1]) / DAY) !== 1) runStart = i;
    const len = i - runStart + 1;
    if (!streak || len > streak.days) streak = { days: len, from: days[runStart], to: d };
  });

  // Maratona: mais títulos numa janela de 7 dias
  const times = titles.map(it => it.addedAt).sort((a, b) => a - b);
  let marathon = null, j = 0;
  times.forEach((t, i) => {
    while (dayStart(t) - dayStart(times[j]) > 6 * DAY) j++;
    const n = i - j + 1;
    if (n > 1 && (!marathon || n > marathon.count)) marathon = { count: n, from: dayStart(times[j]), to: dayStart(t) };
  });

  if (marathon) marathon.covers = coversOf(titles.filter(it => dayStart(it.addedAt) >= marathon.from && dayStart(it.addedAt) <= marathon.to), 8);
  const gc = {};
  titles.forEach(it => genreNames(it).forEach(g => { gc[g] = (gc[g] || 0) + 1; }));
  const genres = Object.entries(gc).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([name, count]) => ({ name, count, covers: coversOf(titles.filter(it => genreNames(it).includes(name))) }));

  const reviewOf = (it) => (typeof it.review === "string" ? it.review.trim() : "");
  const reviews = rated.concat(titles.filter(it => !rating(it))).filter(it => reviewOf(it) && (inYear(it.reviewAt) || (!(Number(it.reviewAt) > 0) && inYear(it.addedAt))))
    .sort(byRating).map(it => brief(it, { review: reviewOf(it), reviewAt: it.reviewAt || it.addedAt }));

  const worst = rated.length ? brief([...rated].sort((a, b) => rating(a) - rating(b) || b.addedAt - a.addedAt)[0]) : null;

  const rp = {};
  repeatEvents.forEach(e => { (rp[e.it.id] ||= { it: e.it, extra: 0 }).extra++; });
  const repeatList = Object.values(rp).sort((a, b) => b.extra - a.extra).map(r => brief(r.it, { times: r.extra + 1 }));

  // Tu vs comunidade: nota tua contra `score` público (0–10)
  const vs = rated.filter(it => pubScore(it) > 0).map(it => brief(it, { score: pubScore(it), diff: rating(it) - pubScore(it) }));
  const above = [...vs].sort((a, b) => b.diff - a.diff)[0];
  const below = [...vs].sort((a, b) => a.diff - b.diff)[0];
  const community = vs.length ? {
    above: above && above.diff > 0 ? above : null,
    below: below && below.diff < 0 ? below : null,
    avgMine: vs.reduce((s, v) => s + v.rating, 0) / vs.length,
    avgPublic: vs.reduce((s, v) => s + v.score, 0) / vs.length,
  } : null;

  const sorted = [...titles].sort((a, b) => a.addedAt - b.addedAt);
  const firstLast = sorted.length ? { first: brief(sorted[0], { at: sorted[0].addedAt }), last: brief(sorted[sorted.length - 1], { at: sorted[sorted.length - 1].addedAt }) } : null;

  const withCover = [...titles].filter(coverOf).sort((a, b) => rating(b) - rating(a) || b.addedAt - a.addedAt);
  const covers = [...new Set(withCover.map(coverOf))].slice(0, 30);
  const coverByType = {};
  withCover.forEach(it => { if (!coverByType[it.type]) coverByType[it.type] = coverOf(it); });

  return {
    avgRating: rated.length ? rated.reduce((a, it) => a + rating(it), 0) / rated.length : 0,
    covers, coverByType, year, total: titles.length, undated, byType, best: best.slice(0, 10).map(it => brief(it)), topByType, months, busiestMonth,
    streak, marathon, genres, reviews, worst, repeats: { events: repeatEvents.length, list: repeatList }, community, firstLast,
    isEmpty: titles.length === 0,
  };
}
