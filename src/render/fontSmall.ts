// Fonte pequena 3×5 (4 px de avanço) para dicas, legendas e textos secundários dos menus.
// Só maiúsculas, números e alguns símbolos; o que não existir aqui (japonês, por exemplo) cai na fonte normal.
import { ST } from "../core/state";
import { text, textW } from "./font";

const G3: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '0': '010101101101010', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100110101010', '7': '111001010010010', '8': '010101010101010',
  '9': '010101011001110', ' ': '000000000000000', '.': '000000000000010', ',': '000000000010100', ':': '000010000010000',
  ';': '000010000010100', '-': '000000111000000', '/': '001001010100100', '!': '010010010000010', '?': '110001010000010',
  "'": '010010000000000', '(': '001010010010001', ')': '100010010010100', '+': '000010111010000', '%': '101001010100101',
  '_': '000000000000111', '<': '001010100010001', '>': '100010001010100', '=': '000111000111000', '*': '000101010101000',
  '&': '010101010101011', '#': '101111101111101'
};
const cache = new Map<string, HTMLCanvasElement>();
function glyph(ch: string, col: string) {
  const k = ch + col;
  let c = cache.get(k);
  if (!c) {
    c = document.createElement('canvas');
    c.width = 3;
    c.height = 5;
    const g = c.getContext('2d')!;
    g.fillStyle = col;
    const b = G3[ch];
    for (let i = 0; i < 15; i++) if (b[i] === '1') g.fillRect(i % 3, i / 3 | 0, 1, 1);
    if (cache.size > 2000) cache.clear();
    cache.set(k, c);
  }
  return c;
}
const supported = (s: string) => [...s].every(ch => G3[ch] !== undefined);
/** largura do texto na fonte pequena (ou na normal, se ele tiver caracteres que a pequena não tem) */
export function smallW(s: string) {
  s = s.toUpperCase();
  return supported(s) ? Math.max(0, s.length * 4 - 1) : textW(s);
}
/** texto na fonte pequena, com sombra opcional; cai na fonte normal se houver caractere sem glifo */
export function smallText(g: CanvasRenderingContext2D, s: string, x: number, y: number, col: string, shadow: string | null = null) {
  s = s.toUpperCase();
  if (!supported(s)) { text(g, s, x, y - 1, col, 1, shadow); return; }
  x = Math.round(x);
  y = Math.round(y);
  let cx = x;
  for (const ch of s) {
    if (ch !== ' ') {
      if (shadow) g.drawImage(glyph(ch, shadow), cx + 1, y + 1);
      g.drawImage(glyph(ch, col), cx, y);
    }
    cx += 4;
  }
  void ST;
}
