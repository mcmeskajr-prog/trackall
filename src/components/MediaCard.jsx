import { useState, useRef, memo } from "react";
import { useLang } from "../contexts/LangContext";
import { findLibraryEntry } from "../lib/mediaIds";
import { gradientFor } from "../lib/utils";
import { itemProgress, stripLabel } from "../lib/progress";
import { MEDIA_TYPES, STATUS_OPTIONS, mediaLabel, statusLabel } from "../config/constants";
import { TypeIcon } from "./TypeIcon";
import { CoverImg } from "./CoverImg";
import { prefetchMediaDetails } from "../api/details";

export const MediaCard = memo(function MediaCard({ item, library, onOpen, accent, hideStatus, hideStatusId, hideInfo = false, info, infoSize, showStrip = false }) {
  const { lang, useT } = useLang();
  const libItem = findLibraryEntry(library, item.id, item.type)?.item;
  const inLib = !!libItem;
  const coverSrc = libItem?.customCover || libItem?.cover || libItem?.thumbnailUrl || item.cover || item.thumbnailUrl;
  const status = STATUS_OPTIONS.find((s) => s.id === libItem?.userStatus);
  const [imgError, setImgError] = useState(false);
  const warmRef = useRef(null);

  const handleError = (e) => {
    if (item.coverFallback && e.currentTarget.src !== item.coverFallback) {
      e.currentTarget.src = item.coverFallback;
    } else {
      setImgError(true);
    }
  };

  return (
    <div className={info === "titleYear" ? "card card-ty" : "card"} onClick={() => onOpen(item)} style={info === "titleYear" ? { cursor: "pointer", background: "transparent", border: "none", backdropFilter: "none", WebkitBackdropFilter: "none", boxShadow: "none" } : { cursor: "pointer" }}
      onMouseEnter={() => { clearTimeout(warmRef.current); warmRef.current = setTimeout(() => prefetchMediaDetails(item), 180); }}
      onMouseLeave={() => clearTimeout(warmRef.current)}
      onTouchStart={() => prefetchMediaDetails(item)}>
      <div className="media-thumb" style={{ width: "100%", aspectRatio: "2/3", background: gradientFor(item.id) }}>
        {coverSrc && !imgError ? (
          <CoverImg
            src={coverSrc}
            alt={item.title}
            loading="lazy"
            onError={handleError}
            style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 1, display: "block" }}
          />
        ) : (
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 10, textAlign: "center", gap: 6 }}>
            <span style={{ fontSize: 28 }}><TypeIcon id={item.type} /></span>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", fontWeight: 600, lineHeight: 1.3 }}>{(item.title || (lang === "en" ? "Untitled" : "Sem título")).slice(0, 40)}</span>
          </div>
        )}
        {/* Badges — status + score sem ícone de tipo */}
        <div style={{ position: "absolute", top: 6, left: 6, right: 6, display: "flex", justifyContent: "flex-end", alignItems: "flex-start", gap: 3 }}>
          {!inLib && item.score && (
            <span style={{ background: "rgba(0,0,0,0.75)", borderRadius: 6, padding: "2px 6px", fontSize: 11, fontWeight: 700, color: "#fbbf24" }}>
              ★ {item.score}
            </span>
          )}
          {status && status.id !== "completo" && status.id !== hideStatusId && (
            <span style={{ background: `${status.color}e6`, borderRadius: 6, minWidth: 18, height: 18, padding: "0 6px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: "white", boxShadow: "0 1px 3px rgba(0,0,0,0.45)" }}>
              {status.emoji || (status.id === "planejado"
                ? <svg width="8" height="10" viewBox="0 0 8 10" fill="currentColor" aria-hidden="true"><path d="M0 0h8v10L4 7.2 0 10z" /></svg>
                : <svg width="8" height="9" viewBox="0 0 8 9" fill="currentColor" aria-hidden="true"><path d="M0 0h3v9H0zM5 0h3v9H5z" /></svg>)}
            </span>
          )}
        </div>
        {showStrip && libItem && stripLabel(libItem) && (
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "16px 7px 5px", background: "linear-gradient(transparent, rgba(0,0,0,0.78))", fontSize: 11, fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>{stripLabel(libItem)}</div>
        )}
        {/* Hover rating overlay — desktop rico */}
        <div className="rating-hover no-tc">
          <div style={{ textAlign: "center", padding: "0 8px", width: "100%" }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: "white", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 6, opacity: 0.9 }}>{item.title}</p>
            {libItem?.userRating > 0 ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 8 }}>
                <span style={{ fontSize: 16, color: "#f59e0b" }}>★</span>
                <span style={{ fontSize: 18, color: "#f59e0b", fontWeight: 900 }}>{libItem.userRating}</span>
              </div>
            ) : (
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>★ sem nota</span>
              </div>
            )}
            {status && !hideStatus && status.id !== hideStatusId && (
              info === "titleYear" ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: status.color, fontWeight: 700 }}>
                  {status.emoji ? <span style={{ fontSize: 10 }}>{status.emoji}</span> : status.id === "planejado"
                    ? <svg width="9" height="11" viewBox="0 0 8 10" fill="currentColor" aria-hidden="true"><path d="M0 0h8v10L4 7.2 0 10z" /></svg>
                    : <svg width="9" height="10" viewBox="0 0 8 9" fill="currentColor" aria-hidden="true"><path d="M0 0h3v9H0zM5 0h3v9H5z" /></svg>}
                  {statusLabel(status, lang)}
                </span>
              ) : (
                <span style={{ fontSize: 10, background: `${status.color}cc`, color: "white", padding: "2px 8px", borderRadius: 8, fontWeight: 700 }}>
                  {status.emoji} {statusLabel(status, lang)}
                </span>
              )
            )}
          </div>
        </div>
      </div>
      {info === "titleYear" && (
        <div style={{ padding: "8px 2px 4px" }}>
          <p style={{ fontSize: infoSize === "sm" ? 12 : 13, fontWeight: 700, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{item.title}</p>
          {item.year ? <p style={{ fontSize: infoSize === "sm" ? 11 : 12, color: "#8b949e", marginTop: 2 }}>{item.year}</p> : null}
        </div>
      )}
      {!hideInfo && info !== "titleYear" && <div className="card-info" style={{ padding: "6px 8px 8px" }}>
        <p className="card-info-title card-title-text" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3, marginBottom: 2, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{item.title}</p>
        <p className="card-info-meta" style={{ fontSize: 11, color: "#484f58" }}>
          {MEDIA_TYPES.find((t) => t.id === item.type)? mediaLabel(MEDIA_TYPES.find(t=>t.id===item.type), lang) : ''}{item.year ? ` · ${item.year}` : ""}
        </p>
        {!showStrip && itemProgress(libItem) && libItem?.userStatus === 'assistindo' && (
          <p style={{ fontSize: 10, color: accent, fontWeight: 700, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {itemProgress(libItem)}
          </p>
        )}
        {!inLib && (
          <div style={{ marginTop: 8, padding: "5px 0", borderTop: "1px solid #21262d", fontSize: 11, color: accent, fontWeight: 600 }}>{lang === "en" ? "+ Add" : "+ Adicionar"}</div>
        )}
      </div>}
    </div>
  );
}); // end memo(MediaCard)
