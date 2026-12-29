// Quando o Wrapped está disponível: janela fechada, de 1 de dezembro de 2026 a 31 de janeiro de 2027 (inclusive, hora local).
// Fora da janela some da Home e do perfil. ?wrapped=preview (guardado neste aparelho) abre sempre, para testar;
// ?wrapped=off esconde neste aparelho; ?wrapped=reset volta ao normal (segue a janela).
export const WRAPPED_FROM = new Date(2026, 11, 1).getTime();
export const WRAPPED_UNTIL = new Date(2027, 1, 1).getTime(); // exclusivo
const KEY = "trackall_wrapped_preview";

export const wrappedOpen = (now = Date.now()) => now >= WRAPPED_FROM && now < WRAPPED_UNTIL;

export function wrappedEnabled(now = Date.now()) {
  try {
    const p = new URLSearchParams(window.location.search).get("wrapped");
    if (p === "preview") localStorage.setItem(KEY, "1");
    else if (p === "off") localStorage.setItem(KEY, "0");
    else if (p === "reset") localStorage.removeItem(KEY);
    const v = localStorage.getItem(KEY);
    if (v === "1") return true;
    if (v === "0") return false;
  } catch { /* sem localStorage: segue a janela */ }
  return wrappedOpen(now);
}
