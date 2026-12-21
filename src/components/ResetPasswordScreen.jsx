import { useState } from "react";
import { supa } from "../config/supabase";

// Ecrã mostrado depois de abrires a ligação do email de «esqueci-me da palavra-passe».
export function ResetPasswordScreen({ accent = "#6366f1", lang = "pt" }) {
  const en = lang === "en";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (pw.length < 6) { setError(en ? "The password must have at least 6 characters." : "A palavra-passe deve ter pelo menos 6 caracteres."); return; }
    if (pw !== pw2) { setError(en ? "The two passwords are different." : "As duas palavras-passe são diferentes."); return; }
    setLoading(true); setError("");
    try {
      await supa.updatePassword(pw);
      setDone(true);
      supa.clearRecovery();
      setTimeout(() => { window.location.replace(window.location.origin); }, 1400);
    } catch (e) {
      const m = String(e.message || "");
      setError(/session/i.test(m)
        ? (en ? "This link has expired or was already used. Ask for a new one on the sign-in screen." : "Esta ligação expirou ou já foi usada. Pede uma nova no ecrã de entrar.")
        : m || (en ? "Unknown error." : "Erro desconhecido."));
    } finally { setLoading(false); }
  };

  const input = { width: "100%", padding: "11px 14px", fontSize: 14, borderRadius: 10, background: "#0d1117", border: "1px solid #30363d", color: "#e6edf3", fontFamily: "inherit", outline: "none", boxSizing: "border-box" };
  const label = { fontSize: 12, color: "#8b949e", fontWeight: 600, display: "block", marginBottom: 6 };

  return (
    <div style={{ minHeight: "100vh", background: "#0d1117", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Outfit', 'Segoe UI', sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 400, background: "#161b22", border: "1px solid #21262d", borderRadius: 16, padding: 28, boxSizing: "border-box" }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: "#e6edf3", marginBottom: 6 }}>{en ? "New password" : "Nova palavra-passe"}</h1>
        <p style={{ fontSize: 13, color: "#8b949e", lineHeight: 1.5, marginBottom: 20 }}>
          {done ? (en ? "Password changed. Taking you to the app…" : "Palavra-passe alterada. A levar-te para a app…") : (en ? "Choose a new password for your account." : "Escolhe uma nova palavra-passe para a tua conta.")}
        </p>
        {!done && (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 16 }}>
              <div>
                <label style={label}>{en ? "NEW PASSWORD" : "NOVA PALAVRA-PASSE"}</label>
                <input type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" autoFocus onKeyDown={e => e.key === "Enter" && submit()} style={input} />
              </div>
              <div>
                <label style={label}>{en ? "REPEAT IT" : "REPETE-A"}</label>
                <input type="password" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" onKeyDown={e => e.key === "Enter" && submit()} style={input} />
              </div>
            </div>
            {error && <p style={{ color: "#ef4444", fontSize: 12, marginBottom: 12, padding: "8px 12px", background: "#ef444415", borderRadius: 8 }}>{error}</p>}
            <button onClick={submit} disabled={loading} style={{ width: "100%", padding: 13, borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer", background: accent, color: "#fff", fontFamily: "inherit", fontSize: 15, fontWeight: 800 }}>
              {loading ? (en ? "Saving…" : "A guardar…") : (en ? "Save password" : "Guardar palavra-passe")}
            </button>
            <div style={{ textAlign: "center", marginTop: 14 }}>
              <button onClick={async () => { await supa.cancelRecovery(); window.location.replace(window.location.origin); }} style={{ all: "unset", cursor: "pointer", fontSize: 12.5, fontWeight: 600, color: "#8b949e" }}>{en ? "Cancel and go back to sign in" : "Cancelar e voltar a entrar"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
