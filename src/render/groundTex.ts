// Textura leve do chão e do asfalto, presa ao mundo (acompanha a perspectiva e não desliza na tela).
// Cada linha da tela sabe a sua distância (pela escala da linha); o chão é dividido em células no mundo (largura em
// larguras de pista × comprimento em metros), e cada célula pode ter um detalhe pequeno: tufo de grama, ondulação ou
// pedrinha na areia, pedras na terra e na brita, granulado, remendos e emendas no asfalto, marcas de freada antes das
// curvas fortes. Longe da câmera (células com menos de ~3 px), nada é desenhado: evita o "chuvisco" no horizonte.
// As cores saem da cor da própria linha (sombra, postes acesos e horário já aplicados), um pouco mais clara ou escura.
import { ST } from "../core/state";
import type { Segment } from "../core/types";
import { mixHex } from "./palette";

const hash = (a: number, b: number) => {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return (h ^ h >>> 16) >>> 0;
};
// cores derivadas (mais clara / mais escura) guardadas por cor base
const SH = new Map<string, string>();
function tone(c: string, k: number) {
  const key = c + k;
  let v = SH.get(key);
  if (!v) {
    v = k > 0 ? mixHex(c, '#ffffff', k) : mixHex(c, '#000000', -k);
    if (SH.size > 2000) SH.clear();
    SH.set(key, v);
  }
  return v;
}
export type Terrain = 'grass' | 'sand' | 'dirt' | 'gravel';
interface Spec { cell: number; cz: number; feats: [number, number, number, number, number][] }
// detalhes por terreno: [chance em 1000, largura (larguras de pista), comprimento (fração da célula), tom (+ claro / − escuro), deslocamento do tom em linhas alternadas]
const SPEC: Record<Terrain | 'road', Spec> = {
  grass: { cell: 0.2, cz: 0.9, feats: [[300, 0.06, 0.42, -0.2, 0], [70, 0.03, 0.25, 0.16, 0]] },
  sand: { cell: 0.45, cz: 1.4, feats: [[230, 0.34, 0.12, 0.14, 0], [150, 0.28, 0.1, -0.12, 0], [70, 0.035, 0.2, -0.28, 0]] },
  dirt: { cell: 0.24, cz: 1.0, feats: [[240, 0.04, 0.28, -0.26, 0], [130, 0.035, 0.22, 0.2, 0], [70, 0.22, 0.08, -0.14, 0]] },
  gravel: { cell: 0.11, cz: 0.5, feats: [[380, 0.035, 0.4, -0.22, 0], [260, 0.03, 0.35, 0.2, 0]] },
  road: { cell: 0.13, cz: 0.6, feats: [[150, 0.025, 0.32, -0.14, 0], [90, 0.02, 0.26, 0.1, 0]] }
};
/** distância no mundo (unidades) do ponto de chão desenhado na linha com escala sc, para o segmento s */
export function rowZ(s: Segment, sc: number) {
  return s.p1.world.z + (ST.CAM_DEPTH / sc - s.p1.camera.z);
}
/** detalhes de um terreno numa faixa [xa, xb) da linha y; x = centro da pista, wb = meia largura de pista na linha */
export function terrainRow(kind: Terrain | 'road', y: number, x: number, wb: number, xa: number, xb: number, z: number, base: string) {
  const sp = SPEC[kind],
    cpx = sp.cell * wb;
  if (cpx < 3 || xb <= xa) return;
  const zm = z / 200, // metros
    zc = Math.floor(zm / sp.cz),
    zf = zm / sp.cz - zc,
    g = ST.ctx,
    k0 = Math.floor((xa - x) / cpx) - 1,
    k1 = Math.ceil((xb - x) / cpx) + 1,
    salt = kind.length * 7919;
  for (let k = k0; k <= k1; k++) {
    const h = hash(k + salt, zc);
    let acc = 0;
    const r = h % 1000;
    for (const [ch, fw, fl, tk] of sp.feats) {
      acc += ch;
      if (r >= acc) continue;
      // posição dentro da célula e trecho de comprimento em que o detalhe aparece
      const fx = ((h >>> 10) & 1023) / 1023,
        f0 = ((h >>> 20) & 255) / 255 * (1 - fl);
      if (zf < f0 || zf > f0 + fl) break;
      const cx = x + (k + fx) * cpx,
        half = Math.max(0.5, fw * wb / 2),
        a = Math.max(xa, Math.round(cx - half)),
        b = Math.min(xb, Math.round(cx + half));
      if (b > a) {
        g.fillStyle = tone(base, tk);
        g.fillRect(a, y, b - a, 1);
      }
      break;
    }
  }
}
/** asfalto: granulado + emendas transversais (a cada 40 m) + remendos + marcas de freada antes das curvas fortes */
export function roadRow(s: Segment, y: number, x: number, w: number, wb: number, z: number, cL: string, cR: string) {
  const a = Math.round(x - w), b = Math.round(x + w), xc = Math.round(x);
  if (wb < 14) return;
  const zm = z / 200, g = ST.ctx;
  // emenda transversal: linha fina um tom abaixo
  if ((zm % 40) < 0.12) {
    g.fillStyle = tone(cL, -0.12);
    g.fillRect(a, y, b - a, 1);
    return;
  }
  // remendo: retângulo um pouco mais escuro (estável por trecho de 9 m e faixa da pista)
  const pz = Math.floor(zm / 9), ph = hash(pz, 77);
  if (ph % 7 === 0) {
    const lane = ((ph >>> 8) % 3) - 1, f = zm / 9 - pz, f0 = ((ph >>> 12) & 255) / 255 * 0.5;
    if (f > f0 && f < f0 + 0.35) {
      const pa = Math.round(x + (lane * 0.6 - 0.22) * wb), pb = Math.round(x + (lane * 0.6 + 0.22) * wb);
      g.fillStyle = tone(lane < 0 ? cL : cR, -0.06);
      g.fillRect(Math.max(a, pa), y, Math.min(b, pb) - Math.max(a, pa), 1);
    }
  }
  // marcas de freada: dois pares de traços nas posições das rodas
  if (s.skid) {
    const sk = s.skid, k = tone(cL, -0.22);
    g.fillStyle = k;
    for (const o of [sk - 0.13, sk + 0.13]) {
      const sx = Math.round(x + o * wb), ww = Math.max(1, Math.round(wb * 0.035));
      if (sx > a && sx < b) g.fillRect(sx, y, ww, 1);
    }
  }
  terrainRow('road', y, x, wb, a, xc, z, cL);
  terrainRow('road', y, x, wb, xc, b, z + 37, cR);
}
