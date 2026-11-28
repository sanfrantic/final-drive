// Conversão opcional de cores (modo Mega Drive).
import { ST } from "../core/state";

// ================= Profundidade de cor =================
export const LUT15 = new Uint8Array(256);
export const LUT9 = new Uint8Array(256);
export function quantize() {
  if (ST.cfg.color !== 'md') return; // 'snes': as cores já são de 15 bits na origem
  const id = ST.ctx.getImageData(0, 0, ST.W, ST.H),
    d = id.data,
    lut = LUT9;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = lut[d[i]];
    d[i + 1] = lut[d[i + 1]];
    d[i + 2] = lut[d[i + 2]];
  }
  ST.ctx.putImageData(id, 0, 0);
}

// ================= Entrada =================
export function init() {
  for (let v = 0; v < 256; v++) {
    LUT15[v] = v & 0xF8 | v >> 5;
    LUT9[v] = Math.round(Math.round(v / 255 * 7) * 255 / 7);
  }
}
