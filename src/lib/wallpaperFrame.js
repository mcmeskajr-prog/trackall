// Enquadramento do wallpaper (posição + zoom), guardado no fim do próprio endereço da imagem: «url#tkf=fx,fy,z».
// Assim não precisa de coluna nova na base de dados, e os temas e os amigos herdam o enquadramento.
export const DEFAULT_FRAME = { fx: 50, fy: 0, z: 100 }; // igual ao aspeto de antes: «cobrir», centrado no topo
const KEY = "#tkf=";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function parseFrame(src) {
  const s = String(src || "");
  const i = s.lastIndexOf(KEY);
  if (i < 0) return { url: s, ...DEFAULT_FRAME };
  const [fx, fy, z] = s.slice(i + KEY.length).split(",").map(Number);
  return {
    url: s.slice(0, i),
    fx: Number.isFinite(fx) ? clamp(fx, 0, 100) : DEFAULT_FRAME.fx,
    fy: Number.isFinite(fy) ? clamp(fy, 0, 100) : DEFAULT_FRAME.fy,
    z: Number.isFinite(z) ? clamp(z, 100, 250) : DEFAULT_FRAME.z,
  };
}

export function joinFrame(url, frame) {
  const u = parseFrame(url).url;
  if (!u) return "";
  const f = { ...DEFAULT_FRAME, ...frame };
  const fx = Math.round(clamp(f.fx, 0, 100)), fy = Math.round(clamp(f.fy, 0, 100)), z = Math.round(clamp(f.z, 100, 250));
  if (fx === DEFAULT_FRAME.fx && fy === DEFAULT_FRAME.fy && z === DEFAULT_FRAME.z) return u;
  return `${u}${KEY}${fx},${fy},${z}`;
}
