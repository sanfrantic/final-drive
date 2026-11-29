// Fonte bitmap 5x7 do jogo.
import { ST } from "../core/state";
import { P } from "./palette";
import { FONT_JP } from "./fontJP";

// ================= Fonte bitmap 5x7 =================
export const GLYPHS: Record<string, string> = {
  '%': '11001,11010,00010,00100,01000,01011,10011',
  ',': '00000,00000,00000,00000,00110,00100,01000',
  '<': '00010,00100,01000,10000,01000,00100,00010',
  '>': '01000,00100,00010,00001,00010,00100,01000',
  '0': '01110,10001,10011,10101,11001,10001,01110',
  '1': '00100,01100,00100,00100,00100,00100,01110',
  '2': '01110,10001,00001,00010,00100,01000,11111',
  '3': '11110,00001,00001,01110,00001,00001,11110',
  '4': '00010,00110,01010,10010,11111,00010,00010',
  '5': '11111,10000,11110,00001,00001,10001,01110',
  '6': '00110,01000,10000,11110,10001,10001,01110',
  '7': '11111,00001,00010,00100,01000,01000,01000',
  '8': '01110,10001,10001,01110,10001,10001,01110',
  '9': '01110,10001,10001,01111,00001,00010,01100',
  'A': '01110,10001,10001,11111,10001,10001,10001',
  'B': '11110,10001,10001,11110,10001,10001,11110',
  'C': '01110,10001,10000,10000,10000,10001,01110',
  'D': '11110,10001,10001,10001,10001,10001,11110',
  'E': '11111,10000,10000,11110,10000,10000,11111',
  'F': '11111,10000,10000,11110,10000,10000,10000',
  'G': '01110,10001,10000,10111,10001,10001,01111',
  'H': '10001,10001,10001,11111,10001,10001,10001',
  'I': '01110,00100,00100,00100,00100,00100,01110',
  'J': '00111,00010,00010,00010,00010,10010,01100',
  'K': '10001,10010,10100,11000,10100,10010,10001',
  'L': '10000,10000,10000,10000,10000,10000,11111',
  'M': '10001,11011,10101,10101,10001,10001,10001',
  'N': '10001,10001,11001,10101,10011,10001,10001',
  'O': '01110,10001,10001,10001,10001,10001,01110',
  'P': '11110,10001,10001,11110,10000,10000,10000',
  'Q': '01110,10001,10001,10001,10101,10010,01101',
  'R': '11110,10001,10001,11110,10100,10010,10001',
  'S': '01111,10000,10000,01110,00001,00001,11110',
  'T': '11111,00100,00100,00100,00100,00100,00100',
  'U': '10001,10001,10001,10001,10001,10001,01110',
  'V': '10001,10001,10001,10001,10001,01010,00100',
  'W': '10001,10001,10001,10101,10101,10101,01010',
  'X': '10001,10001,01010,00100,01010,10001,10001',
  'Y': '10001,10001,01010,00100,00100,00100,00100',
  'Z': '11111,00001,00010,00100,01000,10000,11111',
  ':': '00000,01100,01100,00000,01100,01100,00000',
  '.': '00000,00000,00000,00000,00000,01100,01100',
  '/': '00001,00010,00010,00100,01000,01000,10000',
  '!': '00100,00100,00100,00100,00100,00000,00100',
  '?': '01110,10001,00001,00110,00100,00000,00100',
  '-': '00000,00000,00000,11111,00000,00000,00000',
  '+': '00000,00100,00100,11111,00100,00100,00000'
};
/** caractere → 7 linhas de '0'/'1' (5 colunas) */
export const FONT: Record<string, string[]> = {};
// glifos prontos (por caractere, cor e escala) para o texto do HUD: uma cópia por letra em vez de um retângulo por pixel
const GC = new Map<string, HTMLCanvasElement | null>();
function glyphCanvas(ch: string, color: string, s: number) {
  const key = ch + '|' + color + '|' + s;
  let c = GC.get(key);
  if (c === undefined) {
    const jp = !FONT[ch] && FONT_JP[ch];
    if (!FONT[ch] && !jp) c = null;
    else {
      c = document.createElement('canvas');
      c.width = (jp ? 8 : 5) * s;
      c.height = (jp ? 9 : 7) * s;
      const g2 = c.getContext('2d')!;
      // desenha com o próprio drawStr (caminho pixel a pixel), deslocado para o glifo japonês caber (linha -1)
      drawStrPx(g2, ch, 0, jp ? s : 0, color, s);
    }
    if (GC.size > 4000) GC.clear();
    GC.set(key, c);
  }
  return c;
}
export function drawStr(g: CanvasRenderingContext2D, str: string, x: number, y: number, color: string, s: number) {
  // na tela do jogo usa os glifos prontos; nos sprites (paleta indexada, transformações) segue pixel a pixel
  if (g !== ST.ctx || !Number.isInteger(x) || !Number.isInteger(y)) return drawStrPx(g, str, x, y, color, s);
  let cx = x;
  for (const ch of str) {
    const c = glyphCanvas(ch, color, s);
    const jp = !FONT[ch] && !!FONT_JP[ch];
    if (c) g.drawImage(c, cx, jp ? y - s : y);
    cx += (jp ? 8 : 6) * s;
  }
}
function drawStrPx(g: CanvasRenderingContext2D, str: string, x: number, y: number, color: string, s: number) {
  g.fillStyle = color;
  let cx = x;
  for (const ch of str) {
    const gl = FONT[ch];
    if (gl) {
      for (let r = 0; r < 7; r++) {
        const row = gl[r];
        for (let c = 0; c < 5; c++) if (row.charCodeAt(c) === 49) g.fillRect(cx + c * s, y + r * s, s, s);
      }
    } else {
      // japonês: glifo 8×8 da Misaki (corpo nas linhas 1–7; a linha 0 só tem os sinais ゛ ゜), alinhado às letras
      const jp = FONT_JP[ch];
      if (jp) {
        for (let r = 0; r < 8; r++) {
          const row = jp[r];
          if (row) for (let c = 0; c < 8; c++) if (row & 128 >> c) g.fillRect(cx + c * s, y + (r - 1) * s, s, s);
        }
        cx += 8 * s;
        continue;
      }
    }
    cx += 6 * s;
  }
}
export function text(g: CanvasRenderingContext2D, str: string | number, x: number, y: number, color: string, s = 1, shadow: string | null = P.black) {
  str = String(str).toUpperCase();
  if (shadow) drawStr(g, str, x + s, y + s, shadow, s);
  drawStr(g, str, x, y, color, s);
}
/** Largura do texto em pixels: letras e números 6 px, caracteres japoneses 8 px (com o espaço entre eles). */
export function textW(str: string | number, s = 1) {
  let w = 0;
  for (const ch of String(str)) w += !FONT[ch] && FONT_JP[ch] ? 8 : 6;
  return w * s - s;
}
export function init() {
  for (const k in GLYPHS) FONT[k] = GLYPHS[k].split(',');
}
