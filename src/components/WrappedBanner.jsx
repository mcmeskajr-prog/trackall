import { useMemo } from "react";
import { useLang } from "../contexts/LangContext";
import { computeWrapped } from "../lib/wrapped";

// Faixa na Home que abre o Wrapped. Fina, sem cantos de pílula.
export function WrappedBanner({ library, onOpen, pad = 16 }) {
  const { lang } = useLang();
  const en = lang === "en";
  const total = useMemo(() => computeWrapped(library).total, [library]);
  if (!total) return null;
  return (
    <div style={{ padding: `12px ${pad}px 16px` }}>
      <button type="button" onClick={onOpen} style={{ width: "100%", boxSizing: "border-box", textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: "#f1f5f9", padding: "14px 16px", borderRadius: 10, border: "1px solid rgba(124,156,255,0.35)", background: "linear-gradient(135deg, #1a2a5c 0%, #101a33 55%, #0b0f1a 100%)", display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.6, textTransform: "uppercase", color: "#7c9cff" }}>Wrapped 2026</div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>{en ? `Your year in ${total} titles` : `O teu ano em ${total} títulos`}</div>
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#7c9cff" }}>{en ? "Watch" : "Ver"}</div>
      </button>
    </div>
  );
}
