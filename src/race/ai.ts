// Oponentes: traçado, frenagem, ultrapassagem, nitro, box, colisões e classificação.
import { applyAmbient, ambientId } from "../render/ambient";
import { climbG, easeSlope, gravAcc, powerAt, slopePct, weightK } from "../game/power";
import { T } from "../core/tuning";
import { t } from "../core/i18n";
import type { GpState, Rival, Standing, TimeOfDay } from "../core/types";
import { ST } from "../core/state";
import { audioInit, playMusic, sfx } from "../audio/audio";
import { SEG } from "../core/config";
import { clamp, fmt, pctRem } from "../core/util";
import { startIntro } from "../game/camera";
import { draftAt, draftEase, findSeg, nitro, nitroRecharge, resetRace } from "../game/world";
import { CAR_CW, RIVALS, diffOf, elasOf, fuelDurNow, gripOf, pc, rc, tireDurNow } from "./rules";
import { applyTOD } from "../render/palette";
import { RIVAL_N } from "../render/sprites";
import { recordLap, totalKey } from "./records";
import { ghostDiscard, ghostLapDone, ghostStart, ghostTick, practiceBest } from "./ghost";
import { buildCircuit } from "../track/plan";
import { FULL_MAX, cleanName, shortName } from "../ui/profile";
import { $ } from "../ui/dom";
import { el, fit, show } from "../ui/screens";

/** Qualificação (race/quali.ts): tempo e parciais da pole (referência na tela) e o aviso de volta completada. */
export const QH = { pole: null as { time: number; splits: number[]; name: string } | null, done: null as null | ((lap: number) => void) };
/** Na corrida única todos os carros da lista são oponentes. */
export const rivals = () => ST.cars as Rival[];
// limite de velocidade em curva (fração da velocidade máxima) usando a mesma física do jogador
export function cornerLimit(c: number) {
  c = Math.abs(c);
  if (c < 0.05) return 1.5;
  let lo = 0,
    hi = 1.6;
  for (let i = 0; i < 22; i++) {
    const sp = (lo + hi) / 2,
      au = Math.min(1, sp * 4) * (1 - ST.phys.fall * sp * sp);
    if (ST.phys.auth * au * 1.25 - c * sp * sp * ST.phys.out > 0) lo = sp;else hi = sp;
  }
  return lo;
}
export function buildEnv() {
  const N = ST.segs.length,
    env = ST.segs.map(q => Math.min(1.5, cornerLimit(q.curve)));
  const b = Math.abs(ST.BRAKE_NEW) * 0.55 / ST.MAX_SPEED,
    d = SEG / ST.MAX_SPEED;
  for (let p = 0; p < 2; p++) for (let i = N - 1; i >= 0; i--) {
    const nx = env[(i + 1) % N];
    env[i] = Math.min(env[i], Math.sqrt(nx * nx + 2 * b * d));
  }
  ST.vEnv = env;
  // trecho livre à frente: menor limite nos próximos 30 segmentos (decide o uso do nitro)
  ST.vStr = env.map((v, i) => {
    let m = 9;
    for (let k = 0; k < 30; k++) m = Math.min(m, env[(i + k) % N]);
    return m;
  });
  // traçado: por dentro das curvas que vêm pela frente
  ST.gpLine = ST.segs.map((q, i) => {
    let s = 0;
    for (let k = 4; k < 34; k++) s += ST.segs[(i + k) % N].curve;
    return clamp(s / 30 / 5, -1, 1) * 0.55;
  });
}
// a corrida única usa o horário escolhido no menu dela; ao voltar ao menu principal, volta o horário dos Ajustes
let todBefore: TimeOfDay | null = null;
export function restoreTod() {
  // volta ao ambiente neutro (menus, infinito, pista de testes) e ao horário dos Ajustes
  if (ambientId() !== 'neutral') applyAmbient('neutral');
  if (todBefore !== null || ambientId() !== 'neutral') applyTOD(todBefore !== null ? todBefore : ST.tod);
  todBefore = null;
}
/** Dados fixos de cada oponente (sorteados uma vez): a qualificação usa os mesmos na corrida. */
export interface RosterEntry { name: string; pace: number; cornerK: number; accK: number; bias: number; react: number; aggr: number }
/** Sorteia os oponentes da corrida única (ritmo pela dificuldade; nomes da lista do perfil em ordem aleatória). */
export function makeRoster(n: number): RosterEntry[] {
  const d = diffOf(rc.diff), r = Math.random, paces: number[] = [];
  for (let i = 0; i < n; i++) paces.push(Math.min(1, n > 1 ? d.hi - (d.hi - d.lo) * (i / (n - 1)) + (r() - 0.5) * 0.015 : (d.lo + d.hi) / 2));
  paces.sort((a, b) => b - a);
  const names = ST.profile.rivals.slice(0, n).map((v, i) => cleanName(v, FULL_MAX) || RIVALS[i]).sort(() => r() - 0.5);
  return paces.map((pace, i) => ({
    name: names[i], pace,
    cornerK: d.ckLo + (d.ckHi - d.ckLo) * (d.hi > d.lo ? clamp((pace - d.lo) / (d.hi - d.lo), 0, 1) : 0.5), // os de ritmo maior também fazem curva melhor
    accK: 0.85 + (pace - 0.85),
    bias: (r() - 0.5) * 0.25,
    react: 0.15 + r() * 0.45,
    aggr: d.nitro * (0.8 + r() * 0.4)
  }));
}
/** Grid definido de fora (qualificação): oponentes já na ordem de largada e a posição do jogador (0 = pole). */
export interface GridSpec { roster: RosterEntry[]; playerSlot: number }
/** Volta lançada: distância antes da linha em que o carro aparece andando (segmentos). */
export const QUALI_RUNUP = 120;
/**
 * practice = treino (Time Attack); grid = largada definida pela qualificação; quali = a volta lançada de qualificação
 * (sem oponentes, uma volta, ver race/quali.ts).
 */
export function startGp(practice?: boolean, grid?: GridSpec, quali = false) {
  practice = practice === true || quali;
  // ambiente da pista (cores, céu, nuvens) e o horário escolhido no menu (corrida única e Time Attack)
  if (todBefore === null) todBefore = ST.tod;
  applyAmbient(rc.track);
  applyTOD(rc.tod);
  audioInit();
  playMusic();
  for (const id of ['menu', 'result']) show($(id), false);
  ST.mode = 'gp';
  buildCircuit();
  resetRace();
  show(el.testPanel, false);
  fit();
  const L = ST.trackLength,
    // grid: pares; sem qualificação, o mais rápido na frente e o jogador em último
    roster = practice ? [] : grid ? grid.roster : makeRoster(rc.opp),
    n = roster.length,
    pSlot = grid ? clamp(grid.playerSlot, 0, n) : n;
  const slot = (k: number) => ({
    dist: SEG * (3 + k * 4),
    x: k % 2 ? 0.42 : -0.42
  });
  ST.cars = [];
  for (const s of ST.segs) s.cars.length = 0;
  for (let i = 0; i < n; i++) {
    const R0 = roster[i],
      s = slot(i < pSlot ? i : i + 1),
      z = L - s.dist;
    const c: Rival = {
      z,
      offset: s.x,
      speed: 0,
      ci: i % RIVAL_N,
      pct: 0,
      name: R0.name,
      pace: R0.pace,
      cornerK: R0.cornerK,
      accK: R0.accK,
      bias: R0.bias,
      prog: -s.dist,
      lapsDone: 0,
      lapStart: 0,
      best: 0,
      finished: false,
      time: 0,
      stops: 0,
      fuel: 1,
      tire: 1,
      fuelLap: 0,
      fuelAtLap: 1,
      pit: null,
      react: R0.react,
      dodgeX: 0,
      dodgeT: 0,
      ai: true,
      n: {
        tank: 1,
        active: false,
        empty: false,
        wait: 0,
        cool: 0
      },
      aggr: R0.aggr,
      secT: [],
      bumpT: 0,
      draft: 0
    };
    findSeg(z).cars.push(c);
    ST.cars.push(c);
  }
  const ps = slot(pSlot);
  ST.pos = ((L - ps.dist - ST.PLAYER_Z) % L + L) % L;
  ST.playerX = ps.x * (findSeg(ST.pos + ST.PLAYER_Z).p1.world.w || 1);
  ST.gp = {
    prog: -ps.dist,
    lastPos: ST.pos,
    time: 0,
    lapsDone: 0,
    lapStart: 0,
    best: 0,
    last: 0,
    finished: false,
    finishOrder: [],
    stops: 0,
    place: n + 1,
    prevPlace: n + 1,
    started: false,
    practice,
    secB: [0, ...((ST.TRACKS[rc.track] || {}).sectors || [1 / 3, 2 / 3])].map(f => f * L),
    secT: [],
    split: { ahead: null, behind: null, self: null },
    curSplits: [],
    bestSplits: null,
    partial: false,
    quali
  };
  if (quali) {
    // volta lançada: o carro aparece QUALI_RUNUP segmentos antes da linha, já andando; a volta conta ao cruzar a linha
    const z0 = L - QUALI_RUNUP * SEG,
      q = findSeg(z0);
    ST.pos = ((z0 - ST.PLAYER_Z) % L + L) % L;
    ST.playerX = 0;
    ST.speed = Math.min(0.85, ST.vEnv[q.index] || 0.85) * ST.MAX_SPEED;
    ST.gp.prog = L - QUALI_RUNUP * SEG; // como no treino por setor: cruzar a linha fecha a "volta 0" (parcial) e abre a cronometrada
    ST.gp.lastPos = ST.pos;
    ST.gp.partial = true;
  } else if (practice) {
    ghostStart(rc.track);
    const pb = practiceBest(rc.track); // a melhor volta do treino continua depois de recomeçar
    if (pb) {
      ST.gp.best = pb.time;
      ST.gp.bestSplits = pb.splits;
    }
    // treino a partir de um setor: o carro aparece 40 segmentos antes da divisa, já andando (no limite seguro daquele trecho)
    if (pc.start > 0 && pc.start < ST.gp.secB.length) {
      const z0 = ST.gp.secB[pc.start] - 40 * SEG,
        q = findSeg(z0);
      ST.pos = ((z0 - ST.PLAYER_Z) % L + L) % L;
      ST.playerX = 0;
      ST.speed = Math.min(0.85, ST.vEnv[q.index] || 0.85) * ST.MAX_SPEED;
      ST.gp.prog = z0;
      ST.gp.lastPos = ST.pos;
      ST.gp.partial = true;
    }
  }
  // treino livre: sem oponentes, sem fim e sem introdução — sai acelerando
  if (practice) {
    ST.state = 'race';
    ST.goFlash = 0.9;
    sfx('go');
    ST.finCam = null;
    ST.finPend = false;
  } else startIntro();
}
// ---------- setores: a volta é dividida em até 3 trechos invisíveis; a diferença para o carro da frente e o de trás
// só aparece quando se passa por uma divisa (como na cronometragem da F1), medida pelo tempo real de cada um ali ----------
export const SPLIT_SHOW = 3;
/** Índice global da última divisa já passada (volta × setores + setor); -1 antes da largada. */
export function sectorIdx(gp: GpState, prog: number) {
  if (prog <= 0) return -1;
  const L = ST.trackLength,
    lap = Math.floor(prog / L),
    w = prog - lap * L;
  let j = 0;
  while (j + 1 < gp.secB.length && w >= gp.secB[j + 1]) j++;
  return lap * gp.secB.length + j;
}
/** Posição da divisa de índice global k, em distância desde a largada. */
const sectorProg = (gp: GpState, k: number) => Math.floor(k / gp.secB.length) * ST.trackLength + gp.secB[k % gp.secB.length];
/** Registra a passagem por divisas entre prog-d e prog (instante interpolado dentro do passo). */
function crossSectors(gp: GpState, rec: number[], prog: number, d: number, dt: number, onCross: (k: number) => void) {
  if (d <= 0) return;
  for (let k = sectorIdx(gp, prog - d) + 1; k <= sectorIdx(gp, prog); k++) {
    if (k < 0 || rec[k] !== undefined) continue;
    rec[k] = gp.time - dt * (prog - sectorProg(gp, k)) / d;
    if (k >= 1) onCross(k); // a primeira passagem pela linha (k = 0) só marca o início
  }
}
export function racersSorted() {
  const gp = ST.gp!;
  const all: Standing[] = rivals().map(c => ({
    c,
    prog: c.prog,
    fin: c.finished,
    t: c.time,
    ai: true
  }));
  all.push({
    c: null,
    prog: gp.prog,
    fin: gp.finished,
    t: gp.finTime,
    ai: false
  });
  all.sort((a, b) => a.fin && b.fin ? a.t! - b.t! : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog);
  return all;
}
export function gpTick(dt: number) {
  if (!ST.gp) return;
  const L = ST.trackLength;
  if (ST.state === 'race' || ST.state === 'pit' || ST.state === 'finished') {
    ST.gp.started = true;
    ST.gp.time += dt;
  }
  // progresso do jogador (inclui o salto da cena do box)
  let d = ((ST.pos - ST.gp.lastPos) % L + L) % L;
  if (d > L / 2) d -= L;
  ST.gp.prog += d;
  ST.gp.lastPos = ST.pos;
  {
    const gp = ST.gp;
    for (const k of ['ahead', 'behind', 'self'] as const) {
      const s = gp.split[k];
      if (s && (s.t -= dt) <= 0) gp.split[k] = null;
    }
    if (gp.practice) crossSectors(gp, gp.secT, gp.prog, d, dt, k => {
      // treino livre: compara com a mesma divisa da melhor volta
      const S = gp.secB.length,
        lap = Math.floor((k - 1) / S),
        j = k - lap * S,
        b0 = gp.bestSplits;
      if (gp.partial) {
        // volta parcial (treino começado num setor): compara o tempo de cada setor com o mesmo setor da melhor volta
        const prev = gp.secT[k - 1];
        if (prev !== undefined && b0 && b0[j] !== undefined) {
          const own = gp.secT[k] - prev,
            ref = b0[j] - (j > 1 ? b0[j - 1] : 0);
          gp.split.self = { name: t('sector', j), g: own - ref, t: SPLIT_SHOW };
        }
        return;
      }
      const el = gp.secT[k] - (lap === 0 ? 0 : gp.secT[lap * S]); // a 1ª volta conta desde a largada, como o tempo de volta oficial
      gp.curSplits[j] = el;
      const b = gp.bestSplits;
      gp.split.self = b && b[j] !== undefined ? { name: j === S ? t('lap') : t('sector', j), g: el - b[j], t: SPLIT_SHOW } : null;
      if (j === S) {
        if (!b || el < b[S]) gp.bestSplits = gp.curSplits.slice();
        gp.curSplits = [];
      }
    });
    else crossSectors(gp, gp.secT, gp.prog, d, dt, k => {
      const o = gp.order || [],
        a = o[gp.place - 2],
        ta = a && a.c ? a.c.secT[k] : undefined;
      gp.split.ahead = a && a.c && ta !== undefined ? { name: shortName(a.c.name), g: gp.secT[k] - ta, t: SPLIT_SHOW } : null;
      gp.split.behind = null;
    });
  }
  const lapsNow = Math.floor(ST.gp.prog / L);
  if (!ST.gp.finished && lapsNow > ST.gp.lapsDone && ST.gp.prog > 0) {
    ST.gp.lapsDone = lapsNow;
    const lt = ST.gp.time - ST.gp.lapStart;
    ST.gp.lapStart = ST.gp.time;
    const partial = ST.gp.partial;
    ST.gp.partial = false;
    let isBest = false;
    if (lapsNow >= 1 && ST.gp.time > 0.5 && !partial) {
      ST.gp.last = lt;
      isBest = !ST.gp.best || lt < ST.gp.best;
      if (isBest) ST.gp.best = lt;
      // recordes guardados (bloco RECORDES do menu): Time Attack, volta da qualificação e volta em corrida
      // ficam separados; a demonstração não conta
      if (!ST.demo) recordLap(ST.gp.quali ? 'qLap' : ST.gp.practice ? 'lap' : 'gpLap', rc.track, lt);
    }
    if (ST.gp.quali) {
      if (partial) ST.flash = { txt: t('timed'), t: 1.2 };
      else if (QH.done) QH.done(lt);
    } else if (ST.gp.practice) {
      if (partial) {
        ghostDiscard();
        ST.flash = { txt: t('timed'), t: 1.2 }; // a partir daqui a volta conta
      } else {
        ghostLapDone(isBest, ST.gp.best, ST.gp.bestSplits);
        if (lapsNow >= 1) ST.flash = {
          txt: t('lapTime', fmt(ST.gp.last)) + (isBest ? t('lapRecord') : ''),
          t: 1.6
        };
      }
      if (pc.nitroLap) {
        // opção do treino: nitro cheio a cada volta
        nitro.tank = 1;
        nitro.empty = false;
        nitro.wait = 0;
        nitro.cool = 0;
      }
    } else if (lapsNow >= rc.laps) {
      ST.gp.finished = true;
      ST.gp.finTime = ST.gp.time;
      ST.finalTime = ST.gp.time;
      // recorde de tempo total, por circuito e número de voltas
      if (!ST.demo) recordLap('gpTotal', totalKey(rc.track, rc.laps), ST.gp.time);
      ST.state = 'finished';
      ST.resultDelay = 4.5;
      ST.finCam = null;
      ST.finPend = true;
      const p = racersSorted().findIndex(o => !o.ai) + 1;
      ST.flash = {
        txt: p === 1 ? t('victory') : t('place', p),
        t: 2.6
      };
      sfx(p <= 3 ? 'win' : 'lose');
    } else if (lapsNow === rc.laps - 1) ST.flash = {
      txt: t('finalLap'),
      t: 1.6
    };else if (lapsNow >= 1) ST.flash = {
      txt: t('lapNofM', lapsNow + 1, rc.laps),
      t: 1.2
    };
  }
  if (ST.gp.started) updateRacers(dt);
  // depois dos oponentes, que refazem as listas de carros dos segmentos
  if (ST.gp.practice && !ST.gp.quali && (ST.state === 'race' || ST.state === 'pit')) ghostTick(ST.gp.time - ST.gp.lapStart, pc.ghost && !ST.gp.partial && ST.state === 'race');
  const order = racersSorted();
  ST.gp.order = order;
  ST.gp.place = order.findIndex(o => !o.ai) + 1;
  if (ST.gp.place < ST.gp.prevPlace && ST.state === 'race' && ST.gp.time > 3) sfx('item');
  ST.gp.prevPlace = ST.gp.place;
}
/**
 * Volta lançada de um oponente sozinho na pista (qualificação), com as mesmas regras de velocidade da corrida
 * (limite de curva, ritmo, nitro nas retas, aceleração, frenagem e gravidade), sem tráfego, box nem elástico.
 * Devolve o tempo da volta e os tempos acumulados em cada divisa (1..setores), como as parciais do jogador.
 */
export function simFlyingLap(e: RosterEntry, secB: number[]): { time: number; splits: number[] } {
  const L = ST.trackLength, dt = 1 / 60, WK = weightK(), S = secB.length, MAX = ST.MAX_SPEED;
  let z = L - QUALI_RUNUP * SEG, prog = -QUALI_RUNUP * SEG, gs = 0, t = 0, t0 = -1, nb = 1;
  let speed = Math.min(0.85, ST.vEnv[findSeg(z).index] || 0.85) * MAX;
  const nn = { tank: 1, active: false, empty: false, wait: 0, cool: 0 }, splits: number[] = [];
  for (let step = 0; step < 60 * 600; step++) {
    const seg = findSeg(z), i = seg.index;
    const tCurve = ST.vEnv[i] * e.cornerK;
    const canN = ST.vStr[i] * e.cornerK >= 1.05 && speed > MAX * 0.7 && !nn.empty && nn.tank > 0;
    nn.active = canN && (nn.active || nn.tank >= 1 - 0.85 * Math.min(1, e.aggr) && Math.random() < dt * (1 + 6 * e.aggr));
    if (nn.active) {
      nn.tank -= dt / ST.phys.nDur;
      nn.cool = ST.phys.nDelay;
      if (nn.tank <= 0) { nn.tank = 0; nn.active = false; nn.empty = true; nn.wait = ST.phys.nWait; }
    } else nitroRecharge(nn, dt);
    const top = e.pace * (nn.active ? ST.BASE_SPEED * ST.phys.nTop / MAX : 1);
    const tgt = Math.min(tCurve, top) * MAX;
    if (speed < tgt) {
      const cap = top * MAX;
      speed = Math.min(tgt, speed + (ST.ACCEL_NEW * powerAt(speed / MAX) * WK.acc * e.accK + (nn.active ? MAX * ST.phys.nAcc * (1 - 0.5 * speed / cap) : 0)) * dt);
    } else {
      const onlyTop = tCurve * MAX >= speed && tgt > MAX * 0.5;
      speed = Math.max(tgt, speed - (onlyTop ? MAX * ST.phys.nDecay * WK.decay : Math.abs(ST.BRAKE_NEW) * 0.8) * dt);
    }
    gs = easeSlope(gs, slopePct(seg), dt);
    const eng = ST.ACCEL_NEW * powerAt(speed / MAX) * WK.acc * e.accK;
    const g = climbG(gravAcc(gs), eng, speed / MAX);
    if (g < 0) speed = Math.max(0, speed + g * dt);
    else { const hi = top * MAX * (1 + WK.down); if (speed < hi) speed = Math.min(hi, speed + g * dt); }
    const dz = speed * dt;
    z = (z + dz) % L;
    const before = prog;
    prog += dz;
    t += dt;
    // cruzou a linha: a volta começa (tempo interpolado dentro do passo)
    if (t0 < 0 && before < 0 && prog >= 0) t0 = t - dt * (prog / Math.max(1e-6, dz));
    if (t0 >= 0) {
      while (nb < S && prog >= secB[nb]) { splits[nb] = t - t0 - dt * ((prog - secB[nb]) / Math.max(1e-6, dz)); nb++; }
      if (prog >= L) { const lap = t - t0 - dt * ((prog - L) / Math.max(1e-6, dz)); splits[S] = lap; return { time: lap, splits }; }
    }
  }
  return { time: 999, splits: [] };
}
export function updateRacers(dt: number) {
  const gp = ST.gp!;
  const L = ST.trackLength,
    N = ST.segs.length,
    E = elasOf(rc.elastic),
    pz = ((ST.pos + ST.PLAYER_Z) % L + L) % L;
  const pIn = ST.state !== 'pit';
  const pl = {
    z: pz,
    x: ST.playerX,
    speed: ST.speed,
    player: true
  };
  const fd = fuelDurNow(),
    td = tireDurNow(),
    fOn = rc.fuelOn,
    tOn = rc.tireOn;
  const xs = new Map();
  for (const c of rivals()) {
    const w = findSeg(c.z).p1.world.w || 1;
    xs.set(c, c.offset * w);
  }
  // cada carro tem a sua vaga no box; parado, ele encosta na vaga (à direita) e libera a faixa para quem passa
  const pitV = ST.MAX_SPEED * 0.6,
    WK = weightK(); // peso (todos os carros iguais por enquanto)
  for (const c of rivals()) {
    const seg = findSeg(c.z),
      i = seg.index,
      wm = seg.p1.world.w || 1,
      cx = c.offset * wm;
    if (c.react > 0) {
      c.react -= dt;
      continue;
    }
    // ---- decisão de parada no box (a 250 segmentos da entrada) ----
    if (ST.pitInfo && !c.pit && !c.finished && (fOn || tOn)) {
      const dIn = ((ST.pitInfo.entry - 150 - i) % N + N) % N;
      if (dIn < 3) {
        const remain = rc.laps * L - c.prog;
        const perLap = c.fuelLap || L / (ST.MAX_SPEED * 0.8) / fd;
        const needFuel = fOn && c.fuel < remain / L * perLap * 1.03 && c.fuel < perLap * 1.2;
        const needTire = tOn && c.tire < 0.3 && remain > L * 0.5;
        if (needFuel || needTire) c.pit = {
          ph: 'in',
          wait: 0
        };
      }
    }
    // ---- velocidade-alvo ----
    const tCurve = ST.vEnv[i] * c.cornerK * (tOn ? Math.sqrt(gripOf(c.tire)) : 1);
    // elástico: atrás do jogador, o oponente anda mais (em reta e em curva) e recarrega o nitro mais rápido; à frente, alivia.
    // Começa a agir com ~1% de volta de diferença e chega ao máximo com ~8% (uns 3 s). Na última volta, só o alívio de quem está na frente diminui.
    let ef = 1,
      behindK = 0;
    if (E > 0 && ST.gp && !gp.finished && !c.finished) {
      const gap = gp.prog - c.prog,
        k = clamp((Math.abs(gap) - T.elastico.comeca * L) / ((T.elastico.maximo - T.elastico.comeca) * L), 0, 1),
        last = c.prog > (rc.laps - 1) * L;
      if (gap > 0) {
        behindK = E * k;
        ef = 1 + T.elastico.ganhoAtras * behindK;
      } else ef = 1 - T.elastico.alivioFrente * E * k * (last ? T.elastico.ultimaVolta : 1);
    }
    // ---- nitro: mesmas regras do jogador; usa em trechos retos, com frequência conforme a dificuldade ----
    const nn = c.n;
    const canN = !c.pit && !c.finished && !(fOn && c.fuel <= 0) && c.react <= 0 && ST.vStr[i] * c.cornerK >= 1.05 && c.speed > ST.MAX_SPEED * 0.7 && !nn.empty && nn.tank > 0;
    // quanto maior a vontade (aggr), menos carga precisa para começar e mais rápido reage ao ver a reta
    const wantN = canN && (nn.active || nn.tank >= 1 - 0.85 * Math.min(1, c.aggr + behindK) && Math.random() < dt * (1 + 6 * c.aggr));
    nn.active = wantN;
    if (nn.active) {
      nn.tank -= dt / ST.phys.nDur;
      nn.cool = ST.phys.nDelay;
      if (nn.tank <= 0) {
        nn.tank = 0;
        nn.active = false;
        nn.empty = true;
        nn.wait = ST.phys.nWait;
      }
    } else {
      nitroRecharge(nn, dt);
      if (behindK > 0 && nn.cool <= 0 && !nn.empty) nn.tank = Math.min(1, nn.tank + dt / ST.phys.nRech * 1.5 * behindK); // elástico no nitro
    }
    // vácuo: mesma regra do jogador (atrás de oponentes ou do jogador)
    c.draft = draftEase(c.draft, !c.pit && c.speed > ST.MAX_SPEED * 0.5 ? draftAt(c.z, xs.get(c), c) : 0, dt);
    // com nitro, o mesmo teto do jogador (nTop sobre a velocidade base, não sobre a máxima)
    const top = c.pace * (nn.active ? ST.BASE_SPEED * ST.phys.nTop / ST.MAX_SPEED : 1) * (1 + ST.phys.vac * c.draft);
    let tg = Math.min(tCurve, top) * ef;
    if (c.finished) tg = Math.min(tg, 0.6);
    let tgt = tg * ST.MAX_SPEED;
    if (c.bumpT > 0) {
      c.bumpT -= dt;
      tgt = Math.min(tgt, c.speed);
    }
    if (fOn && c.fuel <= 0) tgt = Math.min(tgt, ST.MAX_SPEED * 0.3);
    // ---- box ----
    let lineX = (ST.gpLine[i] + c.bias) * wm;
    if (c.pit) {
      const q = seg.pit;
      const pi = ST.pitInfo!,
        pitStop = pi.entry + 12 + rivals().indexOf(c) % 7 * ((pi.lane - pi.entry - 30) / 7 | 0);
      if (c.pit.ph === 'in') {
        lineX = wm * 0.8;
        if (q) {
          lineX = (q.a + q.b) / 2 - (q.walled ? 0.2 : 0);
          tgt = Math.min(tgt, pitV);
          const dS = ((pitStop - i) % N + N) % N;
          if (dS < 80) tgt = Math.min(tgt, Math.max(ST.MAX_SPEED * 0.08, Math.sqrt(2 * Math.abs(ST.BRAKE_NEW) * 0.6 * dS * SEG)));
          if (dS < 1 || dS > N - 3) {
            c.pit.ph = 'stop';
            c.speed = 0;
            c.pit.wait = 0.5 + (tOn ? ST.phys.tireT : 0) + (fOn ? Math.max(0, 3 * (1 - c.fuel) + 0.2 - (tOn ? ST.phys.tireT : 0)) : 0);
          }
        }
      } else if (c.pit.ph === 'stop') {
        tgt = 0;
        c.speed = 0;
        lineX = q ? (q.a + q.b) / 2 + 0.3 : lineX;
        c.pit.wait -= dt;
        if (c.pit.wait <= 0) {
          c.pit.ph = 'out';
          if (fOn) c.fuel = 1;
          if (tOn) c.tire = 1;
          c.stops++;
        }
      } else {
        if (q) {
          lineX = (q.a + q.b) / 2 - (q.walled ? 0.2 : 0);
          tgt = Math.min(tgt, pitV);
        } else {
          c.pit = null;
        }
      }
    }
    // ---- carros à frente (outros oponentes e o jogador) ----
    if (!c.pit || c.pit.ph !== 'stop') {
      let blk = null,
        bd = Infinity,
        bx = 0,
        bs = 0;
      const look = (oz: number, ox: number, os: number) => {
        const dd = ((oz - c.z) % L + L) % L;
        if (dd > 0 && dd < SEG * 7 && Math.abs(ox - cx) < 0.42 && dd < bd) {
          bd = dd;
          blk = true;
          bx = ox;
          bs = os;
        }
      };
      for (const o of rivals()) if (o !== c) look(o.z, xs.get(o), o.speed);
      if (pIn) look(pl.z, pl.x, pl.speed);
      if (blk && bs < tgt * 0.995 && !c.pit) {
        // tenta ultrapassar pelo lado com espaço
        const lim = wm * 0.82,
          free = (x: number) => {
            if (Math.abs(x) > lim) return false;
            for (const o of rivals()) {
              if (o === c) continue;
              const dd = ((o.z - c.z) % L + L) % L;
              if ((dd < SEG * 8 || dd > L - SEG * 3) && Math.abs(xs.get(o) - x) < 0.42) return false;
            }
            if (pIn) {
              const dd = ((pl.z - c.z) % L + L) % L;
              if ((dd < SEG * 8 || dd > L - SEG * 3) && Math.abs(pl.x - x) < 0.42) return false;
            }
            return true;
          };
        const sides = [bx - 0.5, bx + 0.5].sort((a, b) => Math.abs(a - lineX) - Math.abs(b - lineX));
        const ok = sides.find(free);
        if (ok !== undefined && c.dodgeT <= 0) {
          c.dodgeX = ok;
          c.dodgeT = 1.4;
        } else if (c.dodgeT <= 0) tgt = Math.min(tgt, bs * (bd < SEG * 2.5 ? 0.96 : 1));
      }
      if (blk && bd < SEG * 2) tgt = Math.min(tgt, bs * 0.97);
    }
    // ---- aceleração ----
    if (c.speed < tgt) {
      const cap = top * ef * ST.MAX_SPEED;
      c.speed = Math.min(tgt, c.speed + (ST.ACCEL_NEW * powerAt(c.speed / ST.MAX_SPEED) * WK.acc * c.accK + (nn.active ? ST.MAX_SPEED * ST.phys.nAcc * (1 - 0.5 * c.speed / cap) : 0)) * dt);
    } else {
      const onlyTop = tCurve * ef * ST.MAX_SPEED >= c.speed && !c.pit && !(fOn && c.fuel <= 0) && tgt > ST.MAX_SPEED * 0.5;
      c.speed = Math.max(tgt, c.speed - (onlyTop ? ST.MAX_SPEED * ST.phys.nDecay * WK.decay : Math.abs(ST.BRAKE_NEW) * 0.8) * dt);
    }
    // gravidade: a mesma regra do jogador (subindo perde; descendo ganha, até um pouco acima do teto)
    c.gs = easeSlope(c.gs || 0, c.pit ? 0 : slopePct(seg), dt);
    const engAI = ST.ACCEL_NEW * powerAt(c.speed / ST.MAX_SPEED) * WK.acc * c.accK;
    if (!c.pit && (c.speed > 0 || engAI > 0)) {
      const g = climbG(gravAcc(c.gs), engAI, c.speed / ST.MAX_SPEED);
      if (g < 0) c.speed = Math.max(0, c.speed + g * dt);else {
        const hi = top * ef * ST.MAX_SPEED * (1 + WK.down);
        if (c.speed < hi) c.speed = Math.min(hi, c.speed + g * dt);
      }
    }
    // ---- movimento lateral ----
    if (c.dodgeT > 0) {
      c.dodgeT -= dt;
      lineX = c.dodgeX;
    }
    const nx = cx + clamp(lineX - cx, -1.3 * dt, 1.3 * dt);
    const ns = findSeg(c.z + c.speed * dt),
      nw = ns.p1.world.w || 1;
    const lim = c.pit || ns.pit ? 9 : Math.max(nw * 0.85, Math.abs(cx));
    c.offset = clamp(nx, -lim, lim) / nw;
    // ---- avanço, consumo e voltas ----
    const dz = c.speed * dt;
    c.z = (c.z + dz) % L;
    c.prog += dz;
    if (!gp.practice) crossSectors(gp, c.secT, c.prog, dz, dt, k => {
      // o carro logo atrás do jogador passou pela divisa: mostra quanto tempo depois dele
      const o = gp.order || [];
      if (o[gp.place] && o[gp.place].c === c && gp.secT[k] !== undefined) gp.split.behind = { name: shortName(c.name), g: c.secT[k] - gp.secT[k], t: SPLIT_SHOW };
    });
    if (fOn) c.fuel = Math.max(0, c.fuel - dt * (c.speed / ST.MAX_SPEED) * 0.92 * (nn.active ? 2.2 : 1) / fd);
    if (tOn) c.tire = Math.max(0, c.tire - dt * (c.speed / ST.MAX_SPEED) * 1.15 / td);
    const ld = Math.floor(c.prog / L);
    if (ld > c.lapsDone && c.prog > 0) {
      if (ld >= 1) {
        const lt = gp.time - c.lapStart;
        if (!c.best || lt < c.best) c.best = lt;
      }
      c.lapStart = gp.time;
      if (fOn) {
        if (c.fuelAtLap > c.fuel) c.fuelLap = c.fuelAtLap - c.fuel;
        c.fuelAtLap = c.fuel;
      }
      c.lapsDone = ld;
      if (ld >= rc.laps && !c.finished) {
        c.finished = true;
        c.time = gp.time;
      }
    }
  }
  // ---- colisões entre todos os carros (oponentes e jogador) ----
  // traseira: quem bate perde velocidade e o carro atingido ganha um pouco; lateral: os dois se afastam
  const B: { c: Rival | null; z: number; x: number; v: number }[] = rivals().map(c => ({
    c,
    z: c.z,
    x: c.offset * (findSeg(c.z).p1.world.w || 1),
    v: c.speed
  }));
  if (pIn) B.push({
    c: null,
    z: pz,
    x: ST.playerX,
    v: ST.speed
  });
  for (let a = 0; a < B.length; a++) for (let b = a + 1; b < B.length; b++) {
    const A = B[a],
      Bb = B[b];
    let d = ((Bb.z - A.z) % L + L) % L;
    if (d > L / 2) d -= L;
    if (Math.abs(d) >= ST.CAR_LEN) continue;
    const dx = Bb.x - A.x;
    if (Math.abs(dx) >= CAR_CW) continue;
    if (A.c && A.c.pit && A.c.pit.ph === 'stop' || Bb.c && Bb.c.pit && Bb.c.pit.ph === 'stop') continue;
    const back = d > 0 ? A : Bb,
      front = d > 0 ? Bb : A,
      ovz = (ST.CAR_LEN - Math.abs(d)) / ST.CAR_LEN,
      ovx = (CAR_CW - Math.abs(dx)) / CAR_CW,
      pl = !A.c || !Bb.c;
    if (ovx < ovz * 0.6) {
      // contato lateral
      const push = (CAR_CW - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
      A.x -= push;
      Bb.x += push;
      A.v *= 0.995;
      Bb.v *= 0.995;
      if (pl && ST.tGlobal - ST.lastScrape > 0.12) {
        sfx('scrape');
        ST.lastScrape = ST.tGlobal;
        ST.shake = Math.max(ST.shake, 0.08);
      }
    } else {
      // traseira: rebote — o da frente ganha velocidade, o de trás perde, e os dois são afastados para não ficarem grudados
      const dv = Math.max(0, back.v - front.v),
        kick = ST.MAX_SPEED * 0.03 + dv * 0.55;
      front.v = Math.min(ST.MAX_SPEED * 1.5, front.v + kick);
      back.v = Math.min(back.v, front.v * 0.82);
      back.z = ((front.z - ST.CAR_LEN * 1.35) % L + L) % L;
      if (back.c) back.c.bumpT = 0.8; // o oponente que bateu espera um pouco antes de acelerar de novo
      if (pl && ST.shake <= 0) {
        sfx('bump');
        ST.shake = 0.18;
      }
    }
  }
  for (const o of B) {
    if (o.c) {
      const w = findSeg(o.z).p1.world.w || 1;
      o.c.z = o.z;
      o.c.speed = o.v;
      o.c.offset = o.x / w;
    } else {
      let dz = ((o.z - pz) % L + L) % L;
      if (dz > L / 2) dz -= L;
      if (dz) ST.pos = ((ST.pos + dz) % L + L) % L;
      ST.speed = o.v;
      ST.playerX = o.x;
    }
  }
  for (const s of ST.segs) s.cars.length = 0;
  for (const c of rivals()) {
    c.pct = pctRem(c.z, SEG);
    findSeg(c.z).cars.push(c);
  }
}

// ================= Fundo (camadas de parallax) =================
