import { useState, useRef, useMemo, useEffect, Suspense } from "react";
import { pickImage } from "../lib/imageCheck";
import { createPortal } from "react-dom";
import { ThemeContext, useTheme } from "../contexts/ThemeContext";
import { supa } from "../config/supabase";
import { compressImage } from "../lib/utils";
import { persistImage } from "../lib/imageStore";
import { STYLE_PRESETS } from "./AppearanceSettings";
import { BG_PRESETS, colorName } from "../config/theme";
import { lazyNamed } from "../lib/lazyNamed";
const CropModal = lazyNamed(() => import("./CropModal"), "CropModal");
import { ColorPicker, PICKER_SUGGESTIONS } from "./ColorPicker";
import { BannerHero } from "./BannerHero";
import { BannerFraming } from "./BannerFraming";
import { BannerImagePicker } from "./BannerImagePicker";
import { splitBanner, joinBanner, useBannerPalette, bannerAccentHex, rgbToHsl, hslToHex, tintFromAccent, panelFromBg } from "../lib/bannerColors";
import { useUiPref } from "../lib/uiPrefs";
import { hexRgb, hexLum, overlayAlpha, onAccent as onAccentColor } from "../lib/contrast";
import { WallpaperFramer } from "./WallpaperFramer";
import { parseFrame } from "../lib/wallpaperFrame";
import { RATING_STYLE_KEY } from "./AppearanceSettings";

// ─── Personalizar: três linhas (Banner, Foto, Cor) e "Mais opções" fechado ───
// O fundo acompanha sempre a cor escolhida (ou o banner). Wallpaper, transparência e sincronização ficam em Mais opções. Tudo é rascunho (vês ao vivo em cima) até carregares em Guardar.
// Fundo e painel com o tom da cor de destaque (é isto que faz o fundo acompanhar o tema)
const tintFrom = tintFromAccent;
export function PersonalizeMobile({
  profile, currentUserId, onUpdateProfile, lang, savedThemes,
  accent, bgColor, bgColorMobile, bgSeparateDevices, bgImage, bgImageMobile, panelBg, panelOpacity, bgOverlay, bgBlur,
  onAccentChange, onBgChange, onBgColorMobile, onBgImage, onBgImageMobile, onPanelBg, onPanelOpacity, onBgSeparateDevices, onBgOverlay, onBgBlur, legiblePanels = false, onLegiblePanels,
  textContrast = 100, textContrastMobile = 100, onTextContrast, onTextContrastMobile, onDirty, pickerData,
}) {
  const { darkMode } = useTheme();
  const theme = useTheme();
  const en = lang === "en";
  const line = darkMode ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.12)";
  const muted = darkMode ? "#9aa6b2" : "#64748b";
  const text = darkMode ? "#e6edf3" : "#0f172a";
  const sheetBg = darkMode ? "#14101a" : "#ffffff";

  const saved = splitBanner(profile.banner);
  const curBg = (bgSeparateDevices ? bgColorMobile : bgColor) || bgColor;
  const curImg = bgSeparateDevices ? bgImageMobile : bgImage;
  const initial = useMemo(() => ({
    url: saved.url, style: saved.style, hide: !!profile.hideBannerMobile, accent, bgMode: saved.url && saved.style.g !== 0 ? "auto" : (curImg ? "image" : ((curBg || "").toLowerCase() === tintFrom(accent).bg ? "accent" : "color")),
    bgColor: curBg, bgImage: curImg || "", panel: panelBg, opacity: panelOpacity,
    ov: Math.round(overlayAlpha(bgOverlay) * 100), blur: bgBlur || 0, legible: !!legiblePanels,
    name: profile.name || "", bio: profile.bio || "",
  }), [profile.banner, profile.name, profile.bio, accent, curBg, curImg, panelBg, panelOpacity, bgOverlay, bgBlur, legiblePanels]); // eslint-disable-line
  const [d, setD] = useState(initial);
  const [pickItems, setPickItems] = useState(false); // seletor de imagem «Dos meus itens»
  const [sheet, setSheet] = useState(null); // "banner" | "color" | "bg" | "picker"
  const [crop, setCrop] = useState(null);   // { src, type }
  const [busy, setBusy] = useState(null);   // "banner" | "avatar"
  const [topAcc, setTopAcc] = useUiPref("trackall_top_accent"); // brilho da cor de destaque no topo das páginas
  const [ratingStyle, setRatingStyleState] = useState(() => { try { return localStorage.getItem(RATING_STYLE_KEY) || "stars"; } catch { return "stars"; } });
  const setRatingStyle = (v) => { setRatingStyleState(v); try { localStorage.setItem(RATING_STYLE_KEY, v); window.dispatchEvent(new Event("trackall-rating-style")); } catch {} };
  const tcVal = (bgSeparateDevices ? textContrastMobile : textContrast) || 100;
  const setTc = (v) => { if (bgSeparateDevices ? onTextContrastMobile : onTextContrast) (bgSeparateDevices ? onTextContrastMobile : onTextContrast)(v); };
  const [err, setErr] = useState("");
  const [undo, setUndo] = useState(null);
  const fileRef = useRef(), avatarRef = useRef(), bgFileRef = useRef();

  // se o perfil mudar por fora (ex.: depois de guardar), volta a alinhar o rascunho
  useEffect(() => { setD(initial); }, [initial]);

  const palette = useBannerPalette(d.url);
  const follow = d.style.a !== 0;
  const bannerAcc = bannerAccentHex(d.style, palette);
  const bannerSwatch = d.url ? bannerAccentHex({ ...d.style, a: 1 }, palette) : null; // continua visível mesmo depois de escolheres outra cor
  const followChanged = d.style.a !== initial.style.a, urlChanged = d.url !== initial.url;
  // a cor do banner só entra quando o banner (ou a opção "acompanha") muda; senão mantém-se a cor da app
  const effAccent = follow && d.url && bannerAcc && (urlChanged || followChanged) ? bannerAcc : d.accent;
  const pick4 = (x) => JSON.stringify({ u: x.url, h: x.hide, s: x.style, m: x.bgMode, c: x.bgColor, i: x.bgImage, p: x.panel, o: x.opacity, v: x.ov, l: x.blur, g: x.legible, n: x.name, b: x.bio });
  const dirty = pick4(d) !== pick4(initial) || effAccent !== accent;
  useEffect(() => { onDirty && onDirty(dirty); return () => { onDirty && onDirty(false); }; }, [dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  const tint = tintFrom(effAccent);
  const bgEff = d.bgMode === "accent" ? tint.bg : d.bgColor;
  const panelEff = d.bgMode === "accent" ? tint.panel : d.panel;
  const [more, setMore] = useState(false);
  const pickAccent = (hex) => setD((x) => ({ ...x, accent: `#${hex}`, ...(x.bgMode === "image" ? { bgColor: tintFrom(`#${hex}`).bg, panel: tintFrom(`#${hex}`).panel } : {}), bgMode: x.bgMode === "image" || x.bgMode === "color" ? x.bgMode : "accent", style: { ...x.style, a: 0, g: 0 } }));
  const pickBanner = () => setD((x) => ({ ...x, accent: bannerSwatch || x.accent, bgMode: (x.bgImage && x.bgMode === "image") || x.bgMode === "color" ? x.bgMode : "auto", style: { ...x.style, a: 1, g: 1 } }));
  const set = (patch) => setD((p) => ({ ...p, ...patch }));
  const setStyle = (patch) => setD((p) => ({ ...p, style: { ...p.style, ...patch } }));

  const flash = (label, restore) => { setUndo({ label, restore }); setTimeout(() => setUndo((u) => (u && u.label === label ? null : u)), 7000); };

  // ── enviar imagens (banner / foto) ──
  const pick = (type) => (e) => { const f = pickImage(e); e.target.value = ""; if (f) setSheet(null); if (f) setCrop({ src: URL.createObjectURL(f), type }); };
  const onCrop = async (dataUrl) => {
    const type = crop.type; setCrop(null); setErr("");
    const prevUrl = d.url, prevAvatar = profile.avatar;
    if (type === "banner") set({ url: dataUrl, hide: false });          // aparece logo, desfocado até chegar
    setBusy(type);
    try {
      const url = currentUserId ? await supa.uploadImage(currentUserId, await (await fetch(dataUrl)).blob(), `${type}-${Date.now()}.jpg`) : dataUrl;
      if (type === "banner") set({ url, style: { ...d.style, a: 1 } });
      else { await onUpdateProfile({ ...profile, avatar: url }); flash(en ? "Photo changed" : "Foto alterada", () => onUpdateProfile({ ...profile, avatar: prevAvatar || "" })); }
    } catch (e2) {
      console.error(e2);
      if (type === "banner") set({ url: prevUrl });
      setErr(type === "banner" ? (en ? "Couldn't upload the banner. The previous one is still active." : "Não foi possível enviar o banner. O anterior continua ativo.") : (en ? "Couldn't upload the photo." : "Não foi possível enviar a foto."));
    } finally { setBusy(null); }
  };
  const onBgFile = async (e) => {
    const f = pickImage(e); e.target.value = ""; if (!f) return;
    const c = await compressImage(f, 1080, 1920, 0.85); if (!c) return;
    set({ bgImage: await persistImage(c), bgMode: "image", bgColor: tintFrom(effAccent).bg, panel: tintFrom(effAccent).panel });
  };

  // ── temas prontos (rascunho) ──
  const isLight = (hex) => hexLum(hex) > 0.5;
  const applyPreset = (p) => setD((x) => ({ ...x, accent: p.accent, bgColor: p.bg, panel: p.panel, opacity: p.opacity, bgMode: isLight(p.bg) ? "color" : "accent", bgImage: "", style: { ...x.style, a: 0, g: 0 } }));
  const themeOn = (p) => effAccent.toLowerCase() === p.accent && (d.bgMode === "color" || d.bgMode === "image" ? true : d.bgMode === "accent" ? !isLight(p.bg) : d.bgColor === p.bg);

  // ── temas guardados (nome + definições atuais) ──
  const [themeName, setThemeName] = useState("");
  const [withProfile, setWithProfile] = useState(true);
  const themes = savedThemes?.themes || [];
  const imgKey = (n) => `trackall_theme_${bgSeparateDevices ? "imgm" : "img"}_${n}`;
  const saveCurrentTheme = () => {
    const name = themeName.trim(); if (!name || !savedThemes?.save) return;
    const hasImg = d.bgMode === "image" && !!d.bgImage;
    try { if (hasImg) localStorage.setItem(imgKey(name), d.bgImage); } catch {}
    const t = { name, accent: effAccent, bgColor: bgEff, panelBg: panelEff, panelOpacity: d.opacity, bgMode: d.bgMode, bgOverlay: `rgba(0,0,0,${d.ov / 100})`, bgBlur: d.blur, hasBgImage: hasImg && !bgSeparateDevices, hasBgImageMobile: hasImg && !!bgSeparateDevices, ...(withProfile && profile ? { banner: profile.banner || "", avatar: profile.avatar || "" } : {}) };
    savedThemes.save([...themes.filter((x) => x.name !== name), t]);
    setThemeName(""); flash(en ? "Theme saved" : "Tema guardado", () => savedThemes.save(themes));
  };
  const applySaved = (t) => {
    if (onUpdateProfile && profile && (t.banner !== undefined || t.avatar !== undefined)) onUpdateProfile({ ...profile, ...(t.banner !== undefined ? { banner: t.banner } : {}), ...(t.avatar !== undefined ? { avatar: t.avatar } : {}) });
    let img = ""; try { img = (t.hasBgImage || t.hasBgImageMobile) ? (localStorage.getItem(`trackall_theme_${t.hasBgImageMobile ? "imgm" : "img"}_${t.name}`) || "") : ""; } catch {}
    setD((x) => ({ ...x, accent: t.accent || x.accent, bgColor: t.bgColor || x.bgColor, panel: t.panelBg ?? x.panel, opacity: t.panelOpacity ?? x.opacity,
      bgMode: img ? "image" : (t.bgMode === "accent" || t.bgMode === "color" ? t.bgMode : "color"), bgImage: img || "", ov: t.bgOverlay ? Math.round(overlayAlpha(t.bgOverlay) * 100) : x.ov, blur: t.bgBlur ?? x.blur,
      style: { ...x.style, a: 0, g: 0 } }));
  };
  const delTheme = (t) => { try { localStorage.removeItem(`trackall_theme_img_${t.name}`); localStorage.removeItem(`trackall_theme_imgm_${t.name}`); } catch {} savedThemes?.save(themes.filter((x) => x.name !== t.name)); };

  // ── guardar / cancelar ──
  const commit = async () => {
    const before = { ...initial, accent };
    const bannerStr = joinBanner(d.url, { ...d.style, g: d.bgMode === "auto" ? 1 : 0 });
    const toColor = d.bgMode === "color" || d.bgMode === "accent";
    const profChanged = d.name !== initial.name || d.bio !== initial.bio;
    if (bannerStr !== (profile.banner || "") || !!d.hide !== !!profile.hideBannerMobile || profChanged) await onUpdateProfile({ ...profile, banner: bannerStr, hideBannerMobile: !!d.hide, name: d.name.trim() || profile.name, bio: d.bio });
    if (effAccent !== accent) onAccentChange(effAccent);
    if (toColor) { bgSeparateDevices ? onBgColorMobile(bgEff) : onBgChange(bgEff); }
    if (toColor || d.bgMode === "auto") { bgSeparateDevices ? onBgImageMobile("") : onBgImage(""); }
    if (d.bgMode === "image") { bgSeparateDevices ? onBgImageMobile(d.bgImage) : onBgImage(d.bgImage); }
    if (panelEff !== panelBg) onPanelBg(panelEff);
    if (d.opacity !== panelOpacity) onPanelOpacity(d.opacity);
    if (d.ov !== initial.ov && onBgOverlay) onBgOverlay(`rgba(0,0,0,${d.ov / 100})`);
    if (d.blur !== initial.blur && onBgBlur) onBgBlur(d.blur);
    if (d.legible !== initial.legible && onLegiblePanels) onLegiblePanels(d.legible, { raiseOverlay: false });
    flash(en ? "Changes saved" : "Alterações guardadas", async () => {
      await onUpdateProfile({ ...profile, banner: profile.banner || "" });
      onAccentChange(before.accent);
      bgSeparateDevices ? onBgColorMobile(before.bgColor) : onBgChange(before.bgColor);
      bgSeparateDevices ? onBgImageMobile(before.bgImage) : onBgImage(before.bgImage);
      onPanelBg(before.panel); onPanelOpacity(before.opacity);
      if (onBgOverlay) onBgOverlay(`rgba(0,0,0,${before.ov / 100})`); if (onBgBlur) onBgBlur(before.blur);
      if (onLegiblePanels) onLegiblePanels(before.legible, { raiseOverlay: false });
    });
  };

  const prevTheme = { ...theme, accent: effAccent };
  const A = effAccent;
  const Row = ({ title, sub, onClick, children }) => (
    <button type="button" onClick={onClick} style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "14px 0", background: "none", border: "none", borderBottom: `1px solid ${line}`, textAlign: "left", fontFamily: "inherit", color: text, cursor: "pointer" }}>
      <div style={{ flex: 1 }}><div style={{ fontSize: 15, fontWeight: 800 }}>{title}</div><div style={{ fontSize: 11.5, color: muted, marginTop: 1 }}>{sub}</div></div>
      {children}<span style={{ color: muted, fontSize: 16 }}>›</span>
    </button>
  );
  const swBtn = { flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit" };
  const swLbl = (on) => ({ fontSize: 11, fontWeight: on ? 800 : 600, color: on ? text : muted, whiteSpace: "nowrap" });
  const linkBtn = { background: "none", border: "none", color: A, fontFamily: "inherit", fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 6 };
  const renderSheet = (title, children, footer) => createPortal(
    <div onClick={() => setSheet(null)} style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "flex-end" }}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "86vh", overflowY: "auto", boxSizing: "border-box", borderRadius: "28px 28px 0 0", background: sheetBg, borderTop: `1px solid ${line}`, padding: "12px 18px calc(22px + env(safe-area-inset-bottom))", color: text }}>
        <div style={{ width: 40, height: 4, borderRadius: 3, background: darkMode ? "rgba(255,255,255,0.25)" : "rgba(15,23,42,0.2)", margin: "0 auto 14px" }} />
        <div style={{ fontSize: 19, fontWeight: 800, marginBottom: 12 }}>{title}</div>
        {children}
        {footer || <button type="button" onClick={() => setSheet(null)} style={{ width: "100%", height: 46, marginTop: 16, borderRadius: 14, border: "none", background: A, color: onAccentColor(A), fontFamily: "inherit", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>{en ? "Done" : "Concluído"}</button>}
      </div>
    </div>, document.body);
  const lbl = { fontSize: 12, fontWeight: 700, letterSpacing: "0.12em", color: muted, margin: "16px 0 8px", textTransform: "uppercase" };
  const circle = (c, on, onClick, key) => (
    <button key={key || c} type="button" aria-label={c} onClick={onClick} style={{ width: 44, height: 44, borderRadius: "50%", flexShrink: 0, cursor: "pointer", padding: 0, background: c, border: `3px solid ${on ? "#fff" : (darkMode ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.12)")}`, boxShadow: on ? `0 0 0 3px ${c}55` : "none" }} />
  );

  const bgKind = d.bgMode === "image" ? "image" : (d.bgMode === "color" ? "color" : "auto");
  const setBgKind = (k) => {
    if (k === "auto") set({ bgMode: d.url && follow ? "auto" : "accent", bgImage: "" });
    else if (k === "color") { const c = d.bgColor || bgEff; set({ bgMode: "color", bgColor: c, panel: panelFromBg(c), bgImage: "" }); }
    else if (d.bgImage) set({ bgMode: "image", bgColor: tintFrom(effAccent).bg, panel: tintFrom(effAccent).panel });
    else bgFileRef.current?.click();
  };
  const [saveOpen, setSaveOpen] = useState(false);
  const [framing, setFraming] = useState(false);
  const pageBgNow = curImg ? tintFrom(accent).bg : ((bgSeparateDevices ? bgColorMobile : bgColor) || bgColor || "#0d1117");
  const miniBtn = { padding: "7px 11px", borderRadius: 7, border: "none", background: "rgba(8,10,14,0.78)", color: "#fff", fontFamily: "inherit", fontSize: 12, fontWeight: 800, cursor: "pointer" };
  const fieldLbl = { fontSize: 12, fontWeight: 700, color: muted, marginBottom: 6 };
  const inputSt = { width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 9, border: `1px solid ${line}`, background: darkMode ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)", color: text, fontFamily: "inherit", fontSize: 15, outline: "none" };
  const secH = (t) => <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: muted, margin: "28px 0 12px" }}>{t}</div>;
  const dot = (c, on, onClick, key, label) => (
    <button key={key} type="button" aria-label={label || String(key)} title={label} onClick={onClick} style={{ width: 36, height: 36, borderRadius: 9, flexShrink: 0, cursor: "pointer", padding: 0, background: c, border: "none", outline: on ? `2px solid ${darkMode ? "#fff" : "#0f172a"}` : `1px solid ${line}`, outlineOffset: on ? 2 : 0 }} />
  );

  return (
    <ThemeContext.Provider value={prevTheme}>
      <div style={{ paddingBottom: 96 }}>
        <style>{`@keyframes tbar{from{margin-left:0}to{margin-left:60%}}`}</style>
        {err && <div role="alert" style={{ margin: "0 0 10px", padding: "10px 12px", borderRadius: 9, background: "#ef444418", border: "1px solid #ef444455", fontSize: 13, color: "#f87171" }}>{err}</div>}
        <input type="file" accept="image/*" ref={fileRef} onChange={pick("banner")} style={{ display: "none" }} />
        <input type="file" accept="image/*" ref={avatarRef} onChange={pick("avatar")} style={{ display: "none" }} />
        <input type="file" accept="image/*" ref={bgFileRef} onChange={onBgFile} style={{ display: "none" }} />

        {/* Pré-visualização fixa: o ecrã de verdade (reduzido), com o fundo, o escurecer, o desfoque e os painéis */}
        {(() => {
          const vw = typeof window !== "undefined" ? window.innerWidth : 390, vh = typeof window !== "undefined" ? window.innerHeight : 800;
          const cw = Math.min(vw, 600) - 32, sc = cw / vw, pv = parseFrame(d.bgImage), useImg = d.bgMode === "image" && !!pv.url;
          const panelCss = { position: "absolute", left: 14, right: 14, borderRadius: 16, background: panelEff, opacity: Math.min(1, d.opacity / 100), border: "1px solid rgba(255,255,255,0.1)" };
          return (
            <div style={{ position: "sticky", top: "calc(60px + env(safe-area-inset-top, 0px))", zIndex: 3, background: pageBgNow, padding: "4px 0 12px", marginBottom: 6 }}>
              <div role="img" aria-label={en ? "Live preview" : "Pré-visualização ao vivo"} style={{ position: "relative", height: 112, borderRadius: 12, overflow: "hidden", border: `1px solid ${line}`, background: bgEff }}>
                <div style={{ position: "absolute", left: 0, top: 0, width: vw, height: vh, transform: `scale(${sc})`, transformOrigin: "top left", overflow: "hidden", background: bgEff }}>
                  {useImg
                    ? <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${pv.url})`, backgroundSize: "cover", backgroundPosition: `${pv.fx}% ${pv.fy}%`, transform: `scale(${(pv.z / 100) * (d.blur > 0 ? 1.05 : 1)})`, transformOrigin: `${pv.fx}% ${pv.fy}%`, filter: d.blur > 0 ? `blur(${d.blur}px)` : "none" }} />
                    : <div style={{ position: "absolute", inset: 0, background: `radial-gradient(120% 60% at 50% 0%, ${effAccent}33, transparent 70%)` }} />}
                  {useImg && <div style={{ position: "absolute", inset: 0, background: `rgba(0,0,0,${d.ov / 100})` }} />}
                  <div style={{ ...panelCss, top: 16, height: 44 }} />
                  <div style={{ ...panelCss, top: 74, height: 90 }} />
                  <div style={{ position: "absolute", left: 30, top: 28, width: 36, height: 8, borderRadius: 4, background: effAccent }} />
                  <div style={{ position: "absolute", left: 30, top: 94, width: 120, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.7)" }} />
                  <div style={{ position: "absolute", left: 30, top: 112, width: 80, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.35)" }} />
                </div>
                <span style={{ position: "absolute", right: 8, top: 8, fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", color: "#fff", background: "rgba(0,0,0,0.55)", padding: "3px 6px", borderRadius: 4 }}>{en ? "LIVE" : "AO VIVO"}</span>
              </div>
            </div>
          );
        })()}

        {/* Perfil: banner, foto, nome, bio */}
        <div style={{ position: "relative", filter: busy === "banner" ? "blur(2px)" : "none", transition: "filter .3s" }}>
          <BannerHero urlOverride={d.url} styleOverride={{ ...d.style, g: 1 }} height={150} style={{ borderRadius: 12, overflow: "hidden" }}>
            <div style={{ position: "absolute", right: 10, bottom: 10, display: "flex", gap: 8 }}>
              <button type="button" onClick={() => fileRef.current?.click()} style={miniBtn}>{d.url ? (en ? "Change banner" : "Trocar banner") : (en ? "Add banner" : "Adicionar banner")}</button>
              {d.url && <button type="button" onClick={() => setSheet("banner")} style={miniBtn}>{en ? "Frame" : "Enquadrar"}</button>}
            </div>
          </BannerHero>
          {busy === "banner" && <div style={{ position: "absolute", left: 14, right: 14, top: 12 }}><div style={{ height: 4, borderRadius: 3, background: "rgba(255,255,255,0.25)", overflow: "hidden" }}><div style={{ width: "40%", height: "100%", background: "#fff", animation: "tbar 1s ease-in-out infinite alternate" }} /></div></div>}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14, margin: "-34px 0 18px 14px", position: "relative" }}>
          <button type="button" onClick={() => avatarRef.current?.click()} aria-label={en ? "Change photo" : "Trocar foto"} style={{ position: "relative", width: 76, height: 76, borderRadius: "50%", padding: 0, border: `3px solid ${darkMode ? "#0b0d12" : "#fff"}`, background: `linear-gradient(135deg, ${A}, ${A}88)`, cursor: "pointer", flex: "none", color: "#fff", fontWeight: 800, fontSize: 28 }}>
            <span style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {profile.avatar ? <img src={profile.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (d.name || "?").charAt(0).toUpperCase()}
            </span>
            <span style={{ position: "absolute", right: -4, bottom: -2, width: 26, height: 26, borderRadius: 8, background: darkMode ? "#262e3a" : "#e2e8f0", color: darkMode ? "#fff" : "#0f172a", display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${darkMode ? "#0b0d12" : "#fff"}` }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            </span>
          </button>
          <span style={{ fontSize: 12, color: muted, paddingBottom: 6 }}>{en ? "Tap to change your photo" : "Toca para trocar a foto"}</span>
        </div>
        <label style={{ display: "block", marginBottom: 12 }}>
          <div style={fieldLbl}>{en ? "Name" : "Nome"}</div>
          <input value={d.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} style={inputSt} />
        </label>
        <label style={{ display: "block", marginBottom: 12 }}>
          <div style={fieldLbl}>Bio</div>
          <textarea value={d.bio} maxLength={200} rows={3} onChange={(e) => set({ bio: e.target.value })} style={{ ...inputSt, resize: "none", lineHeight: 1.45 }} />
        </label>

        {/* Aparência */}
        {secH(en ? "Appearance" : "Aparência")}
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{en ? "Accent colour" : "Cor de destaque"}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {d.url && bannerSwatch && dot(bannerSwatch, d.bgMode === "auto" && follow, pickBanner, "ban", en ? "From the banner" : "Do banner")}
          {STYLE_PRESETS.map((pr) => dot(isLight(pr.bg) ? `linear-gradient(135deg, ${pr.bg} 50%, ${pr.accent} 50%)` : pr.accent, themeOn(pr), () => (d.bgMode === "color" || d.bgMode === "image" ? pickAccent(pr.accent.replace("#", "")) : applyPreset(pr)), pr.id, colorName(pr.name, lang)))}
          <button type="button" onClick={() => setSheet("picker")} aria-label={en ? "Another colour" : "Outra cor"} style={{ width: 36, height: 36, borderRadius: 9, border: `1.5px dashed ${muted}`, background: "transparent", color: muted, fontSize: 18, cursor: "pointer", fontFamily: "inherit" }}>+</button>
        </div>

        <div style={{ fontSize: 13, fontWeight: 700, margin: "20px 0 8px" }}>{en ? "Background" : "Fundo"}</div>
        <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 10, background: darkMode ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)", border: `1px solid ${line}` }}>
          {[["auto", en ? "Automatic" : "Automático"], ["color", en ? "Colour" : "Cor"], ["image", "Wallpaper"]].map(([k, l]) => {
            const on = bgKind === k;
            return <button key={k} type="button" onClick={() => setBgKind(k)} style={{ flex: 1, height: 36, borderRadius: 7, border: "none", fontFamily: "inherit", fontSize: 13, fontWeight: 800, cursor: "pointer", background: on ? (darkMode ? "rgba(255,255,255,0.14)" : "#fff") : "transparent", color: on ? text : muted }}>{l}</button>;
          })}
        </div>
        {bgKind === "auto" && <div style={{ fontSize: 11.5, color: muted, margin: "6px 0 0" }}>{d.url && follow ? (en ? "Follows the banner colour." : "Segue a cor do banner.") : (en ? "Follows the accent colour." : "Segue a cor de destaque.")}</div>}
        {bgKind === "color" && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
            {BG_PRESETS.map((pr) => dot(pr.value, d.bgMode === "color" && (d.bgColor || "").toLowerCase() === pr.value.toLowerCase(), () => set({ bgMode: "color", bgColor: pr.value, panel: panelFromBg(pr.value), bgImage: "" }), `bg-${pr.name}`, colorName(pr.name, lang)))}
            <button type="button" onClick={() => setSheet("bgpicker")} aria-label={en ? "Another colour" : "Outra cor"} style={{ width: 36, height: 36, borderRadius: 9, border: `1.5px dashed ${muted}`, background: "transparent", color: muted, fontSize: 18, cursor: "pointer", fontFamily: "inherit" }}>+</button>
          </div>
        )}
        {bgKind === "image" && (
          <div style={{ marginTop: 12 }}>
            {d.bgImage ? (<>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 56, height: 56, borderRadius: 9, background: `center/cover url(${parseFrame(d.bgImage).url})`, border: `1px solid ${line}`, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>Wallpaper</div>
                  <div style={{ display: "flex", gap: 4, marginTop: 2 }}>
                    <button type="button" onClick={() => bgFileRef.current?.click()} style={{ ...linkBtn, padding: "4px 8px 4px 0" }}>{en ? "Change" : "Trocar"}</button>
                    <button type="button" onClick={() => set({ bgImage: "", bgMode: d.url && follow ? "auto" : "accent" })} style={{ ...linkBtn, padding: "4px 8px", color: "#f87171" }}>{en ? "Remove" : "Remover"}</button>
                  </div>
                </div>
                <button type="button" onClick={() => setFraming(true)} style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${A}`, background: "transparent", color: A, fontFamily: "inherit", fontSize: 13, fontWeight: 800, cursor: "pointer", flexShrink: 0 }}>{en ? "Frame" : "Enquadrar"}</button>
              </div>
              {[[en ? "Darken" : "Escurecer", "ov", 0, 90], [en ? "Blur" : "Desfoque", "blur", 0, 20]].map(([l, k, mn, mx]) => (
                <div key={k} style={{ marginTop: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700 }}><span>{l}</span><span style={{ color: muted }}>{d[k]}{k === "ov" ? "%" : "px"}</span></div>
                  <input type="range" min={mn} max={mx} step={1} value={d[k]} onChange={(e) => set({ [k]: parseInt(e.target.value, 10) })} style={{ width: "100%", accentColor: A }} />
                </div>))}
            </>) : (
              <button type="button" onClick={() => bgFileRef.current?.click()} style={{ width: "100%", height: 46, borderRadius: 9, border: `1.5px dashed ${muted}`, background: "transparent", color: text, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{en ? "+ Choose a wallpaper" : "+ Escolher wallpaper"}</button>
            )}
          </div>
        )}
        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
            <span>{en ? "Panel transparency" : "Transparência dos painéis"}</span><span style={{ color: muted }}>{Math.round(100 - d.opacity)}%</span>
          </div>
          <input type="range" min={35} max={100} step={1} value={d.opacity} onChange={(e) => set({ opacity: parseInt(e.target.value, 10) })} style={{ width: "100%", accentColor: A }} aria-label={en ? "Panel transparency" : "Transparência dos painéis"} />
        </div>

        {/* Temas */}
        {secH(en ? "Themes" : "Temas")}
        <div style={{ fontSize: 12, color: muted, margin: "-6px 0 12px" }}>{en ? "Save the current look and come back to it. Hold a theme to delete it." : "Guarda o aspeto atual e volta a ele quando quiseres. Mantém o dedo num tema para o apagar."}</div>
        <div style={{ display: "flex", gap: 10, overflowX: "auto", margin: "0 -16px", padding: "2px 16px 6px", scrollSnapType: "x proximity", scrollbarWidth: "none" }}>
          <button type="button" onClick={() => setSaveOpen((o) => !o)} aria-expanded={saveOpen} style={{ flex: "none", width: 112, height: 110, scrollSnapAlign: "start", borderRadius: 12, border: `1.5px dashed ${saveOpen ? A : muted}`, background: "transparent", color: saveOpen ? A : muted, fontFamily: "inherit", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 8px", boxSizing: "border-box" }}>
            <span style={{ fontSize: 24, lineHeight: 1 }}>+</span>
            <span style={{ fontSize: 12, fontWeight: 800, textAlign: "center", lineHeight: 1.25 }}>{en ? "Save current look" : "Guardar o aspeto atual"}</span>
          </button>
          {themes.map((t) => {
            let img = ""; try { img = (t.hasBgImage || t.hasBgImageMobile) ? parseFrame(localStorage.getItem(`trackall_theme_${t.hasBgImageMobile ? "imgm" : "img"}_${t.name}`) || "").url : ""; } catch {}
            const on = (t.accent || "").toLowerCase() === effAccent.toLowerCase() && (t.bgColor || "") === (bgEff || "") && (t.panelOpacity ?? d.opacity) === d.opacity;
            return (
              <button key={t.name} type="button" onClick={() => applySaved(t)} aria-pressed={on}
                onPointerDown={() => { const id = setTimeout(() => { if (window.confirm(en ? `Delete the theme “${t.name}”?` : `Apagar o tema «${t.name}»?`)) delTheme(t); }, 650); window.__tkThemeLP = id; }}
                onPointerUp={() => clearTimeout(window.__tkThemeLP)} onPointerLeave={() => clearTimeout(window.__tkThemeLP)} onContextMenu={(e) => e.preventDefault()}
                style={{ flex: "none", width: 112, scrollSnapAlign: "start", padding: 8, borderRadius: 12, border: on ? `2px solid ${A}` : `1px solid ${line}`, background: on ? `${A}14` : "transparent", color: text, fontFamily: "inherit", cursor: "pointer", textAlign: "left", boxSizing: "border-box" }}>
                <div style={{ position: "relative", height: 64, borderRadius: 8, overflow: "hidden", background: img ? `center/cover url(${img})` : (t.bgColor || "#111") }}>
                  <span style={{ position: "absolute", left: 7, top: 7, width: 14, height: 14, borderRadius: "50%", background: t.accent || A }} />
                  <span style={{ position: "absolute", left: 7, right: 7, bottom: 7, height: 20, borderRadius: 6, background: t.panelBg || "#161b22", opacity: Math.min(1, (t.panelOpacity ?? 90) / 100), border: "1px solid rgba(255,255,255,0.12)" }} />
                  {on && <span style={{ position: "absolute", right: 6, top: 6, width: 16, height: 16, borderRadius: "50%", background: A, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 5.2l2 2L8 3" /></svg></span>}
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</div>
              </button>
            );
          })}
        </div>
        {saveOpen && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 10, border: `1px solid ${line}` }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input value={themeName} onChange={(e) => setThemeName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveCurrentTheme()} placeholder={en ? "Theme name" : "Nome do tema"} style={{ ...inputSt, flex: 1, minWidth: 0 }} />
              <button type="button" onClick={() => { saveCurrentTheme(); setSaveOpen(false); }} disabled={!themeName.trim()} style={{ padding: "0 16px", borderRadius: 9, border: "none", background: A, color: onAccentColor(A), fontFamily: "inherit", fontWeight: 800, fontSize: 14, cursor: "pointer", opacity: themeName.trim() ? 1 : 0.4 }}>{en ? "Save" : "Guardar"}</button>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: muted, margin: "10px 0 0" }}>
              <input type="checkbox" checked={withProfile} onChange={(e) => setWithProfile(e.target.checked)} style={{ accentColor: A, margin: 0, width: 16, height: 16 }} />
              {en ? "Also save my banner and profile photo" : "Guardar também o banner e a foto de perfil"}
            </label>
          </div>
        )}

        {/* Avançado (fechado por defeito) */}
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 0", marginTop: 26, background: "none", border: "none", borderTop: `1px solid ${line}`, borderBottom: more ? "none" : `1px solid ${line}`, color: text, fontFamily: "inherit", cursor: "pointer" }}>
          <span style={{ fontSize: 15, fontWeight: 800 }}>{en ? "Advanced" : "Avançado"}</span>
          <span style={{ color: muted, fontSize: 16, transform: more ? "rotate(90deg)" : "none", transition: "transform .2s" }}>›</span>
        </button>
        {more && (
          <div style={{ paddingBottom: 14, borderBottom: `1px solid ${line}` }}>
              {/* Leitura garantida */}
              {onLegiblePanels && d.bgMode === "image" && d.bgImage && (
                <div style={{ marginTop: 20 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>{en ? "Guarantee readability" : "Garantir leitura"}</div>
                  <div style={{ fontSize: 11.5, color: muted, marginBottom: 8, lineHeight: 1.45 }}>{en ? "Dark glass panels and light text over any wallpaper. Darkens to at least 70% when turned on." : "Painéis em vidro escuro e texto claro sobre qualquer wallpaper. Ao ligar, escurece para pelo menos 70%."}</div>
                  <div style={{ display: "flex", gap: 6, padding: 4, borderRadius: 14, background: darkMode ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)" }}>
                    {[[true, en ? "On" : "Ligado"], [false, en ? "Off" : "Desligado"]].map(([v, l]) => (
                      <button key={String(v)} type="button" onClick={() => set(v ? { legible: true, ov: Math.max(d.ov, 70) } : { legible: false })} style={{ flex: 1, height: 38, borderRadius: 10, border: "none", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer", background: d.legible === v ? A : "transparent", color: d.legible === v ? onAccentColor(A) : muted }}>{l}</button>
                    ))}
                  </div>
                </div>
              )}
              {/* Sincronização */}
              {onBgSeparateDevices && (
                <div style={{ marginTop: 20 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>{en ? "Apply background to" : "Aplicar o fundo a"}</div>
                  <div style={{ display: "flex", gap: 6, padding: 4, borderRadius: 14, background: darkMode ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)" }}>
                    {[[false, en ? "PC and phone" : "PC e telemóvel"], [true, en ? "Only this device" : "Só este dispositivo"]].map(([v, l]) => (
                      <button key={String(v)} type="button" onClick={() => onBgSeparateDevices(v)} style={{ flex: 1, height: 38, borderRadius: 10, border: "none", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer", background: !!bgSeparateDevices === v ? A : "transparent", color: !!bgSeparateDevices === v ? onAccentColor(A) : text, transition: "background .25s" }}>{l}</button>
                    ))}
                  </div>
                  <div style={{ fontSize: 11.5, color: muted, marginTop: 6 }}>{en ? "Accent, name, photo and banner are always shared." : "Cor de destaque, nome, foto e banner são sempre partilhados."}</div>
                </div>
              )}
              {/* Cor dos painéis */}
              <div style={{ marginTop: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>{en ? "Panel colour" : "Cor dos painéis"}</div>
                {d.bgMode === "accent" ? (
                  <div style={{ fontSize: 11.5, color: muted }}>{en ? "Follows the accent colour while the background is set to it." : "Acompanha a cor de destaque enquanto o fundo a seguir."}</div>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                    <button type="button" onClick={() => set({ panel: "", opacity: 100 })} aria-label="Auto" style={{ width: 34, height: 34, borderRadius: 8, background: "transparent", border: `2px solid ${!d.panel ? A : line}`, color: muted, fontSize: 10, fontFamily: "inherit", cursor: "pointer" }}>Auto</button>
                    {["#161b22", "#1e293b", "#0f172a", "#1c1c1e", "#0d1117", "#ffffff", "#f1f5f9", "#f6f8fa"].map((c) => (
                      <button key={c} type="button" onClick={() => set({ panel: c })} aria-label={c} style={{ width: 34, height: 34, borderRadius: 8, background: c, border: `2px solid ${d.panel === c ? A : line}`, cursor: "pointer" }} />
                    ))}
                  </div>
                )}
              </div>
              {/* Contraste do texto (aplica logo) */}
              {(bgSeparateDevices ? onTextContrastMobile : onTextContrast) && (
                <div style={{ marginTop: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 800, marginBottom: 6 }}>
                    <span>{en ? "Text contrast" : "Contraste do texto"}</span><span style={{ color: muted }}>{tcVal}%</span>
                  </div>
                  <input type="range" min={40} max={160} step={5} value={tcVal} onChange={(e) => setTc(parseInt(e.target.value, 10))} aria-label={en ? "Text contrast" : "Contraste do texto"} style={{ width: "100%", accentColor: A }} />
                  <button type="button" onClick={() => setTc(100)} style={{ ...linkBtn, padding: "2px 0", color: muted, fontSize: 12 }}>{en ? "Reset" : "Repor"}</button>
                </div>
              )}
              {/* Avaliação (aplica logo) */}
              <div style={{ marginTop: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>{en ? "Rating control" : "Avaliação"}</div>
                <div style={{ display: "flex", gap: 6, padding: 4, borderRadius: 14, background: darkMode ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)" }}>
                  {[["stars", en ? "Stars" : "Estrelas"], ["bar", en ? "Bar" : "Barra"]].map(([v, l]) => (
                    <button key={v} type="button" onClick={() => setRatingStyle(v)} style={{ flex: 1, height: 38, borderRadius: 10, border: "none", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer", background: ratingStyle === v ? (darkMode ? "rgba(255,255,255,0.14)" : "#fff") : "transparent", color: ratingStyle === v ? text : muted }}>{l}</button>
                  ))}
                </div>
              </div>
              {/* Brilho no topo */}
              <div style={{ marginTop: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 800 }}>{en ? "Glow at the top" : "Brilho no topo"}</div>
                <div style={{ fontSize: 11.5, color: muted, marginTop: 2 }}>{en ? "The coloured glow at the top of every page" : "O brilho colorido no topo de todas as páginas"}</div>
                <div style={{ display: "flex", gap: 6, padding: 4, borderRadius: 10, background: darkMode ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)", marginTop: 8 }}>
                  {[["all", en ? "On" : "Ligado"], ["none", en ? "Off" : "Desligado"]].map(([v, l]) => {
                    const on = v === "none" ? topAcc === "none" : topAcc !== "none";
                    return <button key={v} type="button" onClick={() => setTopAcc(v)} style={{ flex: 1, height: 36, borderRadius: 7, border: "none", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer", background: on ? (darkMode ? "rgba(255,255,255,0.14)" : "#fff") : "transparent", color: on ? text : muted }}>{l}</button>;
                  })}
                </div>
              </div>
          </div>
        )}
      </div>

      {/* Guardar: fixo em baixo */}
      {createPortal(
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 900, padding: "12px 16px calc(14px + env(safe-area-inset-bottom))", background: darkMode ? "rgba(14,16,22,0.96)" : "rgba(255,255,255,0.97)", borderTop: `1px solid ${line}`, backdropFilter: "blur(10px)", display: "flex", gap: 10 }}>
          {dirty && <button type="button" onClick={() => setD(initial)} style={{ flex: 1, height: 46, borderRadius: 9, border: `1px solid ${line}`, background: "transparent", color: text, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{en ? "Cancel" : "Cancelar"}</button>}
          <button type="button" onClick={commit} disabled={!dirty || !!busy} style={{ flex: 2, height: 46, borderRadius: 9, border: "none", background: dirty ? A : (darkMode ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)"), color: dirty ? onAccentColor(A) : muted, fontFamily: "inherit", fontSize: 14, fontWeight: 800, cursor: dirty ? "pointer" : "default", opacity: busy ? 0.6 : 1 }}>{dirty ? (en ? "Save changes" : "Guardar alterações") : (en ? "Saved" : "Guardado")}</button>
        </div>, document.body)}

      {/* Aviso curto com Desfazer */}
      {undo && !dirty && createPortal(
        <div role="status" style={{ position: "fixed", left: 16, right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))", zIndex: 900, display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 16, background: darkMode ? "rgba(20,16,22,0.95)" : "rgba(255,255,255,0.97)", border: `1px solid ${line}`, boxShadow: "0 10px 30px rgba(0,0,0,0.4)", color: text }}>
          <span style={{ color: "#34d399" }}>✓</span><div style={{ flex: 1, fontSize: 13.5, fontWeight: 700 }}>{undo.label}</div>
          <button type="button" onClick={() => { const u = undo; setUndo(null); u.restore(); }} style={{ background: "none", border: "none", color: A, fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, cursor: "pointer", padding: 6 }}>{en ? "Undo" : "Desfazer"}</button>
        </div>, document.body)}

      {pickItems && pickerData && <BannerImagePicker lang={lang} onClose={() => setPickItems(false)} {...pickerData}
        onPick={(u) => { setPickItems(false); setD((x) => { const { mfx, mfy, mz, es, ...rest } = x.style; return { ...x, url: u, style: { ...rest, fx: 50, fy: 50, z: 100 } }; }); }} />}

      {/* Folha: Banner */}
      {sheet === "banner" && (
        renderSheet("Banner", <>
          {d.url ? (
            <div style={{ filter: busy === "banner" ? "blur(6px)" : "none", transition: "filter .3s" }}>
              <BannerFraming url={d.url} style={d.style} onStyle={(st) => set({ style: st })} lang={lang} initialDevice="mobile" accent={A} hideMobile={!!d.hide} onHideMobile={(h) => set({ hide: h })} />
              <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                <button type="button" onClick={() => fileRef.current?.click()} style={{ padding: "9px 14px", borderRadius: 11, border: `1px solid ${line}`, background: "transparent", color: "inherit", fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{en ? "Change image" : "Trocar imagem"}</button>
                {pickerData && <button type="button" onClick={() => setPickItems(true)} style={{ padding: "9px 14px", borderRadius: 11, border: `1px solid ${line}`, background: "transparent", color: "inherit", fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{en ? "From my items" : "Dos meus itens"}</button>}
                <button type="button" onClick={() => set({ url: "" })} style={{ padding: "9px 14px", borderRadius: 11, border: "1px solid #ef444455", background: "transparent", color: "#f87171", fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{en ? "Remove" : "Remover"}</button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 10 }}>
            <button type="button" onClick={() => fileRef.current?.click()} style={{ flex: 1, height: 116, borderRadius: 16, border: `1.5px dashed ${muted}`, background: "transparent", color: muted, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{en ? "+ Choose an image" : "+ Escolher imagem"}</button>
              {pickerData && <button type="button" onClick={() => setPickItems(true)} style={{ flex: 1, height: 116, borderRadius: 16, border: `1.5px dashed ${muted}`, background: "transparent", color: muted, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{en ? "+ From my items" : "+ Dos meus itens"}</button>}
            </div>
          )}
          {d.url && (
            <button type="button" role="checkbox" aria-checked={follow} onClick={() => { if (follow) { setStyle({ a: 0 }); if (d.bgMode === "auto") set({ bgMode: "accent" }); } else setStyle({ a: 1 }); }}
              style={{ marginTop: 14, width: "100%", display: "flex", gap: 12, alignItems: "center", textAlign: "left", padding: "12px 14px", borderRadius: 10, border: `1px solid ${follow ? A : line}`, background: follow ? `${A}14` : "transparent", color: "inherit", fontFamily: "inherit", cursor: "pointer" }}>
              <span aria-hidden style={{ width: 20, height: 20, borderRadius: 5, boxSizing: "border-box", flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${follow ? A : muted}`, background: follow ? A : "transparent" }}>
                {follow && <svg width="12" height="12" viewBox="0 0 10 10" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 5.2l2 2L8 3" /></svg>}
              </span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 800 }}>{en ? "Follow the banner colours" : "Seguir as cores do banner"}</span>
                <span style={{ display: "block", fontSize: 12, color: muted, marginTop: 2, lineHeight: 1.4 }}>{follow ? (en ? "Accent colour and background adjust to the banner." : "A cor de destaque e o fundo ajustam-se ao banner.") : (en ? "Colours stay as you chose them." : "As cores ficam as que escolheste.")}</span>
              </span>
            </button>
          )}
          {d.url && (
            <label style={{ display: "block", marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700 }}><span>{en ? "Darken" : "Escurecer"}</span><span style={{ color: A }}>{d.style.d}%</span></div>
              <input type="range" min={0} max={100} value={d.style.d} onChange={(e) => setStyle({ d: Number(e.target.value) })} style={{ width: "100%", accentColor: A, marginTop: 8 }} />
            </label>
          )}
          {d.url && (<>
            <label style={{ display: "block", marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700 }}><span>{en ? "Tint strength" : "Força da cor"}</span><span style={{ color: A }}>{d.style.m}%</span></div>
              <input type="range" min={0} max={100} value={d.style.m} onChange={(e) => setStyle({ m: Number(e.target.value) })} style={{ width: "100%", accentColor: A, marginTop: 8 }} />
            </label>
            <label style={{ display: "block", marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700 }}><span>{en ? "Brightness" : "Brilho"}</span><span style={{ color: A }}>{d.style.b}%</span></div>
              <input type="range" min={60} max={140} value={d.style.b} onChange={(e) => setStyle({ b: Number(e.target.value) })} style={{ width: "100%", accentColor: A, marginTop: 8 }} />
            </label>
          </>)}
        </>)
      )}

      {/* Folha: Cor */}
      {sheet === "color" && (
        renderSheet(en ? "Accent colour" : "Cor de destaque", <>
          {d.url && bannerAcc && (<>
            <div style={lbl}>{en ? "From your banner" : "Do teu banner"}</div>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              {circle(bannerAcc, follow, () => setStyle({ a: 1 }), "auto")}
              <span style={{ fontSize: 12.5, color: muted }}>{en ? "Follows the banner" : "Acompanha o banner"}</span>
            </div>
          </>)}
          <div style={lbl}>{en ? "Suggested" : "Sugeridas"}</div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {PICKER_SUGGESTIONS.map((c) => circle(`#${c}`, !follow && d.accent.toLowerCase() === `#${c}`, () => pickAccent(c)))}
          </div>
          <button type="button" onClick={() => setSheet("picker")} style={{ width: "100%", height: 46, marginTop: 16, borderRadius: 14, border: `1.5px dashed ${muted}`, background: "transparent", color: text, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>+ {en ? "Another colour" : "Outra cor"}</button>
          <div style={{ marginTop: 10, fontSize: 12, color: muted, lineHeight: 1.45 }}>{en ? "The profile and the background tone change live while you choose." : "O perfil e o tom do fundo mudam ao vivo enquanto escolhes."}</div>
        </>)
      )}
      {sheet === "bgpicker" && (
        renderSheet(en ? "Background colour" : "Cor de fundo", <>
          <ColorPicker value={(d.bgColor || bgEff || "#111111").replace("#", "")} onChange={(hex) => set({ bgMode: "color", bgColor: `#${hex}`, panel: panelFromBg(`#${hex}`), bgImage: "" })} suggestions={PICKER_SUGGESTIONS} lang={lang} />
        </>)
      )}
      {sheet === "picker" && (
        renderSheet(en ? "Another colour" : "Outra cor", <>
          <ColorPicker value={(follow ? effAccent : d.accent).replace("#", "")} onChange={pickAccent} suggestions={PICKER_SUGGESTIONS} lang={lang} />
        </>)
      )}

      {/* Folha: Os meus temas */}
      {sheet === "themes" && (
        renderSheet(en ? "My themes" : "Os meus temas", <>
          <div style={{ display: "flex", gap: 8 }}>
            <input value={themeName} onChange={(e) => setThemeName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveCurrentTheme()} placeholder={en ? "Theme name" : "Nome do tema"} style={{ flex: 1, minWidth: 0, height: 44, padding: "0 14px", borderRadius: 12, border: `1px solid ${line}`, background: darkMode ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.04)", color: text, fontFamily: "inherit", fontSize: 15 }} />
            <button type="button" onClick={saveCurrentTheme} disabled={!themeName.trim()} style={{ padding: "0 16px", borderRadius: 12, border: "none", background: A, color: onAccentColor(A), fontFamily: "inherit", fontWeight: 800, fontSize: 14, cursor: "pointer", opacity: themeName.trim() ? 1 : 0.4 }}>{en ? "Save" : "Guardar"}</button>
          </div>
          {profile && (
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: muted, margin: "10px 0 0" }}>
              <input type="checkbox" checked={withProfile} onChange={(e) => setWithProfile(e.target.checked)} style={{ accentColor: A, margin: 0, width: 16, height: 16 }} />
              {en ? "Also save my banner and profile photo" : "Guardar também o meu banner e a foto de perfil"}
            </label>
          )}
          <div style={{ fontSize: 11.5, color: muted, margin: "6px 0 4px" }}>{en ? "Saves colour, background, transparency and wallpaper as they are in the draft." : "Guarda cor, fundo, transparência e wallpaper como estão agora no rascunho."}</div>
          {themes.map((t) => (
            <div key={t.name} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 14, marginTop: 8, border: `1px solid ${line}` }}>
              <i style={{ width: 28, height: 28, borderRadius: 9, background: t.bgColor || "#111", boxShadow: `inset 0 0 0 5px ${t.bgColor || "#111"}, inset 0 0 0 20px ${t.accent}`, flexShrink: 0 }} />
              <button type="button" onClick={() => { applySaved(t); setSheet(null); }} style={{ flex: 1, textAlign: "left", background: "none", border: "none", color: text, fontFamily: "inherit", fontSize: 15, fontWeight: 700, cursor: "pointer", padding: 0 }}>{t.name}</button>
              <button type="button" aria-label={en ? "Delete" : "Apagar"} onClick={() => delTheme(t)} style={{ width: 36, height: 36, borderRadius: 10, border: "none", background: "transparent", color: muted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>
          ))}
        </>)
      )}

      {crop && (
        <Suspense fallback={null}><CropModal imageSrc={crop.src} aspectRatio={crop.type === "banner" ? 2 : 1} outputWidth={crop.type === "banner" ? 1600 : undefined}
          title={crop.type === "banner" ? (en ? "Crop banner" : "Recortar banner") : (en ? "Crop photo" : "Recortar foto")}
          onSave={onCrop} onClose={() => setCrop(null)} /></Suspense>
      )}
      {framing && <WallpaperFramer src={d.bgImage} lang={lang} accent={A} darkMode={darkMode} onClose={() => setFraming(false)} onDone={(v) => { set({ bgImage: v }); setFraming(false); }} />}
    </ThemeContext.Provider>
  );
}
