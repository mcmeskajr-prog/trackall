import { useState, useEffect } from "react";
import { bannerFit, esbaterWidth } from "../lib/bannerColors";

// Imagem do banner. Dois modos:
//  · Preencher (por defeito): a imagem cobre o banner todo, cortada pelo enquadramento (foco + zoom).
//  · Esbater (style.es): a imagem fica nítida ao centro, sem ocupar a largura toda, e as margens esbatem-se para a
//    mesma imagem desfocada e escurecida. Serve para wallpapers verticais ou pequenos, que cortados à largura toda perdem nitidez.
// Preenche o contentor (position: absolute; inset: 0), por isso o pai tem de ter position e overflow como antes.
export function BannerImg({ url, st, device = "pc", filter, crossOrigin: co = "anonymous" }) {
  const fit = bannerFit(st, device);
  // Imagens de outros sítios (TMDB, AniList, IGDB…): se o servidor não deixar usar a imagem com «crossOrigin», tenta sem ele
  // (a imagem aparece na mesma; só as cores automáticas do banner ficam indisponíveis).
  const [cors, setCors] = useState(true);
  useEffect(() => { setCors(true); }, [url]);
  const crossOrigin = cors ? co : null;
  const onError = cors && co ? () => setCors(false) : undefined;
  if (!st?.es) {
    return <img src={url} alt="" decoding="async" crossOrigin={crossOrigin} onError={onError} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...fit, display: "block", filter, pointerEvents: "none" }} />;
  }
  const w = esbaterWidth(st, device); // largura da parte nítida (% do banner)
  const edge = "linear-gradient(90deg, transparent 0%, #000 24%, #000 76%, transparent 100%)";
  const blurred = [filter, "blur(22px)", "brightness(0.6)", "saturate(1.15)"].filter(Boolean).join(" ");
  return (
    <>
      <img src={url} alt="" decoding="async" crossOrigin={crossOrigin} onError={onError} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: fit.objectPosition, transform: "scale(1.15)", display: "block", filter: blurred, pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, left: `${(100 - w) / 2}%`, width: `${w}%`, overflow: "hidden", WebkitMaskImage: edge, maskImage: edge, pointerEvents: "none" }}>
        <img src={url} alt="" decoding="async" crossOrigin={crossOrigin} onError={onError} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...fit, display: "block", filter, pointerEvents: "none" }} />
      </div>
    </>
  );
}
