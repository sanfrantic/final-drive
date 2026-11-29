// Modo infinito: pista gerada trecho a trecho à frente do carro, com tráfego civil. Cada checkpoint soma tempo ao relógio
// (o que sobra continua valendo, como no OutRun). A pista fica mais difícil até o 10º checkpoint e depois se mantém.
// O objetivo é ir o mais longe possível antes de o tempo acabar.
import { fmtDist } from "../core/units";
import { T as TU } from "../core/tuning";
import { t } from "../core/i18n";
import { ST } from "../core/state";
import { DRAW_DIST, KMH_BASE, SEG } from "../core/config";
import { rng } from "../core/util";
import type { SpriteDef, TrafficCar } from "../core/types";
import { audioInit, playMusic, sfx } from "../audio/audio";
import { startIntro } from "../game/camera";
import { findSeg, resetRace } from "../game/world";
import { cornerLimit } from "../race/ai";
import { applyTOD } from "../render/palette";
import { BOARDS, IMG, T } from "../render/sprites";
import { RAIL_EXT, addCliff, addRamp, addRoad, addSegment, addSprite, lastY, recolor, setTunnel, setWidth, setZone } from "../track/build";
import { SEA_OFF } from "../render/road";
import { $ } from "../ui/dom";
import { el, fit, show } from "../ui/screens";

// valores em src/data/tuning.json > infinito; lidos no início de cada partida (ficam fixos durante ela)
/** Comprimento de cada trecho entre checkpoints, em segmentos (~30 s de pista). */
export let CP_LEN = TU.infinito.trecho;
/** Até este checkpoint a dificuldade sobe; depois fica estável. */
export let MAX_LEVEL = TU.infinito.nivelMaximo;
/** O horário dá uma volta completa (dia → noite → dia) a cada tantos checkpoints. */
export let TOD_CPS = TU.infinito.horarioCheckpoints;
const BEST_KEY = 'finaldrive.endless.best';

interface EndlessState {
  /** checkpoints passados */
  cp: number;
  /** tempo restante (s) */
  time: number;
  /** índices dos segmentos dos checkpoints ainda à frente, o tempo-bônus de cada um e a paisagem do trecho seguinte */
  cps: { idx: number; bonus: number; scene: Scenery }[];
  /** paisagem do último trecho gerado e lado do mar na praia */
  scene: Scenery;
  seaSide: number;
  /** nome da paisagem que começa, mostrado por alguns segundos */
  banner: { txt: string; t: number } | null;
  /** número de trechos gerados */
  chunks: number;
  rand: () => number;
  over: boolean;
  /** recorde anterior (metros), para dizer se bateu */
  best: number;
}
export const EN: EndlessState = { cp: 0, time: 0, cps: [], chunks: 0, rand: rng(1), over: false, best: 0, scene: 'campo', seaSide: 1, banner: null };

/** Metros percorridos (pela mesma escala do velocímetro: 290 km/h = velocidade base). */
export const meters = (z: number) => z * (KMH_BASE / 3.6) / ST.BASE_SPEED;
/** Recuo da largada: a câmera da introdução começa INTRO_Z atrás do carro e não pode sair do começo da pista. */
export const START_SEGS = 30;
export const distNow = () => meters(Math.max(0, ST.pos - START_SEGS * SEG));
export const fmtKm = (m: number) => fmtDist(m); // km ou milhas, conforme as unidades escolhidas

/** Tempo de referência para percorrer os segmentos [a, b): limite de curva com frenagem antecipada, sem nitro. */
function parTime(a: number, b: number) {
  const n = b - a,
    v = new Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(1, cornerLimit(ST.segs[a + i].curve));
  const br = Math.abs(ST.BRAKE_NEW) * 0.55 / ST.MAX_SPEED,
    d = SEG / ST.MAX_SPEED;
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * br * d));
  let t = 0;
  for (let i = 0; i < n; i++) t += SEG / (Math.max(0.25, v[i]) * ST.MAX_SPEED);
  return t;
}

let prevCp: { idx: number; bonus: number; scene: Scenery } | null = null;
/** Paisagem de cada trecho. */
export type Scenery = 'campo' | 'praia' | 'canion' | 'deserto';
export const sceneryName = (s: Scenery) => t('sc_' + s);
/** Folga de tempo sobre o tempo de referência do trecho (tuning.json > infinito.folgaInicio/folgaFim). Calibrada pelo
 *  Victor no Nuuvem: ele faz 33,3 s numa volta cuja referência é 36,9 s (0,90 da referência). */
/** Distância mínima entre trechos especiais (segmentos). */
const GAP = 50;

/** Gera um trecho de CP_LEN segmentos no fim da pista e põe um checkpoint no fim. É um gerador: cada yield é uma etapa
 *  (pista, trechos especiais, cenário, acabamento) feita num quadro diferente, para não engasgar. */
function* genChunk(): Generator<void, void, void> {
  const r = EN.rand,
    lv = Math.min(EN.chunks, MAX_LEVEL) / MAX_LEVEL,
    a = ST.segs.length,
    end = a + CP_LEN,
    cpIdx = end - 2,
    straights: [number, number][] = [],
    curves: [number, number, number][] = [];
  const pick = <V,>(arr: V[]) => arr[Math.floor(r() * arr.length)];
  const scene: Scenery = EN.chunks === 0 ? 'campo' : pick<Scenery>(['campo', 'praia', 'canion', 'deserto'].filter(x => x !== EN.scene) as Scenery[]);
  EN.chunks++;
  // ---- 1. traçado ----
  const curvy = scene === 'canion' ? 0.15 : 0;
  while (ST.segs.length < end - 40) {
    const left = end - 40 - ST.segs.length,
      kind = r();
    if (kind < 0.12 + 0.1 * lv && scene !== 'praia' && left > 520) {
      // rampa + platô: subida (ou descida) longa e constante, trecho plano e volta (mais íngreme com a dificuldade)
      const up = Math.round(140 + r() * 100), hold = Math.round(80 + r() * 120), down = Math.round(140 + r() * 100),
        slope = (7 + r() * (5 + 6 * lv)) * (r() < 0.75 ? 1 : -1), rise = slope / 100 * up * 0.85,
        s0 = ST.segs.length;
      addRamp(up, rise);
      for (let k = 0; k < hold; k++) addSegment(0, lastY());
      addRamp(down, -rise);
      straights.push([s0, ST.segs.length]);
    } else if (kind < 0.3 - 0.12 * lv - curvy) {
      const n = Math.min(left, Math.round(60 + r() * (150 - 80 * lv))),
        s0 = ST.segs.length;
      addRoad(Math.round(n / 3), Math.round(n / 3), n - 2 * Math.round(n / 3), 0, (r() - 0.5) * (scene === 'praia' ? 8 : 20 + 30 * lv));
      straights.push([s0, ST.segs.length]);
    } else if (kind < 0.85) {
      const c = (r() < 0.5 ? -1 : 1) * (1.5 + r() * (2 + 3.5 * lv)),
        hold = Math.round(25 + r() * (60 - 25 * lv)),
        e = Math.round(15 + r() * 20),
        s0 = ST.segs.length;
      if (2 * e + hold > left) break;
      addRoad(e, hold, e, c, (r() - 0.5) * (scene === 'praia' ? 10 : 25 + 40 * lv));
      curves.push([s0, ST.segs.length, c]);
    } else {
      const c = 1.5 + r() * (1.5 + 3 * lv),
        e = Math.round(14 + r() * 12),
        hold = Math.round(18 + r() * (35 - 15 * lv)),
        s0 = ST.segs.length;
      if (4 * e + 2 * hold > left) break;
      const sg = r() < 0.5 ? -1 : 1;
      addRoad(e, hold, e, sg * c, (r() - 0.5) * 20);
      curves.push([s0, ST.segs.length, sg * c]);
      const s1 = ST.segs.length;
      addRoad(e, hold, e, -sg * c, (r() - 0.5) * 20);
      curves.push([s1, ST.segs.length, -sg * c]);
    }
  }
  {
    const s0 = ST.segs.length;
    while (ST.segs.length < end) addSegment(0, lastY());
    straights.push([s0, ST.segs.length]);
  }
  EN.scene = scene;
  yield;
  // ---- 2. trechos especiais, sem sobreposição ----
  // blocked[lado][i]: lado ocupado por um trecho especial (nenhum objeto pode ficar ali). used: faixas exclusivas.
  const blocked = [new Uint8Array(CP_LEN), new Uint8Array(CP_LEN)],
    used: [number, number][] = [[cpIdx - 8, end]];
  const free = (s: number, e: number) => s >= a + 30 && e <= cpIdx - 20 && used.every(([u0, u1]) => e + GAP < u0 || s - GAP > u1);
  const block = (s: number, e: number, sides: number[]) => {
    for (const sd of sides) for (let i = Math.max(a, s); i < Math.min(end, e); i++) blocked[sd < 0 ? 0 : 1][i - a] = 1;
  };
  const reserve = (s: number, e: number, sides: number[]) => {
    used.push([s, e]);
    block(s, e, sides);
  };
  block(cpIdx - 8, end, [-1, 1]);
  // ponte (só fora do cânion e do deserto)
  const longS = straights.filter(([s, e]) => e - s >= 160);
  if ((scene === 'campo' || scene === 'praia') && longS.length && r() < 0.25 + 0.35 * lv) {
    const [s, e] = pick(longS),
      high = scene === 'campo' && r() < 0.5 && e - s >= 220,
      z0 = s + (high ? 45 : 25),
      z1 = e - (high ? 45 : 25);
    if (free(z0 - RAIL_EXT, z1 + RAIL_EXT)) {
      setZone(z0, z1, high ? 'highbridge' : 'bridge');
      reserve(z0 - RAIL_EXT, z1 + RAIL_EXT, [-1, 1]);
      // às vezes, no campo, a ponte baixa passa ao pé de uma encosta com cascata (de um lado só)
      if (!high && scene === 'campo' && r() < 0.35) addCliff(z0 - 10, z1 + 10, r() < 0.5 ? -1 : 1, 'rock');
    }
  }
  // túnel (não na praia)
  if (scene !== 'praia' && r() < (scene === 'canion' ? 0.5 : 0.2 + 0.3 * lv)) {
    for (let tries = 0; tries < 6; tries++) {
      const s = a + 120 + Math.floor(r() * (CP_LEN - 450)),
        e = s + 120 + Math.floor(r() * 160);
      if (!free(s - 10, e + 4)) continue;
      // galeria (aberta de um lado) no campo e no cânion; a fachada de morro verde só combina com o campo
      const g = r();
      setTunnel(s, e, g < 0.35 ? (g < 0.175 ? 'galeriaL' : 'galeriaR') : scene === 'campo' && r() < 0.5 ? 'mountain' : 'wall');
      reserve(s - 10, e + 4, [-1, 1]);
      break;
    }
  }
  // túnel de árvores (só no campo)
  if (scene === 'campo' && r() < 0.3 + 0.2 * lv) {
    for (let tries = 0; tries < 6; tries++) {
      const s = a + 120 + Math.floor(r() * (CP_LEN - 450)),
        e = s + 150 + Math.floor(r() * 120);
      if (!free(s - 10, e + 10)) continue;
      setZone(s, e, 'canopy');
      reserve(s - 10, e + 10, [-1, 1]);
      break;
    }
  }
  // estreitamento (não bloqueia objetos, mas não divide espaço com outro trecho especial)
  if (lv > 0.2 && r() < 0.6 * lv) {
    for (let tries = 0; tries < 6; tries++) {
      const s = a + 150 + Math.floor(r() * (CP_LEN - 450)),
        e = s + 80 + Math.floor(r() * 120);
      if (!free(s - 25, e + 25)) continue;
      setWidth(s, e, 0.7, 25);
      reserve(s - 25, e + 25, []);
      break;
    }
  }
  // curvas: brita por fora das fortes; muro liso ou paredão por fora de algumas (cânion: paredão dos dois lados em todo o trecho)
  if (scene !== 'canion') for (const [s, e, c] of curves) {
    const out = c > 0 ? -1 : 1;
    if (!free(s, e)) continue;
    if (Math.abs(c) > 3 && r() < 0.5 && !(scene === 'praia' && out === EN.seaSide)) {
      setZone(s + 10, e - 5, 'gravel', out);
      reserve(s + 10, e - 5, [out]);
    } else if (r() < 0.15 + 0.25 * lv && !(scene === 'praia' && out === EN.seaSide)) {
      const rk = r(),
        kind = scene === 'campo' ? rk < 0.5 ? 'plain' : rk < 0.8 ? 'rock' : 'falls' : scene === 'deserto' ? 'canyon' : 'plain',
        both = (kind === 'falls' || kind === 'canyon') && r() < 0.3 && free(s, e);
      // cascata e cânion às vezes dos dois lados
      setZone(s, e, kind, both ? 0 : out);
      reserve(s, e, both ? [-1, 1] : [out]);
    }
  }
  if (scene === 'canion') {
    // paredões contínuos dos dois lados, interrompidos só onde há outro trecho especial
    let s = a + 30;
    while (s < cpIdx - 30) {
      while (s < cpIdx - 30 && !free(s, s + 1)) s++;
      let e = s;
      while (e < cpIdx - 30 && free(e, e + 1)) e++;
      e -= GAP;
      if (e - s > 40) {
        setZone(s, e, 'canyon', -1);
        setZone(s, e, 'canyon', 1);
        reserve(s, e, [-1, 1]);
      }
      s = e + GAP + 1;
    }
  }
  // chão: areia na praia e no deserto, terra no cânion; na praia, o mar de um lado em todo o trecho
  if (scene !== 'campo') for (let i = a; i < end; i++) ST.segs[i].biome = scene === 'canion' ? 'dirt' : 'sand';
  if (scene === 'praia') {
    const sd = EN.seaSide,
      k = sd < 0 ? 'L' : 'R';
    for (let i = a; i < end; i++) {
      const q = ST.segs[i];
      if (q.tunnel || q.wall && q.wall[k] || q.ground && q.ground[k]) continue;
      q.ground = q.ground || {};
      q.ground[k] = 'sea';
    }
  }
  yield;
  // ---- 3. cenário, só onde o lado está livre ----
  const put = (n: number, t: SpriteDef, off: number) => {
    if (!blocked[off < 0 ? 0 : 1][n - a]) addSprite(n, t, off);
  };
  const side = () => (r() < 0.5 ? -1 : 1);
  for (let n = a; n < end; n++) {
    if (scene === 'campo') {
      if (n % 6 === 0) {
        if (r() < 0.65) put(n, T[r() < .5 ? 'tree' : 'pine'], -(1.4 + r() * 2.2));
        if (r() < 0.65) put(n, T[r() < .5 ? 'tree' : 'pine'], 1.4 + r() * 2.2);
      }
      if (n % 7 === 3 && r() < 0.3) put(n, T.bush, side() * (1.08 + r() * 0.3));
      if (n % 23 === 11 && r() < 0.4) put(n, T.rock, side() * (1.1 + r() * 0.5));
    } else if (scene === 'praia') {
      const land = -EN.seaSide;
      if (n % 7 === 0 && r() < 0.75) put(n, T.palm, land * (1.4 + r() * 2.4));
      if (n % 19 === 5 && r() < 0.6) put(n, T.palm, -land * (1.25 + r() * (SEA_OFF - 0.45)));
      if (n % 11 === 4 && r() < 0.3) put(n, T.bush, land * (1.1 + r() * 0.4));
    } else if (scene === 'deserto') {
      if (n % 9 === 0 && r() < 0.6) put(n, T.cactus, side() * (1.3 + r() * 2.6));
      if (n % 15 === 7 && r() < 0.5) put(n, T.rock, side() * (1.15 + r() * 1.2));
    } else if (n % 13 === 0 && r() < 0.5) put(n, T.rock, side() * (1.15 + r() * 0.8));
    if (n % 140 === 70 && scene !== 'canion') put(n, T[BOARDS[Math.floor(n / 140) % BOARDS.length]], (Math.floor(n / 140) % 2 ? 1 : -1) * 1.1);
    if (n % 10 === 2) {
      put(n, T.post, -1.45);
      put(n, T.post, 1.45);
    }
  }
  // placas de curva: por fora das curvas fortes, só se aquele lado estiver livre
  for (const [s, , c] of curves) if (Math.abs(c) >= 3) for (const d of [-8, 0, 8]) {
    const n = s + d;
    if (n >= a && n < end) put(n, c > 0 ? T.chevR : T.chevL, (c > 0 ? -1 : 1) * 1.12);
  }
  yield;
  // ---- 4. checkpoint, cores e tempo ----
  for (const i of [cpIdx, cpIdx + 1]) ST.segs[i].color = ST.COL.CHECK;
  addSprite(cpIdx, T.archCP, 0, { cx: -0.5 });
  recolor(a, end);
  // o tempo deste trecho é entregue no checkpoint anterior (ou no começo, para o 1º trecho)
  const k0 = TU.infinito.folgaInicio, k1 = TU.infinito.folgaFim;
  const par = Math.round(parTime(a, end) * (k0 - (k0 - k1) * lv));
  if (prevCp) prevCp.bonus = par;
  else EN.time = par + TU.infinito.arrancada; // arrancada
  prevCp = { idx: cpIdx, bonus: 0, scene };
  EN.cps.push(prevCp);
  ST.trackLength = ST.segs.length * SEG;
  ST.maxPos = (ST.segs.length - DRAW_DIST - 5) * SEG;
}
/** Geração em andamento (uma etapa por quadro). */
let gen: Generator<void, void, void> | null = null;
function genNow() {
  const g = genChunk();
  while (!g.next().done);
}

// ---------- tráfego civil: carros mais lentos; ficam mais numerosos a cada checkpoint ----------
const trafficTarget = () => Math.min(TU.infinito.trafegoMaximo, TU.infinito.trafegoInicial + TU.infinito.trafegoPorCheckpoint * Math.min(EN.cp, MAX_LEVEL));
function spawnCar(zMin: number, zMax: number) {
  const r = EN.rand,
    z = zMin + r() * (zMax - zMin);
  if (z >= ST.maxPos) return;
  const s = findSeg(z),
    w = s.p1.world.w || 1,
    lanes = w < 0.8 ? [-0.4, 0.4] : [-0.66, 0, 0.66],
    imgs = [IMG.carR, IMG.carY, IMG.carB, IMG.carG],
    ci = Math.floor(r() * 4);
  const car: TrafficCar = {
    z,
    offset: lanes[Math.floor(r() * lanes.length)],
    speed: ST.MAX_SPEED * (TU.infinito.trafegoVelMin + r() * (TU.infinito.trafegoVelMax - TU.infinito.trafegoVelMin)),
    img: imgs[ci],
    ci,
    pct: 0
  };
  s.cars.push(car);
  ST.cars.push(car);
}
function manageTraffic() {
  const pz = ST.pos + ST.PLAYER_Z;
  // tira os que ficaram bem para trás
  for (let i = ST.cars.length - 1; i >= 0; i--) {
    const c = ST.cars[i];
    if (c.z < pz - 40 * SEG) {
      const s = findSeg(c.z),
        k = s.cars.indexOf(c);
      if (k >= 0) s.cars.splice(k, 1);
      ST.cars.splice(i, 1);
    }
  }
  // repõe à frente, fora da vista
  while (ST.cars.length < trafficTarget()) spawnCar(pz + (DRAW_DIST + 20) * SEG, pz + (DRAW_DIST + 400) * SEG);
}

export function startEndless() {
  CP_LEN = TU.infinito.trecho;
  MAX_LEVEL = TU.infinito.nivelMaximo;
  TOD_CPS = TU.infinito.horarioCheckpoints;
  audioInit();
  playMusic();
  for (const id of ['gpMenu', 'prMenu', 'gpResult', 'enResult', 'menu', 'result', 'pause']) show($(id), false);
  show(el.testPanel, false);
  ST.mode = 'endless';
  ST.gp = null;
  ST.segs = [];
  ST.sections = [];
  ST.stands = [];
  ST.loop = false;
  ST.pendingTunnels = [];
  ST.pendingWidths = [];
  ST.pendingZones = [];
  ST.pendingPit = null;
  ST.pitInfo = null;
  ST.finishIdx = 0;
  ST.finishZ = Infinity;
  ST.target = 0;
  Object.assign(EN, { cp: 0, time: 0, cps: [], chunks: 0, rand: rng(Date.now() % 100000), over: false, best: bestMeters(), scene: 'campo', seaSide: 1, banner: null });
  EN.seaSide = EN.rand() < 0.5 ? -1 : 1;
  prevCp = null;
  gen = null;
  // largada: reta curta com faixa quadriculada e pórtico
  for (let i = 0; i < 70 + START_SEGS; i++) addSegment(0, 0);
  for (const i of [40 + START_SEGS, 41 + START_SEGS]) ST.segs[i].color = ST.COL.CHECK;
  addSprite(40 + START_SEGS, T.archS, 0, { cx: -0.5 });
  genNow();
  genNow();
  recolor(0, 80 + START_SEGS);
  ST.loop = true; // resetRace não monta o tráfego da campanha numa pista em laço
  resetRace();
  ST.loop = false;
  ST.pos = START_SEGS * SEG; // com espaço atrás para a câmera da introdução (sem isso o carro parecia dar ré)
  ST.cars = [];
  for (const s of ST.segs) s.cars.length = 0;
  manageTraffic();
  applyTOD('endless');
  fit();
  startIntro();
}
/** A cada passo do jogo (modo infinito): relógio, checkpoints, geração da pista e tráfego. */
export function endlessTick(dt: number) {
  const pz = ST.pos + ST.PLAYER_Z,
    idx = Math.floor(pz / SEG);
  if (ST.state === 'race' && !EN.over) {
    EN.time -= dt;
    if (EN.time <= 0) {
      EN.time = 0;
      EN.over = true;
      ST.state = 'finished';
      ST.resultDelay = 3.5;
      ST.finCam = null;
      ST.finPend = false;
      ST.flash = { txt: t('timeUp'), t: 3.5 };
      sfx('lose');
    }
  }
  if (EN.banner && (EN.banner.t -= dt) <= 0) EN.banner = null;
  // checkpoint
  while (EN.cps.length && idx >= EN.cps[0].idx) {
    const c = EN.cps.shift()!;
    if (!EN.over) {
      EN.cp++;
      EN.time += c.bonus;
      ST.flash = { txt: t('cpBonus', c.bonus), t: 2 };
      if (EN.cps[0] && EN.cps[0].scene !== c.scene) EN.banner = { txt: sceneryName(EN.cps[0].scene), t: 2.5 };
      sfx('item');
    }
  }
  // gera mais pista antes que o fim apareça
  // gera o próximo trecho com bastante antecedência, uma etapa por quadro
  if (gen) {
    if (gen.next().done) gen = null;
  } else if (ST.segs.length - idx < 2 * CP_LEN) gen = genChunk();
  manageTraffic();
}

function bestMeters() {
  try {
    return parseFloat(localStorage.getItem(BEST_KEY) || '0') || 0;
  } catch (_) {
    return 0;
  }
}
/** Tela de resultado do modo infinito. */
export function showEndlessResults() {
  ST.state = 'results';
  const m = distNow(),
    rec = m > EN.best;
  if (rec) try {
    localStorage.setItem(BEST_KEY, String(m));
  } catch (_) {}
  $('enTitle').textContent = rec ? t('h.newRecord') : t('h.timeUp');
  $('enDist').textContent = fmtKm(m);
  $('enCp').textContent = String(EN.cp);
  $('enBest').textContent = fmtKm(Math.max(m, EN.best));
  show($('enResult'), true);
  $('btnEnAgain').focus();
}
