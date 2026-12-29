// Quem vê o Wrapped. Enquanto WRAPPED_PUBLIC for false, só abre com ?wrapped=preview no endereço
// (fica guardado neste aparelho; ?wrapped=off volta a esconder). Para lançar a toda a gente: WRAPPED_PUBLIC = true.
export const WRAPPED_PUBLIC = false;
const KEY = "trackall_wrapped_preview";

export function wrappedEnabled() {
  if (WRAPPED_PUBLIC) return true;
  try {
    const p = new URLSearchParams(window.location.search).get("wrapped");
    if (p === "preview") localStorage.setItem(KEY, "1");
    else if (p === "off") localStorage.removeItem(KEY);
    return localStorage.getItem(KEY) === "1";
  } catch { return false; }
}
