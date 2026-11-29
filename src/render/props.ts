// Objetos da beira da pista no estilo do guia: volume por tons (luz de cima à esquerda), sem contorno, borda um tom
// mais escura e sombra em xadrez no chão. Desenhados em resolução maior que os antigos para o detalhe aparecer de perto.
// As cores saem da paleta (P), então a paleta indexada continua trocando o horário sem redesenhar.
import { P, mixHex } from "./palette";
import { R, mk } from "./sprites";
import { rng } from "../core/util";

const L = (() => { const v = [-0.5, -0.7, 0.5], n = Math.hypot(...v); return v.map(x => x / n); })();
const px = (g: CanvasRenderingContext2D, c: string, x: number, y: number) => R(g, c, x, y, 1, 1);
/** escolhe o tom pela luz, com xadrez perto dos limites (transição sem faixa dura) */
function toneOf(lam: number, x: number, y: number, tones: string[], cuts: number[]) {
  const d = (x + y) % 2;
  for (let i = 0; i < cuts.length; i++) if (lam > cuts[i] || lam > cuts[i] - 0.06 && d) return tones[i];
  return tones[tones.length - 1];
}
/** sombra em xadrez no chão (elipse achatada na base) */
export function groundShadow(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const u = (x - cx) / rx, v = (y - cy) / ry;
    if (u * u + v * v < 1 && (x + y) % 2 === 0) px(g, P.black, x, y);
  }
}
/**
 * Massa de folhas: várias bolas de folhagem iluminadas como esferas; a borda de cada bola fica um tom abaixo
 * e o miolo ganha pontinhos de textura. tones: do mais claro ao mais escuro.
 */
function foliage(g: CanvasRenderingContext2D, blobs: [number, number, number][], tones: string[], seed: number) {
  const r = rng(seed);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [bx, by, br] of blobs) { x0 = Math.min(x0, bx - br); x1 = Math.max(x1, bx + br); y0 = Math.min(y0, by - br); y1 = Math.max(y1, by + br); }
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
    let best = -1, lam = 0;
    for (const [bx, by, br] of blobs) {
      const u = (x - bx) / br, v = (y - by) / br, w = 1 - u * u - v * v;
      // a bola desenhada por último fica na frente: usa a primeira (de trás para a frente) que cobre o pixel
      if (w > 0) { best = w; lam = u * L[0] + v * L[1] + Math.sqrt(w) * L[2]; }
    }
    if (best < 0) continue;
    // borda irregular: alguns pixels da beirada somem
    if (best < 0.08 && r() < 0.45) continue;
    let k = toneOf(lam, x, y, tones, [0.78, 0.5, 0.2]);
    if (best < 0.14) k = tones[Math.min(tones.length - 1, tones.indexOf(k) + 1)];
    // textura de folhas: pontos claros no lado da luz e escuros no da sombra
    const h = (x * 73 + y * 151 + seed) % 11;
    if (h === 0 && lam > 0.3) k = tones[0];
    else if (h === 5 && lam < 0.6) k = tones[tones.length - 1];
    px(g, k, x, y);
  }
}

/** Árvore de copa larga: tronco com lado iluminado, galhos aparecendo entre as massas de folhas. */
export function treeImg() {
  const W = 56, H = 88;
  return mk(W, H, g => {
    groundShadow(g, 28, 85, 18, 3);
    const tL = P.trunk, tD = P.trunkD;
    for (let y = 46; y < 86; y++) {
      const hw = 3 + (y > 80 ? 1 : 0);
      R(g, tL, 28 - hw, y, hw, 1);
      R(g, tD, 28, y, hw, 1);
      if (y % 5 === 0) px(g, tD, 27, y);
    }
    // galhos
    for (let i = 0; i < 9; i++) { R(g, tD, 22 + i, 50 - i, 2, 1); R(g, tD, 31 + i, 47 - i * 0.8 | 0, 2, 1); }
    const tones = [P.leaf3, P.leaf2, P.leaf1, P.leaf0];
    foliage(g, [[16, 40, 11], [40, 40, 11], [28, 44, 10], [12, 28, 11], [44, 28, 11], [22, 20, 13], [36, 20, 12], [28, 12, 11], [28, 30, 13]], tones, 3);
  });
}
/** Pinheiro: camadas de galhos em degraus, claras à esquerda e escuras embaixo de cada camada. */
export function pineImg() {
  const W = 48, H = 96;
  return mk(W, H, g => {
    groundShadow(g, 24, 93, 14, 3);
    for (let y = 78; y < 94; y++) { R(g, P.trunk, 22, y, 2, 1); R(g, P.trunkD, 24, y, 2, 1); }
    const tones = [P.leaf2, P.leaf1, P.leaf0, mixHex(P.leaf0, P.black, 0.3)];
    const tiers = 7;
    for (let t = 0; t < tiers; t++) {
      const top = 2 + t * 10, h = 16 + t * 0.6, maxHw = 5 + t * 2.6;
      for (let k = 0; k < h; k++) {
        const y = Math.round(top + k), f = k / h, hw = Math.round(maxHw * Math.pow(f, 0.8));
        for (let x = 24 - hw; x <= 24 + hw; x++) {
          // ponta dos galhos irregular
          if (Math.abs(x - 24) === hw && (x * 7 + y) % 3 === 0) continue;
          const u = (x - 24) / Math.max(1, maxHw), lam = -u * 0.7 + (1 - f) * 0.5 + 0.25;
          let c = toneOf(lam, x, y, tones, [0.75, 0.45, 0.15]);
          if (f > 0.85) c = tones[3]; // base da camada na sombra
          px(g, c, x, y);
        }
      }
    }
  });
}
/** Coqueiro: tronco curvo com anéis e folhas em arco, claras em cima e escuras na ponta. */
export function palmImg() {
  const W = 64, H = 104;
  return mk(W, H, g => {
    groundShadow(g, 30, 101, 14, 3);
    let tx = 0;
    for (let y = 26; y < 102; y++) {
      tx = Math.round(28 + Math.sin((102 - y) / 76 * 1.7) * 9);
      const ring = y % 5 === 0;
      R(g, ring ? P.trunkD : P.trunk, tx, y, 2, 1);
      R(g, ring ? mixHex(P.trunkD, P.black, 0.3) : P.trunkD, tx + 2, y, 3, 1);
    }
    const cx = 38, cy = 26;
    const fronds: [number, number, number][] = [[-1, -0.15, 24], [-1, 0.3, 22], [1, -0.2, 22], [1, 0.35, 21], [-0.45, -1, 14], [0.5, -0.95, 14], [-0.1, 0.9, 13], [0.7, 0.75, 16], [-0.75, 0.75, 16]];
    // folhas de trás primeiro (as que caem), depois as de cima
    fronds.sort((a, b) => b[1] - a[1]);
    for (const [dx0, dy0, len] of fronds) {
      const n = Math.hypot(dx0, dy0), dx = dx0 / n, dy = dy0 / n;
      for (let i = 0; i < len; i++) {
        const sag = (i * i) / (len * 1.7);
        const x = cx + dx * i, y = cy + dy * i + sag;
        const lw = Math.max(1, Math.round(4.5 * (1 - i / len) + 0.5));
        // folíolos dos dois lados da nervura, caindo um pouco
        for (const side of [-1, 1]) for (let k = 1; k <= lw; k++) {
          const lx = Math.round(x - dy * side * k * 0.8), ly = Math.round(y + dx * side * k * 0.8 + k * 0.6);
          const upper = side * dx > 0 === dy < 0.3;
          px(g, upper ? (k < 2 ? P.leaf3 : P.leaf2) : (k < 2 ? P.leaf1 : P.leaf0), lx, ly);
        }
        px(g, i < len * 0.5 ? P.leaf2 : P.leaf1, Math.round(x), Math.round(y));
      }
    }
    R(g, P.trunkD, cx - 3, cy - 1, 6, 4);
    R(g, mixHex(P.trunk, P.gold, 0.4), cx - 2, cy + 1, 2, 2); // cocos
  });
}
/** Arbusto: aglomerado baixo de bolinhas de folhas. */
export function bushImg() {
  return mk(48, 24, g => {
    groundShadow(g, 24, 22, 22, 2);
    foliage(g, [[10, 16, 7], [38, 16, 7], [18, 13, 9], [31, 13, 9], [24, 10, 8]], [P.leaf3, P.leaf2, P.leaf1, P.leaf0], 7);
  });
}
/** Pedra: facetas planas com luz de cima à esquerda, rachaduras e base escura. */
export function rockImg() {
  const W = 40, H = 28;
  return mk(W, H, g => {
    groundShadow(g, 20, 25, 19, 3);
    const pts = [[3, 25], [6, 12], [13, 5], [24, 3], [33, 8], [38, 18], [36, 25]];
    const inside = (x: number, y: number) => {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    // facetas: regiões por "aresta" interna; cada uma com a sua normal
    const faces: [number, number, number, number][] = [[14, 9, -0.7, -0.6], [27, 9, 0.1, -0.9], [11, 18, -0.9, 0.1], [24, 17, 0.2, -0.2], [33, 19, 0.85, 0.2], [20, 23, 0, 0.9]];
    const tones = [P.rockL, P.rock, P.rockD, mixHex(P.rockD, P.black, 0.35)];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      let best = 1e9, nx = 0, ny = 0;
      for (const [fx, fy, a, b] of faces) { const d = (x - fx) ** 2 + (y - fy) ** 2; if (d < best) { best = d; nx = a; ny = b; } }
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lam = nx * L[0] + ny * L[1] + nz * L[2];
      let c = toneOf(lam, x, y, tones, [0.7, 0.35, 0]);
      if (!inside(x + 1.5, y + 0.5) || !inside(x + 0.5, y + 1.5)) c = tones[Math.min(3, tones.indexOf(c) + 1)];
      if ((x * 31 + y * 17) % 53 === 0 && c === tones[1]) c = tones[2];
      px(g, c, x, y);
    }
  });
}
/** Cacto (saguaro): gomos verticais claros e escuros, braços curvados. */
export function cactusImg() {
  return mk(32, 56, g => {
    groundShadow(g, 16, 54, 10, 2);
    const tones = [P.leaf2, P.leaf1, P.leaf0, mixHex(P.leaf0, P.black, 0.3)];
    const col = (x0: number, y0: number, y1: number, hw: number) => {
      for (let y = y0; y < y1; y++) {
        const cap = y - y0 < hw ? Math.round(Math.sqrt(hw * hw - (hw - (y - y0)) ** 2)) : hw;
        for (let x = -cap; x <= cap; x++) {
          const u = x / Math.max(1, hw), lam = -u * 0.8 + 0.35;
          let c = toneOf(lam, x0 + x, y, tones, [0.75, 0.4, 0]);
          if ((x + hw) % 3 === 0 && Math.abs(x) < cap) c = tones[Math.min(3, tones.indexOf(c) + 1)]; // gomos
          px(g, c, x0 + x, y);
        }
      }
    };
    col(16, 4, 54, 4);
    col(6, 16, 34, 3); R(g, tones[1], 6, 32, 8, 4); R(g, tones[2], 6, 35, 8, 1);
    col(26, 10, 30, 3); R(g, tones[2], 19, 28, 8, 4); R(g, tones[3], 19, 31, 8, 1);
  });
}
/** Baliza: branca com faixa vermelha, lado direito na sombra e base escura. */
export function postImg() {
  return mk(6, 20, g => {
    R(g, P.white, 0, 0, 4, 20);
    R(g, P.rockL, 4, 0, 2, 20);
    R(g, P.rumR, 0, 3, 4, 4);
    R(g, mixHex(P.rumR, P.black, 0.3), 4, 3, 2, 4);
    R(g, P.white, 0, 0, 6, 1);
    R(g, P.rockD, 0, 18, 6, 2);
  });
}
/**
 * Copa do túnel de árvores (textura 192×48 desenhada linha a linha por baixo da pista): manchas de folhas em 4 tons,
 * com buracos transparentes onde aparece o céu. Ruído suave de duas escalas, repetindo nas bordas.
 */
export function canopyImg() {
  const W = 192, H = 48, r = rng(91);
  const g1: number[] = [], g2: number[] = [];
  const G1W = 24, G1H = 12, G2W = 48, G2H = 24;
  for (let i = 0; i < G1W * G1H; i++) g1.push(r());
  for (let i = 0; i < G2W * G2H; i++) g2.push(r());
  const smooth = (gr: number[], gw: number, gh: number, u: number, v: number) => {
    const x = u * gw, y = v * gh, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const at = (i: number, j: number) => gr[((j % gh + gh) % gh) * gw + ((i % gw + gw) % gw)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
  };
  const tones = [P.leaf2, P.leaf1, P.leaf0, mixHex(P.leaf0, P.black, 0.35)];
  return mk(W, H, g => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = smooth(g1, G1W, G1H, x / W, y / H) * 0.65 + smooth(g2, G2W, G2H, x / W, y / H) * 0.35;
      if (n < 0.34 || n < 0.37 && (x + y) % 2) continue; // céu entre as folhas
      // por baixo, a copa é escura; as bordas dos buracos pegam luz
      const lam = n < 0.42 ? 0.9 : n < 0.52 ? 0.6 : n < 0.64 ? 0.35 : 0.1;
      let c = lam > 0.8 ? tones[0] : lam > 0.5 ? tones[1] : lam > 0.3 ? tones[2] : tones[3];
      const h = (x * 73 + y * 151) % 13;
      if (h === 0) c = tones[Math.max(0, tones.indexOf(c) - 1)];
      else if (h === 6) c = tones[Math.min(3, tones.indexOf(c) + 1)];
      px(g, c, x, y);
    }
  });
}
/** Borrifo na base da cascata: nuvem de gotas em xadrez (espuma, água clara), mais densa embaixo e no meio. */
export function sprayImg() {
  const W = 64, H = 40, r = rng(17);
  const lt = mixHex(P.water, P.foam, 0.5);
  return mk(W, H, g => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x - W / 2) / (W / 2), v = (H - y) / H; // v: 0 = chão, 1 = topo
      const dens = (1 - u * u) * (1 - v) * 1.4 - 0.25;
      if (dens <= 0) continue;
      const rr = r();
      if (rr > dens) continue;
      if ((x + y) % 2 && dens < 0.6) continue; // xadrez nas bordas da nuvem
      px(g, rr < dens * 0.5 ? P.foam : lt, x, y);
    }
  });
}
