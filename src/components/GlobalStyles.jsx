// CSS global da app (antes inline no App.jsx). Recebe só os valores de tema de que precisa.
export function GlobalStyles({ activeTextContrast, darkMode, activeDarkMode, accent, onAccentTxt, accentRgb, legibleActive, activeBgImage, ownDark, ownBgColor, computedPanelBgCSS, sbMode, sidebarColor, sbBackground, sbBlur, sbBorder, sbDark }) {
  return (
<style>{`
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  body { overscroll-behavior: none; font-family: 'Outfit', 'Segoe UI', sans-serif; }
  :root { --tc: ${activeTextContrast / 100}; }
  ${(() => {
    if (activeTextContrast === 100) return '';
    const base = darkMode ? [230, 237, 243] : [13, 17, 23];
    let r, g, b;
    if (activeTextContrast < 100) {
      const t = activeTextContrast / 100;
      r = Math.round(base[0] * t); g = Math.round(base[1] * t); b = Math.round(base[2] * t);
    } else {
      const t = (activeTextContrast - 100) / 100;
      r = Math.round(base[0] + (255-base[0])*t); g = Math.round(base[1] + (255-base[1])*t); b = Math.round(base[2] + (255-base[2])*t);
    }
    const col = `rgb(${r},${g},${b})`;
    return `
  .tc-zone { color: ${col} !important; }
  .tc-zone p, .tc-zone span, .tc-zone h1, .tc-zone h2, .tc-zone h3,
  .tc-zone h4, .tc-zone h5, .tc-zone li, .tc-zone a { color: ${col} !important; }
  .tc-zone .no-tc, .tc-zone .no-tc *,
  .tc-zone .rating-hover, .tc-zone .rating-hover *,
  .tc-zone .fav-overlay, .tc-zone .fav-overlay *,
  .tc-zone .recent-hover-overlay, .tc-zone .recent-hover-overlay *,
  .tc-zone .btn-accent, .tc-zone .btn-accent * { color: unset !important; }
  `;
  })()}
  ::-webkit-scrollbar { width: 5px; height: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: ${activeDarkMode ? "#30363d" : "#cbd5e1"}; border-radius: 3px; }
  .btn-accent { background: linear-gradient(135deg, ${accent}, ${accent}cc); color: ${onAccentTxt}; border: none; border-radius: 10px; cursor: pointer; font-family: 'Outfit', sans-serif; font-weight: 700; transition: all 0.2s; }
  .btn-accent:hover { filter: brightness(1.1); transform: translateY(-1px); box-shadow: 0 4px 20px rgba(${accentRgb},0.4); }
  .card { background: ${activeDarkMode ? (legibleActive ? "rgba(13,17,23,0.66)" : "rgba(22,27,34,0.4)") : "rgba(255,252,247,0.55)"}; backdrop-filter: ${activeBgImage ? "blur(10px)" : "none"}; -webkit-backdrop-filter: ${activeBgImage ? "blur(10px)" : "none"}; border: 1px solid ${activeDarkMode ? "#21262d" : "#e8e0d5"}; border-radius: 12px; overflow: hidden; transition: all 0.2s; }
  .card:hover .card-overlay { opacity: 1 !important; }
  .media-thumb { position: relative; overflow: hidden; border-radius: 10px; }
  .media-thumb .rating-hover { position: absolute; inset: 0; background: rgba(0,0,0,0.52); display: flex; align-items: center; justify-content: center; opacity: 0; transform: translateY(-4px); transition: opacity 0.18s ease, transform 0.18s ease; border-radius: 10px; }
  .media-thumb:hover .rating-hover { opacity: 1; transform: translateY(0); }
  .media-thumb:hover img { transform: scale(1.04); transition: transform 0.25s ease; }
  .media-thumb img { transition: transform 0.25s ease; width: 100%; height: 100%; object-fit: cover; display: block; }
  .tab-btn { background: transparent; border: none; color: ${activeDarkMode ? "#8b949e" : "#64748b"}; cursor: pointer; padding: 7px 14px; border-radius: 8px; font-family: 'Outfit', sans-serif; font-size: 13px; font-weight: 500; display: flex; align-items: center; gap: 6px; white-space: nowrap; transition: all 0.15s; }
  .tab-btn:hover { color: ${activeDarkMode ? "#e6edf3" : "#0d1117"}; background: ${activeDarkMode ? "#21262d" : "#e2e8f0"}; }
  .tab-btn.active { background: ${accent}; color: white; font-weight: 700; }
  .glass-ctl { background: ${activeDarkMode ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.55)"} !important; -webkit-backdrop-filter: blur(14px) saturate(1.3); backdrop-filter: blur(14px) saturate(1.3); border: 1px solid ${activeDarkMode ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.12)"}; box-shadow: inset 0 1px 0 ${activeDarkMode ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.7)"}; }
  input, select, textarea { background: ${activeDarkMode ? "#0d1117" : "#ffffff"}; color: ${activeDarkMode ? "#e6edf3" : "#0d1117"}; border: 1px solid ${activeDarkMode ? "#30363d" : "#e2e8f0"}; border-radius: 10px; font-family: 'Outfit', sans-serif; transition: border-color 0.15s; }
  input::placeholder { color: ${activeDarkMode ? "#484f58" : "#94a3b8"}; }
  input:focus, select:focus { outline: none; border-color: ${accent}; box-shadow: 0 0 0 3px rgba(${accentRgb},0.1); }
  .modal-bg { font-family: 'Outfit', 'Segoe UI', sans-serif; color: ${activeDarkMode ? "#e6edf3" : "#0d1117"}; position: fixed; inset: 0; background: rgba(0,0,0,0.75); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; z-index: 100; padding: 16px; }
  .modal { background: ${activeDarkMode ? "#161b22" : "#ffffff"}; border: 1px solid ${activeDarkMode ? "#30363d" : "#e2e8f0"}; border-radius: 16px; width: 100%; overflow: hidden; }
  .modal-glass { background: ${activeDarkMode ? (legibleActive ? "rgba(13,17,23,0.72)" : "rgba(22,27,34,0.42)") : "rgba(255,255,255,0.5)"} !important; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
  .media-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 14px; }
  @media (max-width: 480px) { .media-grid { grid-template-columns: repeat(3, 1fr); gap: 8px; } }
  .recents-row { -webkit-overflow-scrolling: touch; scroll-snap-type: none; scroll-padding-inline: 12px; overscroll-behavior-x: contain; }
  .recents-row > * { scroll-snap-align: start; }
  img { will-change: auto; }
  .card { contain: layout style; }
  @media (max-width: 768px) {
    .card { contain: layout; border: none; border-radius: 8px; transition: none !important; backdrop-filter: none; -webkit-backdrop-filter: none; }
    .fade-in { animation: none !important; }
    .view-transition { animation: none !important; }
    .media-thumb:hover img { transform: none !important; }
    .media-thumb .rating-hover { display: none; }
    .recents-row { -webkit-overflow-scrolling: touch; }
    * { -webkit-tap-highlight-color: transparent; }
    .card-info { display: none; }
    .card-info-title { display: block; font-size: 10px; font-weight: 700; padding: 5px 6px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: ${activeDarkMode ? "#e6edf3" : "#0d1117"}; }
    .card-info-meta { display: none; }
  }
  @media (max-width: 480px) {
    .modal-bg { backdrop-filter: none !important; background: rgba(0,0,0,0.88) !important; }
  }
  .bottom-nav { position: fixed; bottom: calc(10px + env(safe-area-inset-bottom)); left: 12px; right: 12px; background: ${ownDark ? `${activeBgImage ? "rgba(10,12,16,0.62)" : `color-mix(in srgb, ${ownBgColor} 62%, transparent)`}` : "rgba(255,255,255,0.72)"}; backdrop-filter: blur(18px) saturate(1.3); -webkit-backdrop-filter: blur(18px) saturate(1.3); border: 1px solid ${ownDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.1)"}; border-radius: 26px; box-shadow: 0 10px 30px rgba(0,0,0,0.35); display: flex; height: 64px; z-index: 50; }
  .nav-btn { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; background: none; border: none; cursor: pointer; font-family: 'Outfit', sans-serif; font-size: 10px; font-weight: 600; transition: color 0.15s; color: ${activeDarkMode ? "#484f58" : "#94a3b8"}; }
  .nav-btn.active { color: ${accent}; }
  .nav-btn:hover { color: ${activeDarkMode ? "#8b949e" : "#64748b"}; }
  .nav-center-btn { flex: 1; display: flex; align-items: center; justify-content: center; background: none; border: none; cursor: pointer; height: 100%; position: relative; -webkit-tap-highlight-color: transparent; }
  .tab-btn.empty { opacity: 0.5; }
  .tabs-scroll { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: none; }
  .tabs-scroll::-webkit-scrollbar { display: none; }
  .lib-layout { display: flex; gap: 20px; align-items: flex-start; }
  .lib-sidebar { display: none; }
  .lib-mobile-controls { display: block; }
  @media (min-width: 768px) {
    .lib-sidebar { display: block; width: 180px; flex-shrink: 0; background: ${computedPanelBgCSS}; border: 1px solid ${activeDarkMode ? "#21262d" : "#e2e8f0"}; border-radius: 12px; padding: 14px 10px; position: sticky; top: 70px; }
    .lib-mobile-controls { display: none; }
  }
  .lib-sidebar, .desktop-sidebar, .top-nav-bar { transition: background-color 0.35s ease, border-color 0.35s ease, color 0.3s ease; }
  @keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
  .shimmer { background: linear-gradient(90deg, ${activeDarkMode ? "#21262d" : "#e2e8f0"} 25%, ${activeDarkMode ? "#30363d" : "#f1f5f9"} 50%, ${activeDarkMode ? "#21262d" : "#e2e8f0"} 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; }
  :root {
    --border: ${activeDarkMode ? "#21262d" : "#e2e8f0"};
    --border2: ${activeDarkMode ? "#30363d" : "#d0d7de"};
    --card-bg: ${activeDarkMode ? "#161b22" : "rgba(255,252,247,0.95)"};
    --card-bg2: ${activeDarkMode ? "#0d1117" : "#f6f8fa"};
    --on-accent: ${onAccentTxt};
    --text-primary: ${activeDarkMode ? "#e6edf3" : "#1a1a2e"};
    --text-secondary: ${activeDarkMode ? "#8b949e" : "#57606a"};
    --text-muted: ${activeDarkMode ? "#484f58" : "#8c959f"};
    --input-bg: ${activeDarkMode ? "#0d1117" : "#ffffff"};
    --hover-bg: ${activeDarkMode ? "#21262d" : "#f3f4f6"};
  }
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes cardIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes ta-pop { 0%{transform:scale(1)} 35%{transform:scale(1.28)} 65%{transform:scale(0.92)} 100%{transform:scale(1)} }
  @keyframes ta-bounce { 0%{transform:scale(1) translateY(0)} 30%{transform:scale(1.12) translateY(-3px)} 60%{transform:scale(0.96) translateY(1px)} 100%{transform:scale(1) translateY(0)} }
  @keyframes ta-star { 0%{transform:scale(1) rotate(0deg)} 40%{transform:scale(1.4) rotate(-12deg)} 70%{transform:scale(0.9) rotate(6deg)} 100%{transform:scale(1) rotate(0deg)} }
  .ta-pop { animation: ta-pop 0.32s cubic-bezier(0.34,1.56,0.64,1) both; }
  .ta-bounce { animation: ta-bounce 0.28s cubic-bezier(0.34,1.56,0.64,1) both; }
  .ta-star { animation: ta-star 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }
  @keyframes slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
  @keyframes modalSlideUp { from { opacity: 0; transform: translateY(32px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
  .fade-in { animation: fadeIn 0.2s ease; }
  .view-transition { animation: viewIn 0.18s ease both; }
  @keyframes viewIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
  .qp-btn { transition: background 0.15s, border-color 0.15s, transform 0.1s; }
  .qp-btn:not(:disabled):hover { transform: translateY(-1px); }
  .qp-btn-primary:not(:disabled):hover { background: ${accent}35 !important; border-color: ${accent} !important; }
  .qp-btn-secondary:not(:disabled):hover { background: ${activeDarkMode ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.08)"} !important; border-color: ${activeDarkMode ? "#484f58" : "#94a3b8"} !important; }
  .recent-card:hover .recent-hover-overlay { opacity: 1 !important; }
  .fav-card-wrap:hover .fav-hover-overlay { opacity: 1 !important; }
  .recent-card:hover .fav-rm { opacity: 1 !important; }
  .hof-badge svg { transition: transform 0.4s ease; }
  .hof-rm { opacity: 0; transition: opacity 0.15s; }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .hof-card:hover .hof-badge { background: rgba(190,24,93,0.55) !important; }
    .hof-card:hover .hof-badge svg { transform: rotate(72deg) scale(1.2); }
    .hof-card:hover .hof-rm { opacity: 1; }
  }
  /* ── Hover unificado (capas): mesma elevação, brilho e duração em todo o lado ── */
  .card, .recent-card > div:first-child, .fav-card-wrap > div:first-child, .hof-card > div:first-child, .ec-card { transition: transform 0.18s cubic-bezier(.2,.8,.2,1), box-shadow 0.18s ease, border-color 0.18s ease; }
  /* ── Scroll lateral: suave, com encaixe e sem "arrastar" a página ── */
  .hscroll { display: flex; gap: 10px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain; }
  .hscroll::-webkit-scrollbar, .recents-row::-webkit-scrollbar { display: none; }
  .hscroll > * { flex: none; }
  .recents-row { overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; }
  @media (hover: hover) {
    /* dentro de filas com scroll o brilho é mais curto, para não ser cortado nas margens */
    .recents-row .card:hover { box-shadow: 0 0 0 1px ${accent}88, 0 12px 16px -10px ${accent}80 !important; }
  }
  @media (max-width: 767px) {
    .hscroll, .recents-row { scroll-snap-type: x proximity; }
    .hscroll { scroll-padding-inline: 16px; -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 28px), transparent 100%); mask-image: linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 28px), transparent 100%); }
    .recents-row { scroll-padding-inline: 12px; -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent 100%); mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent 100%); }
    .hscroll > *, .recents-row > * { scroll-snap-align: start; }
  }
  /* ── Esqueleto de capa (CoverImg): brilho enquanto a imagem carrega ── */
  @keyframes skCover { 0% { background-position: -300px 0; } 100% { background-position: 300px 0; } }
  .sk-cover { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(255,255,255,0.05) 25%, rgba(255,255,255,0.12) 45%, rgba(255,255,255,0.05) 65%); background-size: 600px 100%; animation: skCover 1.3s linear infinite; }
  @media (prefers-reduced-motion: reduce) { .sk-cover { animation: none; } }
  .ec-act { opacity: 0; transform: translateY(4px); transition: opacity 0.16s ease, transform 0.16s ease; }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .card:hover, .recent-card:hover > div:first-child, .fav-card-wrap:hover > div:first-child, .hof-card:hover > div:first-child, .ec-card:hover {
      transform: translateY(-4px) scale(1.03); position: relative; z-index: 2;
      box-shadow: 0 0 0 1px ${accent}88, 0 18px 30px -12px ${accent}80 !important;
      border-color: ${accent}88;
    }
    .ec-card:hover .ec-act { opacity: 1; transform: none; }
    .card.card-ty, .card.card-ty:hover { overflow: visible; }
    .card.card-ty:hover { transform: none; box-shadow: none !important; border-color: transparent; z-index: auto; }
    .card.card-ty:hover .media-thumb { transform: translateY(-4px) scale(1.03); position: relative; z-index: 2; box-shadow: 0 0 0 2px ${accent}, 0 18px 30px -12px ${accent}80; }
  }
  .media-grid .card { animation: cardIn 0.22s ease both; }
  .media-grid[data-key] .card { animation: cardIn 0.22s ease both; }
  .media-grid .card:nth-child(1)  { animation-delay: 0ms; }
  .media-grid .card:nth-child(2)  { animation-delay: 25ms; }
  .media-grid .card:nth-child(3)  { animation-delay: 50ms; }
  .media-grid .card:nth-child(4)  { animation-delay: 75ms; }
  .media-grid .card:nth-child(5)  { animation-delay: 100ms; }
  .media-grid .card:nth-child(6)  { animation-delay: 125ms; }
  .media-grid .card:nth-child(n+7) { animation-delay: 150ms; }
  @media (max-width: 768px) {
    .media-grid .card { animation: none !important; }
    .modal-bg { align-items: flex-end !important; padding: 0 !important; }
    .modal { border-radius: 24px 24px 0 0 !important; max-height: 88vh !important; max-height: 88dvh !important; width: 100% !important; max-width: 100% !important; overflow-y: auto !important; }
    .cover-modal { overflow: hidden !important; display: flex !important; flex-direction: column !important; max-height: calc(88vh - 64px) !important; margin-bottom: 64px !important; }
    .modal { position: relative; }
    .modal::before { content: ""; position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 6; width: 36px; height: 4px; background: rgba(255,255,255,0.38); border-radius: 99px; pointer-events: none; }
    .modal-bottom-pad { padding-bottom: 80px !important; }
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .spin { animation: spin 0.7s linear infinite; display: inline-block; }
  .hero-gradient { background: transparent; border-bottom: 1px solid transparent; position: relative; }
  ${!ownDark ? `
    ${sbMode === "solid" && !sidebarColor ? ".desktop-sidebar { background: rgba(255,255,255,0.95) !important; border-right: 1px solid #e2e8f0 !important; }" : ""}
    .bottom-nav { background: rgba(255,255,255,0.78) !important; }
  ` : ""}
  ${!activeDarkMode ? `
    .top-nav-bar { }
    /* Corrigir texto muted/secondary no modo claro */
    .tc-zone span[style*="color: rgb(72, 79, 88)"],
    .tc-zone p[style*="color: rgb(72, 79, 88)"],
    .tc-zone div[style*="color: rgb(72, 79, 88)"] { color: #57606a !important; }
    .tc-zone span[style*="#484f58"],
    .tc-zone p[style*="#484f58"] { color: #57606a !important; }
    .tc-zone span[style*="#8b949e"],
    .tc-zone p[style*="#8b949e"] { color: #57606a !important; }
    /* Bordas invisíveis no modo claro */
    .tc-zone [style*="border: 1px solid rgb(33, 38, 45)"] { border-color: #e2e8f0 !important; }
    .tc-zone [style*="border: 1px solid #21262d"] { border-color: #e2e8f0 !important; }
    .tc-zone [style*="border-top: 1px solid #21262d"] { border-top-color: #e2e8f0 !important; }
    .tc-zone [style*="border-bottom: 1px solid #21262d"] { border-bottom-color: #e2e8f0 !important; }
    /* Backgrounds escuros em cards/sections */
    .tc-zone [style*="background: rgb(13, 17, 23)"],
    .tc-zone [style*="background: #0d1117"] { background: #f6f8fa !important; }
    .tc-zone [style*="background: rgb(22, 27, 34)"],
    .tc-zone [style*="background: #161b22"] { background: rgba(255,255,255,0.9) !important; }
    .tc-zone [style*="background: rgb(33, 38, 45)"],
    .tc-zone [style*="background: #21262d"] { background: #e8ecf0 !important; }
  ` : ""}

  /* ── Desktop layout ── */
  @media (min-width: 900px) {
    /* Biblioteca no PC: só a aba ativa mostra o nome, as outras ficam com ícone + contagem (cabem todas sem scroll) */
    .tabs-compact .tab-btn:not(.active) .tab-label { display: none; }
    .tabs-compact .tab-btn:not(.active) { padding: 7px 11px; }
    .bottom-nav { display: none !important; }
    .top-nav-bar { display: none !important; }
    .desktop-sidebar { display: flex !important; }
    .desktop-main { margin-left: 220px !important; padding-bottom: 24px !important; }
    .media-grid { grid-template-columns: repeat(auto-fill, minmax(155px, 1fr)) !important; gap: 16px !important; }
    .lib-sidebar { display: block !important; }
    .profile-desktop { display: grid !important; grid-template-columns: 300px 1fr !important; gap: 24px !important; align-items: flex-start !important; }
    .profile-desktop-left { display: block !important; }
    .profile-desktop-right { display: block !important; }
    .card-title-text { display: none !important; }
    .card-info { padding: 5px 8px 7px !important; }
    .card-info-meta { font-size: 11px; color: #8b949e; }
  }

  /* ── Desktop sidebar ── */
  .desktop-sidebar {
    display: none;
    position: fixed; left: 0; top: 0; bottom: 0; width: 220px; z-index: 50;
    flex-direction: column;
    background: ${sbBackground};
    -webkit-backdrop-filter: ${sbBlur}; backdrop-filter: ${sbBlur};
    border-right: 1px solid ${sbBorder};
    padding: 0 0 16px 0;
    overflow-y: hidden;
  }
  ${sbMode === "clear" ? `.desktop-sidebar span, .desktop-sidebar p, .desktop-sidebar button { text-shadow: 0 1px 8px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.6); }` : ""}
  .ds-nav-btn {
    display: flex; align-items: center; gap: 12px;
    width: 100%; padding: 11px 16px; border: none; background: none;
    cursor: pointer; font-family: Outfit, sans-serif; font-size: 14px; font-weight: 600;
    color: ${sbDark ? (sbMode === "solid" ? "#8b949e" : "#c3ccd6") : "#64748b"}; border-radius: 10px; margin: 1px 8px; width: calc(100% - 16px);
    transition: all 0.15s; text-align: left;
  }
  .ds-nav-btn:hover { background: ${sbMode !== "solid" ? "rgba(255,255,255,0.1)" : (sbDark ? "#161b22" : "#f1f5f9")}; color: ${sbDark ? "#e6edf3" : "#0d1117"}; }
  .ds-nav-btn.active { background: ${accent}18; color: ${accent}; }
  .ds-nav-btn .ds-icon { font-size: 18px; width: 24px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
  .ds-section { font-size: 10px; font-weight: 800; color: ${sbMode !== "solid" ? "#b4bdc8" : (sbDark ? "#6e7681" : "#8c959f")}; letter-spacing: 0.1em; text-transform: uppercase; padding: 10px 24px 4px; }
  .ds-type-item {
    display: flex; align-items: center; gap: 8px;
    padding: 4px 16px; font-size: 12px; cursor: pointer;
    color: ${sbDark ? (sbMode === "solid" ? "#8b949e" : "#c3ccd6") : "#64748b"}; border-radius: 8px; margin: 0 8px;
    transition: all 0.12s;
  }
  .ds-type-item:hover { background: ${sbMode !== "solid" ? "rgba(255,255,255,0.1)" : (sbDark ? "#161b22" : "#f1f5f9")}; }
`}</style>
  );
}
