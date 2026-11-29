// Amplia um carro em fatias para uma resolução maior (ex.: 80x40 -> 106x53, para a tela de 426x240),
// a partir do próprio sprite: Scale2x duas vezes (4x, mantém diagonais e curvas limpas) e depois redução 3:1
// por voto da cor mais frequente em cada bloco 3x3 (com prioridade para linhas finas: vincos, lanternas, faróis).
// Gera art/carros/<destino>/ com fatias.png, as máscaras de pintura e um carro.json — pronto para retoque à mão.
// Uso: node tools/car-upscale.mjs bernoullia_lm bernoullia_lm_hd
import fs from 'node:fs';
import path from 'node:path';
import { readPng, writePng } from './png.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const [src = 'bernoullia_lm', dst = src + '_hd'] = process.argv.slice(2);
const SD = path.join(ROOT, 'art', 'carros', src), DD = path.join(ROOT, 'art', 'carros', dst);
const man = JSON.parse(fs.readFileSync(path.join(SD, 'carro.json'), 'utf8'));
const CW = man.largura, CH = man.altura, N = man.fatias;
// 4x e depois 1/3: largura final par (simétrica) e altura com o chão preservado
const OW = Math.floor(CW * 4 / 3 / 2) * 2, OH = Math.floor(CH * 4 / 3);
const OX = (CW * 4 - OW * 3) / 2, OY = CH * 4 - OH * 3; // corte: metade de cada lado; em cima (o chão fica)

/** Prioridade no voto: detalhes finos ganham empates e precisam de menos pixels para sobreviver. */
const PRIO = { L: 2.2, t: 2.2, T: 2.2, w: 2.2, r: 1.8, k: 1.4, d: 1.3, S: 1.3, g: 1.2, G: 1.2, D: 1.2, E: 1.2, '.': 0.9 };

function scale2x(g, w, h) {
  const o = Array.from({ length: h * 2 }, () => new Array(w * 2));
  const at = (x, y) => g[Math.min(h - 1, Math.max(0, y))][Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const B = at(x, y - 1), D = at(x - 1, y), E = at(x, y), F = at(x + 1, y), H = at(x, y + 1);
    let e0 = E, e1 = E, e2 = E, e3 = E;
    if (B !== H && D !== F) {
      if (D === B) e0 = D;
      if (B === F) e1 = F;
      if (D === H) e2 = D;
      if (H === F) e3 = F;
    }
    o[y * 2][x * 2] = e0; o[y * 2][x * 2 + 1] = e1; o[y * 2 + 1][x * 2] = e2; o[y * 2 + 1][x * 2 + 1] = e3;
  }
  return o;
}
function down3(g) {
  return Array.from({ length: OH }, (_, y) => Array.from({ length: OW }, (_, x) => {
    const n = {};
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const ch = g[OY + y * 3 + j][OX + x * 3 + i];
      n[ch] = (n[ch] || 0) + (PRIO[ch] || 1) * (i === 1 && j === 1 ? 1.5 : 1);
    }
    let best = '.', bv = -1;
    for (const [ch, v] of Object.entries(n)) if (v > bv) { bv = v; best = ch; }
    return best;
  }));
}
const up = (cell) => down3(scale2x(scale2x(cell, CW, CH), CW * 2, CH * 2));

function sheet(file, toTok, fromTok, cells) {
  const im = readPng(file);
  const out = new Uint8Array(OW * cells * OH * 4);
  for (let c = 0; c < cells; c++) {
    const cell = Array.from({ length: CH }, (_, y) => Array.from({ length: CW }, (_, x) => { const i = ((y * im.w) + c * CW + x) * 4; return toTok(im.px, i); }));
    up(cell).forEach((row, y) => row.forEach((ch, x) => { const rgba = fromTok(ch); if (rgba) out.set(rgba, ((y * OW * cells) + c * OW + x) * 4); }));
  }
  return out;
}
const keys = Object.entries(man.cores).map(([ch, c]) => [ch, c.rgb]);
const tok = (px, i) => {
  if (px[i + 3] < 128) return '.';
  let best = '.', bd = 1e9;
  for (const [ch, [r, g, b]] of keys) { const d = (px[i] - r) ** 2 + (px[i + 1] - g) ** 2 + (px[i + 2] - b) ** 2; if (d < bd) { bd = d; best = ch; } }
  return best;
};
const rgbOf = Object.fromEntries(keys.map(([ch, c]) => [ch, [...c, 255]]));
fs.mkdirSync(DD, { recursive: true });
writePng(path.join(DD, 'fatias.png'), OW * (N + 1), OH, sheet(path.join(SD, 'fatias.png'), tok, ch => rgbOf[ch], N + 1));
for (const pt of man.pinturas || []) {
  const f = path.join(SD, pt.arquivo);
  if (fs.existsSync(f)) writePng(path.join(DD, pt.arquivo), OW * (N + 1), OH, sheet(f, (px, i) => px[i + 3] >= 128 ? 'x' : '.', ch => ch === 'x' ? [255, 255, 255, 255] : null, N + 1));
}
const nm = { ...man, id: dst, largura: OW, altura: OH, ordem: man.ordem.replace(`${CW}x${CH}`, `${OW}x${OH}`), origem: `ampliado de ${src} (${CW}x${CH}) por tools/car-upscale.mjs; pode ser retocado à mão` };
fs.writeFileSync(path.join(DD, 'carro.json'), JSON.stringify(nm, null, 2) + '\n');
console.log(`${src} ${CW}x${CH} -> ${dst} ${OW}x${OH} (${N} fatias + rodas)`);
