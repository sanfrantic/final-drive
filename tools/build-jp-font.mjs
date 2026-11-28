// Gera src/render/fontJP.ts: a fonte de pixel japonesa 8×8 (Misaki Gothic, de Num Kadoma, licença livre — ver
// tools/fonts/misaki-LICENSE.txt) só com os caracteres usados nos textos de src/core/i18n.ts.
// Cada caractere vira 8 números (uma linha cada, bit 7 = coluna da esquerda).
// Uso: node tools/build-jp-font.mjs   (precisa do Playwright, que já é usado nos testes)
import { readFileSync, writeFileSync } from 'fs';
import { chromium } from 'playwright';
const root = new URL('..', import.meta.url).pathname;
const src = readFileSync(root + 'src/core/i18n.ts', 'utf8');
const chars = [...new Set([...src].filter(c => c.codePointAt(0) >= 0x3000 || (c.codePointAt(0) >= 0xff00 && c.codePointAt(0) <= 0xffef)))].sort();
const ttf = readFileSync(root + 'tools/fonts/misaki_gothic.ttf').toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage();
const out = await page.evaluate(async ({ ttf, chars }) => {
  const bin = Uint8Array.from(atob(ttf), c => c.charCodeAt(0));
  const ff = new FontFace('misaki', bin.buffer);
  await ff.load();
  document.fonts.add(ff);
  const c = document.createElement('canvas');
  c.width = 16; c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true });
  const res = {};
  for (const ch of chars) {
    g.clearRect(0, 0, 16, 16);
    g.fillStyle = '#000';
    g.font = '8px misaki';
    g.textBaseline = 'alphabetic';
    g.fillText(ch, 4, 4 + 7); // a fonte desenha a linha de base 1 px acima do fim da célula de 8 px
    const d = g.getImageData(4, 4, 8, 8).data;
    const rows = [];
    for (let y = 0; y < 8; y++) { let b = 0; for (let x = 0; x < 8; x++) if (d[(y * 8 + x) * 4 + 3] > 127) b |= 128 >> x; rows.push(b); }
    // conferência: nada pode cair fora da célula
    const e = g.getImageData(0, 0, 16, 16).data; let outside = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x < 4 || x >= 12 || y < 4 || y >= 12) && e[(y * 16 + x) * 4 + 3] > 127) outside++;
    res[ch] = { rows, outside };
  }
  return res;
}, { ttf, chars });
await browser.close();
const bad = Object.entries(out).filter(([, v]) => v.outside || v.rows.every(r => !r));
if (bad.length) console.warn('atenção:', bad.map(([k, v]) => k + (v.outside ? '(fora ' + v.outside + ')' : '(vazio)')).join(' '));
let ts = '// Gerado por tools/build-jp-font.mjs — não editar à mão.\n// Fonte: Misaki Gothic 8×8 (Num Kadoma, uso livre). Cada caractere: 8 linhas, bit 7 = coluna da esquerda.\n';
ts += 'export const FONT_JP: Record<string, number[]> = {\n';
for (const ch of chars) ts += "  '" + ch + "': [" + out[ch].rows.join(',') + '],\n';
ts += '};\n';
writeFileSync(root + 'src/render/fontJP.ts', ts);
console.log(chars.length + ' caracteres');
