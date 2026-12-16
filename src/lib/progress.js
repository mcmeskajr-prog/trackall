// ─── Progresso: capítulos, episódios e tempo jogado (lógica pura, usada pela interface) ───

// «Cap. 42», «Ch. 27», «Chapter 12.5», «Ep. 3» → 42, 27, 12.5, 3 (0 se não houver número)
export function chapterNumber(txt) {
  const t = String(txt ?? "");
  // «Vol.3 Ch. 27» → 27: prefere o número a seguir a ch/cap/ep; sem isso, o primeiro número
  const m = t.match(/(?:ch(?:apter)?|cap(?:[ií]tulo)?|ep(?:isode|is[óo]dio)?)\.?\s*(\d+(?:[.,]\d+)?)/i) || t.match(/(\d+(?:[.,]\d+)?)/);
  return m ? parseFloat(m[1].replace(",", ".")) : 0;
}

const isEpisodeType = (t) => t === "anime" || t === "series";

// «Ch. 27 / 63» (ou «Ep. 12 / 24»); sem total, só «Ch. 27». Vazio se não houver progresso.
export function progressLabel(item, { short = false, inferComplete = true } = {}) {
  if (!item) return "";
  const total = Number(item.totalChapters) || 0;
  // obra completa com total conhecido: Ch. 63 / 63, mesmo que o progresso nunca tenha sido registado
  const n = Math.max(Number(item.chaptersRead) || 0, chapterNumber(item.lastChapter), inferComplete && item.userStatus === "completo" ? total : 0);
  if (n <= 0) return "";
  const word = isEpisodeType(item.type) ? "Ep." : "Ch.";
  const shown = Number.isInteger(n) ? n : n.toFixed(1);
  return !short && total >= n ? `${word} ${shown} / ${total}` : `${word} ${shown}`;
}

// Percentagem 0–100 do progresso, ou null se não houver total.
export function progressPct(item) {
  const total = Number(item?.totalChapters) || 0;
  const n = Math.max(Number(item?.chaptersRead) || 0, chapterNumber(item?.lastChapter), item?.userStatus === "completo" ? total : 0);
  return total > 0 && n > 0 ? Math.min(100, Math.round((n / total) * 100)) : null;
}

// Tempo jogado: «45 min», «7 h 30», «12 h». Vazio abaixo de 1 minuto.
export function playTimeLabel(seconds) {
  const s = Number(seconds) || 0;
  if (s < 60) return "";
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), rest = min % 60;
  if (h >= 10) return `${Math.round(s / 3600)} h`;
  return rest ? `${h} h ${String(rest).padStart(2, "0")}` : `${h} h`;
}

// O que mostrar por baixo/ao lado de um item em curso: tempo jogado (jogos) ou «Ch. 27 / 63».
export function itemProgress(item) {
  return playTimeLabel(item?.playSeconds) || progressLabel(item);
}

// Texto curto para a faixa no pé da capa na biblioteca: «Ch. 27» ou «12 h». Vazio nos completos (já acabaram).
export function stripLabel(item) {
  if (!item || item.userStatus === "completo") return "";
  return playTimeLabel(item.playSeconds) || progressLabel(item, { short: true, inferComplete: false });
}
