// Montagem da pista: segmentos, relevo, trechos especiais (túnel, largura, brita, água, pontes, viadutos, muros), box e arquibancadas.
import type { SegPoint, SpriteDef, SpriteInst, Vec3, ZoneType } from "../core/types";
import { ST } from "../core/state";
import { DRAW_DIST, SEG, params } from "../core/config";
import { easeIn, easeInOut, rng } from "../core/util";
import { BCOL, SHBCOL, SHCOL } from "../render/palette";
import { TCOL } from "../render/road";
import { CLIFF_OFF, FALLS_EVERY, OV_DEPTH, buildCables, fallsGeom } from "../render/scenery";
import { BOARDS, T, signImg } from "../render/sprites";

export const lastY = () => ST.segs.length ? ST.segs[ST.segs.length - 1].p2.world.y : 0;
export function addSegment(curve: number, y: number) {
  const n = ST.segs.length;
  ST.segs.push({
    index: n,
    lanes: 3,
    p1: {
      world: {
        y: lastY(),
        z: n * SEG,
        w: 1
      },
      camera: {} as Vec3,
      screen: {} as SegPoint['screen']
    },
    p2: {
      world: {
        y: y,
        z: (n + 1) * SEG,
        w: 1
      },
      camera: {} as Vec3,
      screen: {} as SegPoint['screen']
    },
    curve,
    sprites: [],
    cars: [],
    color: Math.floor(n / ST.RUMBLE) % 2 ? ST.COL.DARK : ST.COL.LIGHT,
    clip: 0,
    fog: 1
  });
}
/** Perfil de rampa (0 a 1): inclinação constante no meio, com entrada e saída suaves (e = fração de cada transição). */
export function rampProfile(t: number, e = 0.15) {
  t = Math.max(0, Math.min(1, t));
  const k = 1 / (1 - e);
  if (t < e) return t * t / (2 * e) * k;
  if (t > 1 - e) return 1 - (1 - t) * (1 - t) / (2 * e) * k;
  return (e / 2 + (t - e)) * k;
}
/** Subida (ou descida) reta de 'len' segmentos até 'rise' (em unidades de SEG), com perfil de rampa. */
export function addRamp(len: number, rise: number, curve = 0) {
  const sy = lastY();
  for (let n = 1; n <= len; n++) addSegment(curve, sy + rise * SEG * rampProfile(n / len));
}
export function addRoad(enter: number, hold: number, leave: number, curve: number, y: number) {
  const sy = lastY(),
    ey = sy + y * SEG,
    total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(sy, ey, n / total));
  for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(sy, ey, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(sy, ey, (enter + hold + n) / total));
}
export const LEN = {
  S: 25,
  M: 50,
  L: 100
};
export const CUR = {
  E: 2,
  M: 4,
  H: 6
};
export const HIL = {
  L: 20,
  M: 40,
  H: 60
};
export const straight = (n: number) => addRoad(n, n, n, 0, 0);
export const hill = (n: number, h: number) => addRoad(n, n, n, 0, h);
export const curveR = (n: number, c: number, h: number) => addRoad(n, n, n, c, h);
export function rolling(n: number, h: number) {
  addRoad(n, n, n, 0, h / 2);
  addRoad(n, n, n, 0, -h);
  addRoad(n, n, n, CUR.E, h);
  addRoad(n, n, n, 0, 0);
  addRoad(n, n, n, -CUR.E, h / 2);
  addRoad(n, n, n, 0, 0);
}
export function sCurves() {
  addRoad(LEN.M, LEN.M, LEN.M, -CUR.E, 0);
  addRoad(LEN.M, LEN.M, LEN.M, CUR.M, HIL.M);
  addRoad(LEN.M, LEN.M, LEN.M, CUR.E, -HIL.L);
  addRoad(LEN.M, LEN.M, LEN.M, -CUR.E, HIL.M);
  addRoad(LEN.M, LEN.M, LEN.M, -CUR.M, -HIL.M);
}
export function bumps() {
  [5, -2, -5, 8, 5, -7, 5, -2].forEach(h => addRoad(10, 10, 10, 0, h));
}
export function addSprite(n: number, t: SpriteDef, offset: number, extra?: Partial<SpriteInst>) {
  const s = ST.segs[n];
  if (s) s.sprites.push(Object.assign({
    t,
    offset
  }, extra || {}));
}
// trecho antes da largada (a câmera da introdução começa atrás do carro)
export function buildRace() {
  ST.segs = [];
  ST.sections = [];
  ST.loop = false;
  ST.stands = [];
  straight(10);
  straight(LEN.S);
  rolling(LEN.S, HIL.L);
  curveR(LEN.M, CUR.M, HIL.L);
  bumps();
  {
    const a = ST.segs.length;
    curveR(LEN.L, CUR.M, HIL.M);
    ST.pendingWidths.push([a + 15, ST.segs.length - 15, 0.65, 30]);
  }
  straight(LEN.M);
  hill(LEN.M, HIL.H);
  sCurves();
  {
    const a = ST.segs.length;
    curveR(LEN.L, -CUR.M, 0);
    ST.pendingTunnels.push([a + 10, ST.segs.length - 10, 'mountain']);
  }
  hill(LEN.L, HIL.H);
  curveR(LEN.L, CUR.M, -HIL.L);
  hill(LEN.L, -HIL.M);
  curveR(LEN.M, -CUR.H, 0);
  addRoad(LEN.M, LEN.M, LEN.M, 0, -lastY() / SEG * 0.5);
  ST.finishIdx = ST.segs.length + 10;
  {
    const a = ST.segs.length;
    straight(LEN.L);
    straight(LEN.M);
    ST.pendingWidths.push([a + 40, ST.segs.length - 1, 1.4, 30]);
  }
  ST.finishZ = ST.finishIdx * SEG;
  ST.maxPos = (ST.segs.length - DRAW_DIST - 5) * SEG;
  ST.ideal = (ST.finishZ - ST.PLAYER_Z - ST.RACE_Z0) / ST.MAX_SPEED;
  const alvo = parseFloat(params.get('alvo') ?? '');
  ST.target = alvo > 0 ? alvo : Math.ceil(ST.ideal * 1.2);
  for (const i of [38, 39]) ST.segs[i].color = ST.COL.CHECK;
  for (const i of [ST.finishIdx, ST.finishIdx + 1]) ST.segs[i].color = ST.COL.CHECK;
  addSprite(38, T.archS, 0, {
    cx: -0.5
  });
  addSprite(ST.finishIdx, T.archF, 0, {
    cx: -0.5
  });
  const r = rng(1234),
    pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  for (let n = 4; n < ST.segs.length; n++) {
    if (Math.abs(n - ST.finishIdx) < 6 || Math.abs(n - 38) < 5) continue;
    if (n % 5 === 0) {
      if (r() < 0.75) addSprite(n, T[pick(['tree', 'pine', 'tree'])], -(1.25 + r() * 2.2));
      if (r() < 0.75) addSprite(n, T[pick(['tree', 'pine', 'tree'])], 1.25 + r() * 2.2);
    }
    if (n % 7 === 3 && r() < 0.35) addSprite(n, T.bush, (r() < .5 ? -1 : 1) * (1.08 + r() * 0.3));
    if (n % 23 === 11 && r() < 0.5) addSprite(n, T.rock, (r() < .5 ? -1 : 1) * (1.1 + r() * 0.5));
    if (n % 140 === 70) addSprite(n, T[BOARDS[Math.floor(n / 140) % BOARDS.length]], (Math.floor(n / 140) % 2 ? 1 : -1) * 1.1);
  }
  // 3 itens: no lado de fora da próxima curva forte (fora da linha ideal)
  [0.27, 0.55, 0.8].forEach((f, i) => {
    let n = Math.round(ST.finishIdx * f),
      found = -1;
    for (let k = n; k < Math.min(n + 400, ST.finishIdx - 20); k++) {
      if (Math.abs(ST.segs[k].curve) >= 3) {
        found = k;
        break;
      }
    }
    const idx = found > 0 ? found + 20 : n;
    const c = ST.segs[idx].curve;
    addSprite(idx, T.item, c > 0 ? -0.8 : c < 0 ? 0.8 : i % 2 ? 0.8 : -0.8, {
      item: true,
      cx: -0.5
    });
  });
  addPosts();
  finalizeTrack();
  addArch(Math.round(ST.finishIdx * 0.45), T.archNuuvem);
  addArch(Math.round(ST.finishIdx * 0.75), T.archDrive);
  ST.trackLength = ST.segs.length * SEG;
}
export function addPosts() {
  for (let n = 12; n < ST.segs.length; n += 10) {
    if (ST.segs[n].color === ST.COL.CHECK || ST.segs[n].sprites.some(q => q.t === T.archS || q.t === T.archF)) continue;
    addSprite(n, T.post, -1.45);
    addSprite(n, T.post, 1.45);
  }
}
/** Cores do asfalto (normal, túnel, sombra) nos segmentos [a, b); sem argumentos, a pista toda. */
export function recolor(a = 0, b = ST.segs.length) {
  for (let i = Math.max(0, a); i < Math.min(b, ST.segs.length); i++) {
    const q = ST.segs[i];
    if (q.color === ST.COL.CHECK) continue;
    const d = Math.floor(q.index / ST.RUMBLE) % 2;
    const base = q.biome ? BCOL[q.biome] : null;
    const shc = q.biome ? SHBCOL[q.biome] : SHCOL;
    q.color = q.tunnel && !q.gallery ? d ? TCOL.DARK : TCOL.LIGHT : q.shadow || q.gallery || q.canopy ? d ? shc.DARK : shc.LIGHT : base ? d ? base.DARK : base.LIGHT : d ? ST.COL.DARK : ST.COL.LIGHT;
  }
}
// Largura variável: 'target' é o multiplicador da largura (1 = normal); 'ramp' = trechos de transição suave
// terreno e muros por trecho: brita, água, ponte (água + guard-rail dos dois lados), muro de concreto, paredão de pedra
export const BRIDGE_DEPTH = 2600;
export const RAIL_EXT = 35;
export function setZone(a: number, b: number, type: ZoneType, side?: number) {
  const sides = side ? [side] : [-1, 1],
    N = ST.segs.length,
    S = (n: number) => ST.segs[(n % N + N) % N];
  if (type === 'overpass') {
    const q = S(a);
    q.overpass = true;
    S(a + OV_DEPTH).overpassBack = a;
    // penumbra: um segmento de cada lado com a sombra em linhas alternadas (borda suave, à moda 16-bit)
    S(a - 2).shadeEdge = true;
    S(a + OV_DEPTH + 3).shadeEdge = true;
    for (let n = a - 1; n < a + OV_DEPTH + 3; n++) {
      S(n).shadow = true;
      S(n).sprites = S(n).sprites.filter(o => o.item || o.onRoad || Math.abs(o.offset) > 3);
    }
    return;
  }
  if (type === 'highbridge' || type === 'bridge') {
    // guard-rail começa antes da água e termina depois: não há como sair da pista para a água
    for (let n = a - RAIL_EXT; n < b + RAIL_EXT; n++) {
      const q = S(n);
      q.wall = q.wall || {};
      for (const k of ['L', 'R'] as const) q.wall[k] = {
        style: 'rail',
        k: n - (a - RAIL_EXT)
      };
      q.sprites = q.sprites.filter(o => o.item || o.onRoad || Math.abs(o.offset) > (n < a || n >= b ? 2.2 : 99));
    }
    for (let n = a; n < b; n++) {
      const q = S(n);
      q.ground = {
        L: 'water',
        R: 'water'
      };
      if (type === 'highbridge') q.deep = BRIDGE_DEPTH;
      q.lit = 0;
    }
    if (type === 'highbridge') {
      const towers = [a + 25, b - 25];
      for (const t of towers) {
        const ti = (t % N + N) % N;
        addSprite(ti, T.pylon, 0, {
          cx: -0.5
        });
        ST.segs[ti].pylon = true;
        buildCables(t, t === towers[0] ? towers[1] : towers[0]);
      }
    }
    return;
  }
  if (type === 'canopy') {
    setCanopy(a, b);
    return;
  }
  for (let n = a; n < b; n++) {
    const q = ST.segs[(n + ST.segs.length) % ST.segs.length];
    for (const sd of sides) {
      const k = sd < 0 ? 'L' : 'R';
      if (type === 'gravel' || type === 'water') {
        q.ground = q.ground || {};
        q.ground[k] = type;
      }
      if (type === 'falls' || type === 'canyon') {
        // encosta afastada atrás da mureta (o poço da cascata é desenhado em render/road.ts, só depois da mureta)
        q.cliff = q.cliff || {};
        q.cliff[k] = type === 'falls' ? 'rock' : 'sand';
      }
      if (type === 'wall' || type === 'rock' || type === 'plain' || type === 'canyon' || type === 'falls') {
        q.wall = q.wall || {};
        q.wall[k] = {
          style: type,
          k: n - a
        };
      }
      // nada de árvores ou placas dentro da água, da brita ou atrás dos muros
      if (type !== 'gravel' || true) q.sprites = q.sprites.filter(o => o.item || o.onRoad || Math.sign(o.offset) !== sd || type === 'gravel' && Math.abs(o.offset) > 2.6);
    }
  }
  if (type === 'falls') addSpray(a, b, sides);
}
/** borrifo no pé de cada queda (mesma posição que render/scenery.ts > fallsGeom usa para desenhar a água) */
function addSpray(a: number, b: number, sides: number[]) {
  for (let n = a; n < b; n++) {
    const N2 = ST.segs.length, i = (n % N2 + N2) % N2,
      idx = Math.floor(i / FALLS_EVERY), G = fallsGeom(idx);
    if (i - idx * FALLS_EVERY === G.s0 + Math.floor(G.w / 2)) for (const sd of sides) addSprite(i, T.spray, sd * (1 + CLIFF_OFF - 0.25), { cx: -0.5 });
  }
}
/** encosta afastada sem mureta própria (para combinar com outro trecho, como a ponte baixa: o guard-rail dela protege) */
export function addCliff(a: number, b: number, side: number, kind: 'rock' | 'sand') {
  const k = side < 0 ? 'L' : 'R', N = ST.segs.length;
  for (let n = a; n < b; n++) {
    const q = ST.segs[(n % N + N) % N];
    q.cliff = q.cliff || {};
    q.cliff[k] = kind;
    q.sprites = q.sprites.filter(o => o.item || o.onRoad || Math.sign(o.offset) !== side || Math.abs(o.offset) < 1.3);
  }
  if (kind === 'rock') addSpray(a, b, [side]);
}
export function setWidth(a: number, b: number, target: number, ramp: number) {
  const f = (n: number) => n < a - ramp || n > b + ramp ? 0 : n < a ? easeInOut(0, 1, (n - (a - ramp)) / ramp) : n <= b ? 1 : easeInOut(1, 0, (n - b) / ramp);
  for (let n = Math.max(0, a - ramp); n <= Math.min(ST.segs.length - 1, b + ramp); n++) {
    const q = ST.segs[n];
    q.p1.world.w = 1 + (target - 1) * f(n);
    q.p2.world.w = 1 + (target - 1) * f(n + 1);
    const m = q.p1.world.w;
    q.lanes = m < 0.8 ? 2 : m > 1.35 ? 4 : 3;
  }
}
export function setTunnel(a: number, b: number, style?: string) {
  // 'galeriaL' / 'galeriaR': túnel aberto à esquerda / à direita (colunas sobre a mureta); o que fica do lado aberto,
  // longe da pista, continua à vista entre as colunas
  const gal = style === 'galeriaL' ? -1 : style === 'galeriaR' ? 1 : 0;
  for (let n = a; n < b; n++) {
    const q = ST.segs[n];
    q.tunnel = true;
    if (gal) q.gallery = gal;
    q.sprites = q.sprites.filter(o => o.item || o.onRoad || gal && o.offset * gal > 2.4);
  }
  ST.segs[a].tunnelStart = true;
  ST.segs[a].facade = style || 'wall';
  for (let n = Math.max(0, a - 6); n < a; n++) ST.segs[n].sprites = ST.segs[n].sprites.filter(o => o.item || o.onRoad || Math.abs(o.offset) > 6);
}
// placas de curva: 3 setas no lado de fora, no começo de cada curva forte (|curva| >= 3)
export function addChevrons() {
  for (let n = 20; n < ST.segs.length - 20; n++) {
    const c = ST.segs[n].curve,
      cp = ST.segs[n - 1].curve;
    if (Math.abs(c) >= 3 && Math.abs(cp) < 3) {
      const side = c > 0 ? -1 : 1;
      for (const d of [-8, 0, 8]) addSprite(n + d, c > 0 ? T.chevR : T.chevL, side * 1.12);
      // marcas de freada na aproximação (dois carros diferentes, em pontos diferentes)
      for (let m = 0; m < 2; m++) {
        const st = n - 50 + m * 14, len = 18 + ((n * 7 + m * 13) % 14), off = (m ? 0.35 : -0.3) * (c > 0 ? 1 : -1);
        for (let q = st; q < st + len && q < n; q++) if (ST.segs[q] && ST.segs[q].skid === undefined) ST.segs[q].skid = off + (q - st) * 0.004 * (c > 0 ? 1 : -1);
      }
      // placas de frenagem (150, 100 e 50 m) no lado de fora, se a aproximação for reta o bastante
      // (só as que ficam antes de qualquer outra curva forte e longe da largada)
      let reach = 0;
      while (reach < 160 && n - reach - 1 > 0 && Math.abs(ST.segs[n - reach - 1].curve) < 3 && ST.segs[n - reach - 1].color !== ST.COL.CHECK) reach++;
      ([[150, T.brk150], [100, T.brk100], [50, T.brk50]] as [number, SpriteDef][]).filter(([d]) => d + 8 <= reach && Math.abs(ST.segs[n - d].curve) < 2).forEach(([d, t]) => {
        const q = ST.segs[n - d];
        q.sprites = q.sprites.filter(o => o.item || o.offset * side < 1 || o.offset * side > 1.6);
        addSprite(n - d, t, side * 1.2);
      });
      n += 30;
    }
  }
}
export function addArch(n: number, t: SpriteDef) {
  for (let k = n; k < n + 60 && k < ST.segs.length; k++) {
    const q = ST.segs[k];
    if (!q.tunnel && (q.p1.world.w || 1) === 1 && Math.abs(q.curve) < 1 && q.color !== ST.COL.CHECK) {
      q.sprites = q.sprites.filter(o => Math.abs(o.offset) > 1.6 || o.item);
      addSprite(k, t, 0, {
        cx: -0.5
      });
      return;
    }
  }
}
export function finalizeTrack() {
  addChevrons();
  for (const w of ST.pendingWidths) setWidth(...w);
  for (const t of ST.pendingTunnels) setTunnel(...t);
  for (const z of ST.pendingZones) setZone(...z);
  ST.pendingWidths = [];
  ST.pendingTunnels = [];
  ST.pendingZones = [];
  addLamps();
  if (ST.pendingPit !== null) {
    setPit(ST.pendingPit);
    ST.pendingPit = null;
  }
  addRunoff();
  recolor();
}
// Faixa do box: bifurca para a direita na última reta, separada por um canteiro com cones, e volta a se juntar à pista.
// Offsets em unidades da pista (1 = borda). O retângulo amarelo é a vaga do box.
// Faixa do box: sai da pista pela direita como continuação do asfalto (sem zebra no meio), depois é isolada por
// barreiras de concreto dos dois lados. Cruzar o início das barreiras dentro da faixa dispara a parada (cena vista de cima)
// e o carro volta no fim da faixa, já reintegrado à pista.
// arquibancadas: blocos lado a lado, afastados da pista; a lista alimenta o som da torcida
export function addStands(n: number, count: number, side: number) {
  const len = count * 14;
  for (let m = n - 8; m < n + len + 8; m++) {
    const q = ST.segs[m];
    if (!q) continue;
    q.sprites = q.sprites.filter(o => o.item || o.onRoad || !(Math.sign(o.offset) === side && Math.abs(o.offset) > 0.95));
    // a arquibancada fica no lugar do guard-rail da área de escape
    const wk = side < 0 ? 'L' : 'R';
    if (q.wall && q.wall[wk] && q.wall[wk]!.style === 'runoff') delete q.wall[wk];
    if (m >= n - 2 && m < n + len + 2) q.lit = 0;
    if (m >= n && m < n + len) q.stand = {
      side,
      k: m - n,
      len
    };
  }
  for (let k = 0; k < count; k++) ST.stands.push(n + k * 14);
}
/** segmentos em que a faixa do box vai de largura zero à largura cheia (na entrada e na saída) */
export const PIT_TAPER = 70;
export function setPit(a: number) {
  const E0 = a + 10,
    E1 = a + 140,
    X0 = a + 230,
    X1 = a + 320,
    SMAX = 0.45;
  addSprite(a - 30, {
    img: signImg('BOX'),
    w: 1500,
    col: 0.9
  }, 1.25);
  let Eb = -1,
    Xb = -1;
  for (let n = E0; n <= X1; n++) {
    const q = ST.segs[n];
    if (!q) continue;
    const sep = n < E1 ? SMAX * easeInOut(0, 1, (n - E0) / (E1 - E0)) : n > X0 ? SMAX * easeInOut(1, 0, (n - X0) / (X1 - X0)) : SMAX;
    const pa = 1 + sep,
      walled = sep >= 0.3;
    if (walled && Eb < 0) Eb = n;
    if (walled) Xb = n;
    // a faixa nasce e morre afinando, como os alargamentos da pista: largura cheia só depois de PIT_TAPER segmentos
    const wid = 0.9 * Math.min(1, easeInOut(0, 1, Math.min(1, (n - E0) / PIT_TAPER)), easeInOut(0, 1, Math.min(1, (X1 - n) / PIT_TAPER)));
    q.pit = {
      a: pa,
      b: pa + Math.max(0.02, wid),
      walled,
      mL: 1 + 1 / 6,
      mR: pa
    };
    q.sprites = q.sprites.filter(o => o.item || o.onRoad || o.offset < 0 || o.offset > pa + 1.6);
  }
  ST.pitInfo = {
    entry: Eb,
    exit: X1 + 4,
    lane: Xb - 35,
    fork: E0
  };
  // garagens: prédio do lado de fora da faixa do box, com as portas viradas para a faixa
  for (let n = E1 - 6; n <= X0 + 6; n++) {
    const q = ST.segs[n];
    if (!q) continue;
    q.garage = n - (E1 - 6);
    q.garageEnd = n === X0 + 6;
    q.sprites = q.sprites.filter(o => o.offset < 0 || o.item || o.onRoad);
  }
  for (let n = E1 - 20; n < E1 - 6; n++) {
    const q = ST.segs[n];
    if (q) q.sprites = q.sprites.filter(o => o.offset < q.pit!.b + 0.4 || o.offset > 6);
  }
}
// túnel de árvores: copas se fechando por cima da pista (desenhadas em render/scenery.ts > canopyFill) e uma fileira
// densa de árvores dos dois lados; o asfalto fica na sombra, com manchas de sol
export function setCanopy(a: number, b: number) {
  const N = ST.segs.length,
    S = (n: number) => ST.segs[(n % N + N) % N],
    r = rng(a * 7 + 3);
  for (let n = a - 4; n < b + 4; n++) {
    const q = S(n);
    q.sprites = q.sprites.filter(o => o.item || o.onRoad || o.t.post || Math.abs(o.offset) > 4);
    if (n >= a && n < b) q.canopy = true;
  }
  for (let n = a - 4; n < b + 4; n += 3) for (const sd of [-1, 1]) {
    addSprite(((n + (sd > 0 ? 1 : 0)) % N + N) % N, T[r() < 0.8 ? 'tree' : 'pine'], sd * (1.3 + r() * 0.35), { cx: -0.5 });
    if (r() < 0.6) addSprite(((n + 2) % N + N) % N, T.tree, sd * (1.9 + r() * 0.8), { cx: -0.5 });
  }
}
// áreas de escape: guard-rail metálico por fora das curvas fortes e pilhas de pneus no trecho do meio da curva
export const RUNOFF_OFF = 0.75;
export function addRunoff() {
  const N = ST.segs.length;
  for (let n = 20; n < N - 20; n++) {
    const c = ST.segs[n].curve;
    if (Math.abs(c) < 3 || Math.abs(ST.segs[n - 1].curve) >= 3) continue;
    let e = n;
    while (e < N - 1 && Math.abs(ST.segs[e].curve) >= 3) e++;
    const side = c > 0 ? -1 : 1,
      k = side < 0 ? 'L' : 'R',
      a = n - 10,
      b = Math.min(N - 2, e + 15);
    // só se o lado de fora estiver livre (sem muro, água, túnel, box, arquibancada ou largada)
    let ok = true;
    for (let m = a; m < b && ok; m++) {
      const q = ST.segs[m];
      if (!q || q.tunnel || q.canopy || q.wall || q.ground || q.pit || q.stand || q.garage !== undefined || q.color === ST.COL.CHECK || q.overpass) ok = false;
    }
    if (ok && b - a >= 25) {
      for (let m = a; m < b; m++) {
        const q = ST.segs[m];
        q.wall = { [k]: { style: 'runoff', k: m - a } };
        q.sprites = q.sprites.filter(o => o.item || o.onRoad || o.t === T.lampL || o.t === T.lampR || Math.sign(o.offset) !== side || Math.abs(o.offset) < 1.25 || Math.abs(o.offset) > 2.3);
      }
      const L = e - n;
      for (let m = n + Math.round(L * 0.25); m < n + Math.round(L * 0.8); m += 2) addSprite(m, T[(m >> 1) % 2 ? 'tires' : 'tiresR'], side * (1 + RUNOFF_OFF - 0.14), { cx: -0.5 });
    }
    n = e + 15;
  }
}
// postes de iluminação: acesos à noite, com um trecho iluminado no asfalto
export function addLamps() {
  let side = 1;
  for (let n = 30; n < ST.segs.length - 5; n += 45) {
    if (ST.segs[n].tunnel || ST.segs[n].canopy || ST.segs[n].color === ST.COL.CHECK || ST.segs[n].ground || ST.segs[n].wall) continue;
    side = -side;
    addSprite(n, side < 0 ? T.lampL : T.lampR, side * 1.3, {
      cx: side < 0 ? -3 / 24 : -20 / 24
    });
    for (let k = n - 6; k <= n + 5; k++) {
      const q = ST.segs[k];
      if (!q || q.tunnel) continue;
      const d = Math.abs(k - n + 0.5),
        lv = d <= 1.5 ? 3 : d <= 3.5 ? 2 : 1;
      if (!q.lit || lv > q.lit) {
        q.lit = lv;
        q.litSide = side;
      }
    }
  }
}
// ---------- Pista de testes (circuito fechado, seções numeradas) ----------
export function init() {
  ST.segs = [];
  ST.finishIdx = 0;
  ST.finishZ = 0;
  ST.maxPos = 0;
  ST.target = 0;
  ST.ideal = 0;
  ST.mode = 'race';
  ST.loop = false;
  ST.trackLength = 0;
  // ================= Pista =================
  ST.sections = [];
  ST.RACE_Z0 = 30 * SEG;
  ST.pendingTunnels = [];
  ST.pendingWidths = [];
  ST.pendingZones = [];
  ST.pitInfo = null;
  ST.stands = [];
}
