// Carro em polígonos chapados (estilo Super FX / Stunt Race FX) para a tela de acerto.
// Um único modelo serve para qualquer ângulo: de lado, 3/4 de frente, e para a saída da tela.
// Os polígonos são preenchidos por linhas de pixel (sem suavização), com 4 tons por material.
import { ST } from "../core/state";
import { mixHex } from "./palette";

export type CarPart = 'body' | 'aero' | 'engine' | 'nitro' | 'paint2' | 'wheel' | 'glass' | 'misc';
type Mat = 'body' | 'body2' | 'glass' | 'black' | 'tire' | 'rim' | 'light' | 'tail' | 'metal' | 'flame';
type V3 = [number, number, number];
interface Decal { pts: V3[]; mat: Mat; part: CarPart; flat?: boolean; onlyHi?: boolean }
/** grp: faces da mesma peça convexa (ordenadas juntas); wheel: roda do lado de cá vai na frente da carroceria */
interface Face { pts: V3[]; mat: Mat; part: CarPart; c: V3; decals: Decal[]; flat?: boolean; onlyHi?: boolean; grp: number; wheel?: boolean }

// ---------- modelo (x = frente, y = cima, z = lado; 1 unidade ≈ 1 m) ----------
const W = 0.95;                 // meia largura da carroceria
const WHEELS: [number, number][] = [[1.38, 1], [1.38, -1], [-1.36, 1], [-1.36, -1]];
const WR = 0.34, WY = 0.34;     // raio e altura do centro das rodas
// perfil da parte de baixo, do bico para trás pelo alto e de volta por baixo
const BODY: [number, number][] = [[2.22, 0.36], [2.08, 0.56], [1.0, 0.74], [-0.95, 0.8], [-2.02, 0.82], [-2.22, 0.7], [-2.22, 0.3], [-2.1, 0.2], [2.12, 0.2]];
// cabine: [x, y, meia largura]
const CAB: [number, number, number][] = [[0.98, 0.74, 0.8], [0.12, 1.13, 0.6], [-0.58, 1.13, 0.6], [-1.12, 0.79, 0.8]];

let MODEL: Face[] | null = null;
const centroid = (pts: V3[]): V3 => { const c: V3 = [0, 0, 0]; for (const p of pts) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return [c[0] / pts.length, c[1] / pts.length, c[2] / pts.length]; };
const inset = (pts: V3[], k: number): V3[] => { const c = centroid(pts); return pts.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, c[2] + (p[2] - c[2]) * k] as V3); };
/** quadrilátero dentro de uma faixa do perfil: u ao longo do segmento (0..1), z de z0 a z1 */
const stripQuad = (a: [number, number], b: [number, number], u0: number, u1: number, z0: number, z1: number, lift = 0.004): V3[] => {
  const P = (u: number, z: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + lift, z];
  return [P(u0, z0), P(u1, z0), P(u1, z1), P(u0, z1)];
};
function build(): Face[] {
  const F: Face[] = [];
  let grp = 0;
  const add = (pts: V3[], mat: Mat, part: CarPart, c: V3, decals: Decal[] = [], extra: Partial<Face> = {}) => F.push({ pts, mat, part, c, decals, grp, ...extra });
  // --- carroceria (perfil extrudado) ---
  const bc: V3 = [0, 0.5, 0];
  for (const sd of [-1, 1]) {
    const z = sd * W, zz = sd * (W + 0.004);
    const dec: Decal[] = [];
    // faixa lateral na cor secundária
    dec.push({ pts: [[2.0, 0.5, zz], [-2.15, 0.5, zz], [-2.15, 0.44, zz], [2.04, 0.44, zz]], mat: 'body2', part: 'paint2' });
    // entrada de ar do motor (central traseiro)
    dec.push({ pts: [[-0.52, 0.66, zz], [-1.14, 0.66, zz], [-1.14, 0.52, zz], [-0.7, 0.52, zz]], mat: 'black', part: 'engine' });
    // caixas de roda
    for (const [wx] of WHEELS.filter(w => w[1] === 1)) {
      const arc: V3[] = [];
      for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; arc.push([wx + Math.cos(a) * 0.43, WY + Math.sin(a) * 0.43, zz]); }
      arc.push([wx - 0.43, 0.19, zz], [wx + 0.43, 0.19, zz]);
      dec.push({ pts: arc, mat: 'black', part: 'misc', flat: true });
    }
    add(BODY.map(([x, y]) => [x, y, z] as V3), 'body', 'body', bc, dec);
  }
  for (let i = 0; i < BODY.length; i++) {
    const a = BODY[i], b = BODY[(i + 1) % BODY.length];
    const pts: V3[] = [[a[0], a[1], -W], [b[0], b[1], -W], [b[0], b[1], W], [a[0], a[1], W]];
    const dec: Decal[] = [];
    let mat: Mat = 'body';
    if (i === 0) for (const sd of [-1, 1]) dec.push({ pts: stripQuad(a, b, 0.2, 0.85, sd * 0.52, sd * 0.86), mat: 'light', part: 'misc' }); // faróis
    if (i === 1 || i === 3) dec.push({ pts: stripQuad(a, b, i === 1 ? 0 : 0, 1, -0.17, 0.17), mat: 'body2', part: 'paint2' }); // faixa central
    if (i === 3) for (let k = 0; k < 4; k++) dec.push({ pts: stripQuad(a, b, 0.3 + k * 0.12, 0.36 + k * 0.12, -0.55, 0.55, 0.008), mat: 'black', part: 'engine' }); // grelha do motor
    if (i === 5) for (const sd of [-1, 1]) dec.push({ pts: stripQuad(a, b, 0.15, 0.55, sd * 0.45, sd * 0.86, 0), mat: 'tail', part: 'misc' }); // lanternas
    if (i === 7 || i === 8) mat = 'black';
    add(pts, mat, 'body', bc, dec);
  }
  // --- cabine ---
  grp++;
  const cc: V3 = [-0.1, 0.9, 0];
  for (const sd of [-1, 1]) {
    const side = CAB.map(([x, y, w]) => [x, y, sd * w] as V3);
    add(side, 'body', 'body', cc, [{ pts: inset(side.map(p => [p[0], p[1], p[2] + sd * 0.004] as V3), 0.78), mat: 'glass', part: 'glass' }]);
  }
  for (let i = 0; i < CAB.length - 1; i++) {
    const a = CAB[i], b = CAB[i + 1];
    const pts: V3[] = [[a[0], a[1], -a[2]], [b[0], b[1], -b[2]], [b[0], b[1], b[2]], [a[0], a[1], a[2]]];
    const dec: Decal[] = i === 1 ? [{ pts: stripQuad([a[0], a[1]], [b[0], b[1]], 0, 1, -0.17, 0.17), mat: 'body2', part: 'paint2' }] : [{ pts: inset(pts.map(p => [p[0], p[1] + 0.004, p[2]] as V3), 0.86), mat: 'glass', part: 'glass' }];
    add(pts, 'body', 'body', cc, dec);
  }
  // --- caixas (asas, escapamentos) ---
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: Mat, part: CarPart, extra: Partial<Face> = {}) => {
    grp++;
    const c: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const q = (a: V3, b: V3, cc2: V3, d: V3) => add([a, b, cc2, d], mat, part, c, [], extra);
    q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    q([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]);
    q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
  };
  // aerofólio traseiro: suportes, plano e placas laterais
  for (const sd of [-1, 1]) box(-1.95, -1.82, 0.8, 1.17, sd * 0.5 - 0.04, sd * 0.5 + 0.04, 'metal', 'aero');
  box(-2.3, -1.72, 1.15, 1.23, -0.97, 0.97, 'body2', 'aero');
  for (const sd of [-1, 1]) box(-2.32, -1.7, 1.02, 1.3, sd * 0.97 - 0.02, sd * 0.97 + 0.02, 'body2', 'aero');
  // defletor dianteiro
  box(1.95, 2.34, 0.13, 0.2, -0.93, 0.93, 'black', 'aero');
  // escapamentos e chama do nitro (a chama só aparece em destaque e na saída da tela)
  for (const sd of [-1, 1]) {
    box(-2.34, -2.16, 0.28, 0.38, sd * 0.32 - 0.06, sd * 0.32 + 0.06, 'metal', 'nitro');
    box(-2.85, -2.34, 0.3, 0.36, sd * 0.32 - 0.04, sd * 0.32 + 0.04, 'flame', 'nitro', { onlyHi: true });
  }
  // --- rodas: face externa (pneu e roda) e banda de rodagem ---
  const N = 12;
  for (const [wx, sd] of WHEELS) {
    grp++;
    const zo = sd * (W + 0.04), zi = sd * (W - 0.2);
    const ring = (r: number, z: number) => Array.from({ length: N }, (_, i) => { const a = 2 * Math.PI * i / N; return [wx + Math.cos(a) * r, WY + Math.sin(a) * r, z] as V3; });
    const c: V3 = [wx, WY, (zo + zi) / 2];
    const outer = ring(WR, zo), inner = ring(WR, zi);
    const rim = ring(WR * 0.6, zo + sd * 0.004), hub = ring(WR * 0.2, zo + sd * 0.008);
    add(outer, 'tire', 'wheel', c, [{ pts: rim, mat: 'rim', part: 'wheel' }, { pts: hub, mat: 'metal', part: 'wheel', flat: true }], { wheel: true });
    add(inner, 'tire', 'wheel', c, [], { wheel: true });
    for (let i = 0; i < N; i++) add([outer[i], outer[(i + 1) % N], inner[(i + 1) % N], inner[i]], 'tire', 'wheel', c, [], { wheel: true });
  }
  return F;
}

// ---------- desenho ----------
/** pal: paleta de onde saem as cores dos materiais (padrão: a do dia; os sprites da pista passam P, para entrar na
 *  paleta indexada). shadow: sombra no chão (padrão: sim). */
export interface CarView { cx: number; cy: number; scale: number; yaw: number; pitch: number; dist?: number; x?: number; hi?: CarPart | null; t?: number; flame?: boolean; colors: { c: string; cd: string; cl: string; s: string; sd: string }; pal?: Record<string, string>; shadow?: string | null; plain?: boolean }
type MatTones = [string, string, string, string];
function tones(base: string, light?: string, dark?: string): MatTones {
  return [light || mixHex(base, '#ffffff', 0.3), base, dark || mixHex(base, '#000000', 0.32), mixHex(dark || base, '#000000', dark ? 0.3 : 0.55)];
}
export function drawCar3D(g: CanvasRenderingContext2D, v: CarView) {
  if (!MODEL) MODEL = build();
  const D = v.dist || 14, f = D * v.scale;
  const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
  const off = v.x || 0;
  const P = v.pal || ST.P_DAY;
  const M: Record<Mat, MatTones> = v.pal ? {
    // cores só da paleta (os sprites da pista mudam com o horário)
    body: tones(v.colors.c, v.colors.cl, v.colors.cd),
    body2: tones(v.colors.s, undefined, v.colors.sd),
    glass: tones(P.glassD, P.glass, mixHex(P.glassD, P.black, 0.3)),
    black: [P.dark, P.dark, P.black, P.black],
    tire: [P.dark, P.black, P.black, P.black],
    rim: [P.rockL, P.rock, P.rockD, P.dark],
    light: [P.white, P.white, P.lamp, P.lamp],
    tail: [P.tailL, P.tail, P.tail, P.redD],
    metal: [P.rockL, P.rock, P.rockD, P.dark],
    flame: [P.white, P.glass, P.glassD, P.bluD]
  } : {
    body: tones(v.colors.c, v.colors.cl, v.colors.cd),
    body2: tones(v.colors.s, undefined, v.colors.sd),
    glass: tones(P.glassD, P.glass, mixHex(P.glassD, '#000000', 0.3)),
    black: tones('#26263a'),
    tire: tones('#1c1c28', '#3a3a4c', '#14141c'),
    rim: tones('#a8a8b8', '#e0e0e8', '#686878'),
    light: tones('#f0f0e0', '#ffffff', '#c8c8b8'),
    tail: tones('#e03030', '#ff6a50', '#9c1c28'),
    metal: tones('#8c8c96', '#c8c8d0', '#5c5c68'),
    flame: tones('#58c8ff', '#e8f8ff', '#3070f0')
  };
  const T = (p: V3): V3 => {
    const x = p[0] + off, y = p[1], z = p[2];
    const X = x * cy - z * sy, Z = x * sy + z * cy;
    const Y2 = y * cp + Z * sp, Z2 = Z * cp - y * sp;
    return [X, Y2, Z2];
  };
  const S = (q: V3): [number, number] => { const k = f / Math.max(0.5, q[2] + D); return [v.cx + q[0] * k, v.cy - q[1] * k]; };
  const L: V3 = norm([-0.45, 0.78, -0.5]);
  const pulse = v.hi ? 0.5 + 0.5 * Math.sin((v.t || 0) * 9) : 0;
  // sombra no chão
  if (v.shadow !== null) {
    const sh: V3[] = [[2.4, 0, -1.15], [2.4, 0, 1.15], [-2.4, 0, 1.15], [-2.4, 0, -1.15]].map(p => T(p as V3));
    fillPoly(g, sh.map(S), v.shadow || 'rgba(0,0,0,0.35)');
  }
  const list: { d: number; g: number; face: Face; tp: V3[]; n: V3 }[] = [];
  const gd = new Map<number, number>();
  for (const face of MODEL) {
    if (face.onlyHi && !(v.flame || v.hi === face.part)) continue;
    if (v.plain && face.part === 'aero') continue; // carro de rua: sem aerofólio nem defletor
    const tp = face.pts.map(T);
    let n = cross(sub(tp[1], tp[0]), sub(tp[2], tp[0]));
    if (len(n) < 1e-9) n = cross(sub(tp[2], tp[0]), sub(tp[3] || tp[1], tp[0]));
    n = norm(n);
    const tc = T(face.c), fc = centroid(tp);
    if (dot(n, sub(fc, tc)) < 0) n = [-n[0], -n[1], -n[2]];
    // visível se a normal aponta para a câmera (em (0,0,-D))
    if (dot(n, sub([0, 0, -D], fc)) <= 0) continue;
    list.push({ d: fc[2], g: face.grp, face, tp, n });
    if (!gd.has(face.grp)) gd.set(face.grp, tc[2]);
    // roda: se a face externa aparece, é a roda do lado de cá e vai depois da carroceria
    if (face.wheel && face.mat === 'tire' && face.decals.length) gd.set(face.grp, -50);
  }
  for (const it of list) if (it.face.wheel && gd.get(it.g)! > -50) gd.set(it.g, 50);
  list.sort((a, b) => (gd.get(b.g)! - gd.get(a.g)!) || (b.d - a.d));
  const hiEdges: [number, number][][] = [];
  for (const it of list) {
    const s = dot(it.n, L), lv = it.face.flat ? 1 : s > 0.55 ? 0 : s > 0.15 ? 1 : s > -0.25 ? 2 : 3;
    const hi = v.hi && it.face.part === v.hi;
    const col = (m: Mat, l: number, h: boolean) => h ? mixHex(M[m][l], '#fff4a0', 0.25 + 0.35 * pulse) : M[m][l];
    const sp2 = it.tp.map(S);
    fillPoly(g, sp2, col(it.face.mat, lv, !!hi));
    if (hi) hiEdges.push(sp2);
    for (const dcl of it.face.decals) {
      if (v.plain && dcl.part === 'paint2') continue;
      const dl = dcl.flat ? Math.min(lv, 2) : lv, dh = !!(v.hi && (dcl.part === v.hi || hi));
      const dsp = dcl.pts.map(p => S(T(p)));
      fillPoly(g, dsp, col(dcl.mat, dl, dh));
      if (v.hi && dcl.part === v.hi && !hi) hiEdges.push(dsp);
    }
  }
  // contorno da peça em destaque
  if (hiEdges.length) {
    g.fillStyle = pulse > 0.5 ? '#fff4a0' : '#f8d838';
    for (const e of hiEdges) for (let i = 0; i < e.length; i++) line(g, e[i], e[(i + 1) % e.length]);
  }
}
// ---------- utilidades ----------
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Polígono preenchido por linhas de pixel, amostrando o centro de cada pixel (bordas nítidas, sem fresta entre vizinhos). */
export function fillPoly(g: CanvasRenderingContext2D, pts: [number, number][], color: string) {
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const ya = Math.max(0, Math.ceil(y0 - 0.5)), yb = Math.min(g.canvas.height - 1, Math.floor(y1 - 0.5));
  if (yb < ya) return;
  g.fillStyle = color;
  const xs: number[] = [];
  for (let y = ya; y <= yb; y++) {
    const yc = y + 0.5;
    xs.length = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.ceil(xs[i] - 0.5), x1 = Math.floor(xs[i + 1] - 0.5);
      if (x1 >= x0) g.fillRect(x0, y, x1 - x0 + 1, 1);
    }
  }
}
function line(g: CanvasRenderingContext2D, a: [number, number], b: [number, number]) {
  let x0 = Math.round(a[0] - 0.5), y0 = Math.round(a[1] - 0.5);
  const x1 = Math.round(b[0] - 0.5), y1 = Math.round(b[1] - 0.5);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let n = 0; n < 2000; n++) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Posição na tela de um ponto do modelo (x frente, y cima, z lado), com a mesma projeção de drawCar3D. */
export function carPoint(v: CarView, p: [number, number, number]): [number, number] {
  const D = v.dist || 14, f = D * v.scale;
  const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
  const x = p[0] + (v.x || 0), y = p[1], z = p[2];
  const X = x * cy - z * sy, Z = x * sy + z * cy;
  const Y2 = y * cp + Z * sp, Z2 = Z * cp - y * sp;
  const k = f / Math.max(0.5, Z2 + D);
  return [v.cx + X * k, v.cy - Y2 * k];
}
