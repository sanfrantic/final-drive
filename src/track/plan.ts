// Circuitos desenhados pela planta (polígono + curvas), pista em 8 e minimapa.
import type { TrackPlan } from "../core/types";
import { ST } from "../core/state";
import { SEG } from "../core/config";
import { rng } from "../core/util";
import { buildEnv } from "../race/ai";
import { ghostPos } from "../race/ghost";
import { rc } from "../race/rules";
import { BOARDS, IMG, R, T, mk, signImg } from "../render/sprites";
import { addArch, addPosts, addSegment, addSprite, addStands, finalizeTrack, rampProfile } from "./build";

// ---------- circuito desenhado a partir de uma planta ----------
// A pista é um polígono fechado visto de cima. Cada vértice [x, y, raio, altura] vira uma curva circular (raio em segmentos)
// que concorda as duas retas; a curvatura de cada segmento sai do quanto a direção muda nele. Como o polígono é fechado,
// a pista sempre fecha e o mapa corresponde exatamente ao que se dirige. y cresce "para baixo" no mapa; virar à direita = curva positiva.
export const KC = Math.PI / 540;
// radianos de mudança de direção por unidade de 'curve' por segmento
export const CIRCUIT: TrackPlan = {
  scale: 0.85, // volta de ~34–36 s para os oponentes (1.45 dava ~57 s)
  // [x, y, raio, altura, raio final (opcional: curva que abre ou fecha)]
  // alturas reduzidas junto com a escala, para as rampas manterem a inclinação; os vértices 15 e 16 ficam mais à esquerda
  // para a reta principal continuar com espaço para o box (~380 segmentos antes da linha)
  pts: [[0, 0, 0, 0], [320, 0, 40, 0, 18], [360, 200, 55, 9], [430, 250, 0, 26], [500, 300, 55, 15], [520, 450, 120, -3], [380, 640, 22, 3], [300, 610, 20, 0], [330, 480, 40, 0], [200, 400, 30, -6], [100, 400, 15, -6], [50, 425, 15, -6], [-150, 425, 35, 0], [-150, 300, 150, 12], [-180, 180, 40, 21], [-490, 180, 40, 9], [-510, 0, 40, 0]],
  hairpin: 6,
  // teste (P100): subida longa de 16% depois da curva 1, platô curto e descida até a curva grande da direita (no lugar da crista)
  ramps: [{ a: [1, 21], up: 180, slope: 16, hold: 60, down: 180 }],
  // trechos: a/b = [vértice, deslocamento em segmentos]; lado -1 esquerda, 1 direita, 0 os dois
  zones: [{
    type: 'width',
    val: 0.7,
    a: [5, 60],
    b: [6, -15]
  },
  // estreita na entrada do grampo
  {
    type: 'width',
    val: 1.4,
    a: [10, -40],
    b: [11, 40]
  },
  // chicane larga
  {
    type: 'tunnel',
    style: 'mountain',
    a: [12, -20],
    b: [13, 60]
  }, {
    type: 'gravel',
    side: -1,
    a: [1, -30],
    b: [1, 50]
  },
  // brita por fora da curva 1 (que fecha)
  {
    type: 'gravel',
    side: -1,
    a: [5, -70],
    b: [5, 70]
  },
  // brita por fora da curva longa (com depressão no meio)
  {
    type: 'gravel',
    side: 0,
    a: [10, -25],
    b: [11, 25]
  },
  // brita na chicane
  {
    type: 'wall',
    side: 1,
    a: [7, -10],
    b: [8, 30]
  },
  // muro rente à pista na saída do grampo
  {
    type: 'highbridge',
    a: [14, 70],
    b: [15, -60]
  },
  // ponte alta sobre o mar: guard-rail desde antes da água, torres nas pontas
  {
    type: 'overpass',
    a: [11, 80]
  },
  // viaduto cruzando por cima da pista
  {
    type: 'rock',
    side: 1,
    a: [8, 15],
    b: [9, -15]
  }],
  // paredão de pedra
  stands: [{
    v: 6,
    side: -1,
    before: 40,
    count: 4
  }, {
    v: 10,
    side: -1,
    before: 30,
    count: 3
  }]
};
// Pista em 8 (volta de ~35 s): diagonais a 45° que se cruzam a 90° no centro; o laço de cima tem a reta da largada e o box,
// o de baixo é sinuoso (curvas para os dois lados), para o traçado não ser só retas.
export const EIGHT: TrackPlan = {
  name: 'OITO',
  scale: 1,
  pts: [[-110, -360, 0, 0], [-280, -360, 45, 0], [-140, -140, 60, 0], [140, 140, 60, 0], [225, 225, 35, 0], [135, 322, 30, 0], [-30, 300, 30, 0], [-150, 352, 35, 0], [-225, 248, 40, 0], [-140, 140, 60, 0], [140, -140, 60, 0], [420, -360, 50, 0]],
  // brita por fora das curvas fechadas
  zones: [{
    type: 'gravel',
    side: 1,
    a: [1, -30],
    b: [1, 40]
  }, {
    type: 'gravel',
    side: -1,
    a: [4, -30],
    b: [4, 40]
  }, {
    type: 'gravel',
    side: -1,
    a: [5, -30],
    b: [5, 40]
  }, {
    type: 'gravel',
    side: 1,
    a: [6, -30],
    b: [6, 40]
  }, {
    type: 'gravel',
    side: -1,
    a: [7, -30],
    b: [7, 40]
  }, {
    type: 'gravel',
    side: -1,
    a: [8, -30],
    b: [8, 40]
  }, {
    type: 'gravel',
    side: 1,
    a: [11, -30],
    b: [11, 40]
  }],
  // arquibancada por dentro da curva para a esquerda do laço de baixo
  stands: [{
    v: 6,
    side: -1,
    before: -20,
    count: 3
  }]
};
// cruzamento numa pista em 8: acha onde o traçado passa sobre ele mesmo (no mapa) e o ângulo entre as duas passagens
export function findCrossing(m: number[][]): [number, number] | null {
  const N = m.length,
    st = 3,
    X = (a: number[], b: number[], c: number[], d: number[]) => {
      const r = [b[0] - a[0], b[1] - a[1]],
        q = [d[0] - c[0], d[1] - c[1]],
        den = r[0] * q[1] - r[1] * q[0];
      if (Math.abs(den) < 1e-9) return null;
      const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den,
        u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
      return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
    };
  for (let i = 0; i + st < N; i += st) for (let j = i + 300; j + st < N; j += st) {
    if (N - j + i < 300) continue;
    const t = X(m[i], m[i + st], m[j], m[j + st]);
    if (t !== null) {
      const u = X(m[j], m[j + st], m[i], m[i + st]);
      return [i + Math.round(t * st), j + Math.round((u || 0) * st)];
    }
  }
  return null;
}
export function buildPlan(plan: TrackPlan) {
  const sc = plan.scale || 1,
    V = plan.pts.map(p => [p[0] * sc, p[1] * sc, p[2], p[3] || 0]),
    n = V.length,
    info = [];
  for (let i = 0; i < n; i++) {
    const a = V[(i - 1 + n) % n],
      b = V[i],
      c = V[(i + 1) % n],
      h1 = Math.atan2(b[1] - a[1], b[0] - a[0]),
      h2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    // raio variável: [x,y,r,h,r2] abre ou fecha ao longo da curva (curvatura muda linearmente de 1/r para 1/r2)
    const phi = (h2 - h1 + 3 * Math.PI) % (2 * Math.PI) - Math.PI,
      r = b[2],
      r2 = plan.pts[i][4] || r,
      rm = r > 0 ? 2 / (1 / r + 1 / r2) : 0;
    info.push({
      phi,
      r,
      r2,
      rm,
      T: r > 0 ? Math.abs(rm * Math.tan(phi / 2)) : 0
    });
  }
  const dth = [],
    vMid = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      A = info[i],
      B = info[j],
      L = Math.hypot(V[j][0] - V[i][0], V[j][1] - V[i][1]) - A.T - B.T;
    for (let k = 0; k < Math.max(0, Math.round(L)); k++) dth.push(0);
    const m = B.r > 0 && Math.abs(B.phi) > 1e-4 ? Math.max(1, Math.round(Math.abs(B.phi) * B.rm)) : 1;
    vMid[j] = dth.length + Math.floor(m / 2);
    if (B.r > 0 && B.r2 !== B.r) {
      const k1 = 1 / B.r,
        k2 = 1 / B.r2,
        ws = [];
      let sw = 0;
      for (let k = 0; k < m; k++) {
        const w = k1 + (k2 - k1) * (k + 0.5) / m;
        ws.push(w);
        sw += w;
      }
      for (let k = 0; k < m; k++) dth.push(B.phi * ws[k] / sw);
    } else for (let k = 0; k < m; k++) dth.push(B.phi / m);
  }
  // a volta completa gira um múltiplo de 360° (0° numa pista em 8); o erro de arredondamento é distribuído
  const N = dth.length,
    tot = dth.reduce((a, b) => a + b, 0),
    corr = (Math.round(tot / (2 * Math.PI)) * 2 * Math.PI - tot) / N,
    W = 11,
    sm = new Array(N);
  for (let i = 0; i < N; i++) {
    let t = 0;
    for (let k = -5; k <= 5; k++) t += dth[(i + k + N) % N];
    sm[i] = t / W + corr;
  }
  // relevo: interpolação suave entre as alturas dos vértices (no meio de cada curva)
  const elev = new Array(N).fill(0),
    order = [...Array(n).keys()].sort((a, b) => vMid[a] - vMid[b]);
  for (let k = 0; k < n; k++) {
    const a = order[k],
      b = order[(k + 1) % n],
      ia = vMid[a],
      ib = vMid[b] + (k === n - 1 ? N : 0),
      ha = V[a][3],
      hb = V[b][3];
    for (let i = ia; i < ib; i++) {
      const t = (i - ia) / Math.max(1, ib - ia);
      elev[i % N] = ha + (hb - ha) * (t * t * (3 - 2 * t));
    }
  }
  // relevo "rampa + platô" (plan.ramps): substitui o relevo suave naquele trecho
  for (const rp of plan.ramps || []) {
    const i0 = vMid[rp.a[0]] + rp.a[1], L = rp.up + rp.hold + rp.down,
      h0 = elev[(i0 % N + N) % N], h1 = elev[((i0 + L) % N + N) % N],
      H = h0 + rp.slope / 100 * rp.up * (1 - 0.15); // altura do platô: inclinação máxima 'slope' com o perfil de rampa
    for (let k = 0; k <= L; k++) {
      const i = ((i0 + k) % N + N) % N;
      elev[i] = k <= rp.up ? h0 + (H - h0) * rampProfile(k / rp.up) : k <= rp.up + rp.hold ? H : H + (h1 - H) * rampProfile((k - rp.up - rp.hold) / rp.down);
    }
  }
  // mapa: integra a direção (o erro de fechamento é de poucos segmentos e é distribuído)
  const map = [];
  let x = 0,
    y = 0,
    h = 0;
  for (let i = 0; i < N; i++) {
    h += sm[i];
    x += Math.cos(h);
    y += Math.sin(h);
    map.push([x, y]);
  }
  const gx = x,
    gy = y;
  for (let i = 0; i < N; i++) {
    map[i][0] -= gx * (i + 1) / N;
    map[i][1] -= gy * (i + 1) / N;
  }
  return {
    N,
    curve: sm.map(v => v / KC),
    elev,
    vMid,
    map
  };
}
export const CROSS_H = 11;
export const CROSS_R = 220;
// a passagem de cima sobe ~2200 de altura (acima do tabuleiro do viaduto) numa rampa suave
export function buildCircuit() {
  ST.segs = [];
  ST.sections = [];
  ST.loop = true;
  ST.stands = [];
  const PL = ST.TRACKS[rc.track] || CIRCUIT,
    B = buildPlan(PL),
    N = B.N,
    vm = B.vMid;
  // pista em 8: a segunda passagem pelo cruzamento vira ponte (rampa para cima) e a primeira passa por baixo de um viaduto
  const XC = findCrossing(B.map);
  let crossInfo = null;
  if (XC) {
    const [under, over] = XC;
    for (let k = -CROSS_R; k <= CROSS_R; k++) {
      const c = Math.cos(Math.PI * k / (2 * CROSS_R));
      B.elev[((over + k) % N + N) % N] += CROSS_H * c * c;
    }
    const hd = (i: number) => {
        const a = B.map[((i - 3) % N + N) % N],
          b = B.map[(i + 3) % N];
        return Math.atan2(b[1] - a[1], b[0] - a[0]);
      },
      ho = hd(over),
      hu = hd(under);
    // direção da outra passagem vista de quem está em cima: componente lateral (direita +) e para a frente
    crossInfo = {
      under,
      over,
      dX: -Math.sin(ho) * Math.cos(hu) + Math.cos(ho) * Math.sin(hu),
      dZ: Math.cos(ho) * Math.cos(hu) + Math.sin(ho) * Math.sin(hu),
      dXu: -Math.sin(hu) * Math.cos(ho) + Math.cos(hu) * Math.sin(ho)
    };
  }
  for (let i = 0; i < N; i++) addSegment(B.curve[i], B.elev[(i + 1) % N] * SEG);
  ST.segs[N - 1].p2.world.y = ST.segs[0].p1.world.y;
  for (const z of PL.zones || []) {
    const a = vm[z.a[0]] + z.a[1],
      b = z.b ? vm[z.b[0]] + z.b[1] : a + 1;
    if (z.type === 'width') ST.pendingWidths.push([a, b, z.val!, 25]);else if (z.type === 'tunnel') ST.pendingTunnels.push([a, b, z.style || 'mountain']);else ST.pendingZones.push([a, b, z.type, z.side || 0]);
  }
  if (PL.hairpin !== undefined) {
    const h = vm[PL.hairpin] - Math.round(PL.pts[PL.hairpin][2] * 0.8);
    ([['3', 70], ['2', 50], ['1', 30]] as [string, number][]).forEach(([t, d]) => addSprite(h - d, {
      img: signImg(t),
      w: 900,
      col: 0.9
    }, -1.15));
  }
  ST.pendingPit = N - 370; // box no fim da reta principal; o grid fica logo antes da linha
  for (const i of [0, 1]) ST.segs[i].color = ST.COL.CHECK;
  const r = rng(77);
  for (let n = 8; n < N - 4; n++) {
    if (n % 6 === 0) {
      if (r() < 0.65) addSprite(n, T[r() < .5 ? 'tree' : 'pine'], -(1.4 + r() * 2.2));
      if (r() < 0.65) addSprite(n, T[r() < .5 ? 'tree' : 'pine'], 1.4 + r() * 2.2);
    }
    if (n % 7 === 3 && r() < 0.3) addSprite(n, T.bush, (r() < .5 ? -1 : 1) * (1.08 + r() * 0.3));
    if (n % 23 === 11 && r() < 0.4) addSprite(n, T.rock, (r() < .5 ? -1 : 1) * (1.1 + r() * 0.5));
    if (n % 140 === 70) addSprite(n, T[BOARDS[Math.floor(n / 140) % BOARDS.length]], (Math.floor(n / 140) % 2 ? 1 : -1) * 1.1);
  }
  if (crossInfo) {
    const {
      under,
      over
    } = crossInfo;
    // em cima: guard-rail dos dois lados e, abaixo, o chão com a outra pista atravessando
    for (let k = -70; k < 70; k++) {
      const q = ST.segs[((over + k) % N + N) % N];
      q.sprites = q.sprites.filter(o => o.item || o.onRoad || Math.abs(o.offset) < 1);
      q.wall = {
        L: {
          style: 'rail',
          k: k + 70
        },
        R: {
          style: 'rail',
          k: k + 70
        }
      };
      q.lit = 0;
      if (Math.abs(k) < 60) q.cross = crossInfo;
    }
    ST.pendingZones.push([under - 2, under - 1, 'overpass', 0]);
    for (let k = -12; k < 12; k++) {
      const q = ST.segs[((under + k) % N + N) % N];
      q.sprites = q.sprites.filter(o => o.item || o.onRoad || Math.abs(o.offset) < 1);
    }
  }
  addPosts();
  if (crossInfo) for (let k = -70; k < 70; k++) {
    const q = ST.segs[((crossInfo.over + k) % N + N) % N];
    q.sprites = q.sprites.filter(o => !o.t.post);
  }
  finalizeTrack();
  addSprite(1, T.archS, 0, {
    cx: -0.5
  });
  {
    const n0 = ST.pitInfo!.entry - 20;
    addStands(n0, 9, -1);
  } // reta principal, do lado oposto ao box
  addStands(8, 5, -1); // saída da largada
  for (const st of PL.stands || []) addStands(vm[st.v] - st.before, st.count, st.side);
  if (crossInfo) ST.segs[((crossInfo.under - 2) % N + N) % N].ovCross = crossInfo;
  // perto da largada: torre de controle do lado do box (depois da linha) e passarela depois da arquibancada da saída
  for (let n = 12; n < 30; n++) ST.segs[n].sprites = ST.segs[n].sprites.filter(o => o.item || o.onRoad || o.offset < 1.5 || o.offset > 4.5);
  addSprite(18, T.tower, 2.1, { cx: -0.5 });
  addArch(100, T.footbridge);
  if (PL === CIRCUIT) {
    addArch(Math.round(N * 0.3), T.archNuuvem);
    addArch(Math.round(N * 0.6), T.archDrive);
  }
  ST.trackLength = ST.segs.length * SEG;
  ST.finishIdx = ST.segs.length;
  ST.finishZ = Infinity;
  ST.maxPos = ST.trackLength;
  ST.gpMap = B.map;
  buildMinimap();
  buildEnv();
}
// minimapa: traçado desenhado uma vez numa imagem; a cada quadro só entram os pontos dos carros
export const MM = 58;
export function buildMinimap() {
  const m = ST.gpMap!;
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const [x, y] of m) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const s = (MM - 6) / Math.max(x1 - x0, y1 - y0),
    ox = (MM - (x1 - x0) * s) / 2,
    oy = (MM - (y1 - y0) * s) / 2;
  const xy = m.map(([x, y]) => [Math.round(ox + (x - x0) * s), Math.round(oy + (y - y0) * s)]);
  ST.mmXY = xy;
  ST.mmImg = mk(MM, MM, g => {
    for (const [x, y] of xy) R(g, '#101018', x - 1, y - 1, 3, 3);
    for (const [x, y] of xy) R(g, '#e8e8f0', x, y, 1, 1);
    const [sx, sy] = xy[0];
    R(g, '#f8d838', sx - 1, sy - 1, 3, 3);
  });
}
export function drawMinimap() {
  const xy = ST.mmXY;
  if (!ST.mmImg || !xy) return;
  const x0 = ST.W - MM - 4,
    y0 = ST.H - MM - 4,
    N = xy.length;
  ST.ctx.drawImage(ST.mmImg, x0, y0);
  const at = (z: number) => xy[(Math.floor(z / SEG) % N + N) % N];
  for (const c of ST.cars) {
    const [x, y] = at(c.z);
    const col = IMG.rivalSlices && RIVAL_COLS_DAY[c.ci] || '#c0c0c0';
    R(ST.ctx, '#101018', x0 + x - 1, y0 + y - 1, 3, 3);
    R(ST.ctx, col, x0 + x, y0 + y, 1, 1);
  }
  const gz = ghostPos();
  if (gz !== null) {
    const [gx, gy] = at(gz);
    R(ST.ctx, '#8a86a0', x0 + gx, y0 + gy, 1, 1); // fantasma
  }
  const [px, py] = at(ST.pos + ST.PLAYER_Z),
    bl = Math.floor(ST.tGlobal * 6) % 2;
  R(ST.ctx, '#101018', x0 + px - 2, y0 + py - 2, 5, 5);
  R(ST.ctx, bl ? '#ffffff' : ST.P_DAY.carC, x0 + px - 1, y0 + py - 1, 3, 3);
}
export const RIVAL_COLS_DAY = ['#e03030', '#f8c030', '#3058d0', '#30b070', '#f87818', '#f0f0f0', '#5c5c68', '#f088a0', '#86d4f4', '#f8d838'];
export function init() {
  CIRCUIT.name = 'VICTORY BAY';
  ST.TRACKS = {
    nuuvem: CIRCUIT,
    oito: EIGHT
  };
  ST.gpMap = null;
  ST.mmImg = null;
  ST.mmXY = null;
}
