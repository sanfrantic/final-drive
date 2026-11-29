// Converte as fatias desenhadas (art/carros/<id>/fatias.png + carro.json) em dados do jogo (src/data/cars/<id>.ts).
// Uso: npm run carros            (todos os carros de art/carros)
//      npm run carros -- <id>    (só um)
// O PNG usa só as cores-chave listadas em carro.json > cores; cada cor vira uma letra que o jogo troca pela cor
// do carro (carroceria, detalhe) ou por uma cor fixa da paleta (vidro, pneu, lanterna...). Transparente = vazio.
import fs from 'node:fs';
import path from 'node:path';
import { readPng } from './png.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

function convert(id) {
  const dir = path.join(ROOT, 'art', 'carros', id);
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'carro.json'), 'utf8'));
  const { w, h, px } = readPng(path.join(dir, 'fatias.png'));
  const CW = man.largura, CH = man.altura, N = man.fatias;
  if (w < CW * (N + 1) || h < CH) throw new Error(`${id}: fatias.png precisa de ${N + 1} células de ${CW}x${CH} lado a lado`);
  const keys = Object.entries(man.cores).map(([ch, c]) => [ch, c.rgb]);
  const warn = new Map();
  const tokenAt = (x, y) => {
    const i = (y * w + x) * 4;
    if (px[i + 3] < 128) return '.';
    let best = '.', bd = 1e9;
    for (const [ch, [r, g, b]] of keys) {
      const d = (px[i] - r) ** 2 + (px[i + 1] - g) ** 2 + (px[i + 2] - b) ** 2;
      if (d < bd) { bd = d; best = ch; }
    }
    if (bd > 0) { const k = `${px[i]},${px[i + 1]},${px[i + 2]}`; warn.set(k, (warn.get(k) || 0) + 1); }
    return best;
  };
  const cell = c => Array.from({ length: CH }, (_, y) => Array.from({ length: CW }, (_, x) => tokenAt(c * CW + x, y)).join(''));
  const slices = Array.from({ length: N }, (_, c) => cell(c)), wheels = cell(N);
  // luzes de freio: retângulos em volta das lanternas da fatia traseira (um por lado)
  const brake = [];
  for (const [x0, x1] of [[0, CW / 2], [CW / 2, CW]]) {
    let a = 1e9, b = -1, t = 1e9, u = -1;
    slices[0].forEach((row, y) => { for (let x = x0; x < x1; x++) if (row[x] === 't' || row[x] === 'T') { a = Math.min(a, x); b = Math.max(b, x); t = Math.min(t, y); u = Math.max(u, y); } });
    if (b >= 0) brake.push([a, t, b - a + 1, u - t + 1]);
  }
  // escapamentos: centro dos pixels cromados de cada metade da fatia traseira (de onde sai o fogo do nitro)
  const exhaust = [];
  for (const [x0, x1] of [[0, CW / 2], [CW / 2, CW]]) {
    let n = 0, sx = 0, sy = 0;
    slices[0].forEach((row, y) => { for (let x = x0; x < x1; x++) if (row[x] === 'r') { n++; sx += x; sy += y; } });
    if (n) exhaust.push([Math.round(sx / n), Math.round(sy / n)]);
  }
  // pinturas (liveries): máscaras brancas no mesmo layout; 'x' = pixel da carroceria que vai para a cor de detalhes
  const liveries = (man.pinturas || []).map(pt => {
    const f = path.join(dir, pt.arquivo);
    if (!fs.existsSync(f)) { console.warn(`  aviso: ${pt.arquivo} não encontrado`); return null; }
    const im = readPng(f);
    const cellM = c => Array.from({ length: CH }, (_, y) => Array.from({ length: CW }, (_, x) => im.px[((y * im.w) + c * CW + x) * 4 + 3] >= 128 ? 'x' : '.').join(''));
    // compactado: cada linha vira as corridas alternadas de '.' e 'x' ("12,5,30" = 12 vazios, 5 marcados, 30 vazios)
    const rle = (row) => { const out = []; let cur = '.', n = 0; for (const ch of row) { if (ch === cur) n++; else { out.push(n); cur = ch; n = 1; } } out.push(n); return out.join(','); };
    return { id: pt.id, name: pt.nome, masks: Array.from({ length: N }, (_, c) => cellM(c).map(rle)) };
  }).filter(Boolean);
  const name = id.replace(/[^a-z0-9]/gi, '_').toUpperCase();
  const out = `// GERADO por tools/car-sheet.mjs a partir de art/carros/${id}/ (não editar à mão: edite o PNG e rode "npm run carros")
import type { CarModel } from "../../render/carModels";
export const ${name}: CarModel = {
  id: ${JSON.stringify(id)},
  name: ${JSON.stringify(man.nome)},
  w: ${CW}, h: ${CH},
  wheelR: ${man.rodaTraseira}, wheelF: ${man.rodaDianteira},
  brake: ${JSON.stringify(brake)},
  exhaust: ${JSON.stringify(exhaust)},
  slices: [
${slices.map((s, i) => `    // ${i}${i === 0 ? ' (traseira)' : i === N - 1 ? ' (bico)' : ''}\n    [\n${s.map(r => '      ' + JSON.stringify(r)).join(',\n')}\n    ]`).join(',\n')}
  ],
  wheels: [
${wheels.map(r => '    ' + JSON.stringify(r)).join(',\n')}
  ],
  liveries: [
${liveries.map(l => `    {\n      id: ${JSON.stringify(l.id)}, name: ${JSON.stringify(l.name)},\n      masks: [\n${l.masks.map(s => '        [' + s.map(r => JSON.stringify(r)).join(', ') + ']').join(',\n')}\n      ]\n    }`).join(',\n')}
  ]
};
`;
  fs.mkdirSync(path.join(ROOT, 'src', 'data', 'cars'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'src', 'data', 'cars', id + '.ts'), out);
  console.log(`${id}: ${N} fatias + rodas -> src/data/cars/${id}.ts`);
  for (const [k, n] of warn) console.warn(`  aviso: cor ${k} fora da paleta-chave (${n} px), trocada pela mais próxima`);
}

const only = process.argv[2];
const ids = only ? [only] : fs.readdirSync(path.join(ROOT, 'art', 'carros')).filter(d => fs.existsSync(path.join(ROOT, 'art', 'carros', d, 'carro.json')));
for (const id of ids) convert(id);
