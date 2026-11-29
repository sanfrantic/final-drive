// Estado da corrida, tráfego e reinício.
import type { Car, NitroState } from "../core/types";
import { ST } from "../core/state";
import { SEG, gpuCanvas } from "../core/config";
import { rng } from "../core/util";
import { tireActive } from "../race/rules";
import { IMG } from "../render/sprites";

export const nitro: NitroState = {
  tank: 1,
  active: false,
  empty: false,
  wait: 0,
  cool: 0
};
// Recarga do nitro, igual para o jogador e os oponentes. Enquanto está em uso, a espera 'cool' fica cheia;
// depois de soltar, ela corre e só então a recarga começa. O acionamento não tem atraso: com carga, o nitro sai na hora.
export function nitroRecharge(n: NitroState, dt: number) {
  if (n.empty && n.wait > 0) n.wait -= dt;
  if (n.cool > 0) {
    n.cool -= dt;
    return;
  }
  if (!n.empty || n.wait <= 0) n.tank = Math.min(1, n.tank + dt / ST.phys.nRech);
  if (n.empty && n.wait <= 0 && n.tank >= ST.phys.nMin) n.empty = false;
}
// aderência dos pneus: 1 com pneus novos, cai até 1-tireLoss no fim da vida (curva progressiva, mais acentuada no final)
export function tireGrip() {
  if (!tireActive()) return 1;
  const w = 1 - ST.tire;
  return 1 - ST.phys.tireLoss * (0.55 * w + 0.45 * w * w * w);
}
export const findSeg = (z: number) => ST.segs[Math.floor(z / SEG) % ST.segs.length];
export function makeCars() {
  for (const s of ST.segs) s.cars.length = 0;
  ST.cars = [];
  if (ST.loop && !ST.testTraffic) return;
  const r = rng(99),
    imgs = [IMG.carR, IMG.carY, IMG.carB, IMG.carG],
    count = ST.loop ? ST.testTraffic : 24;
  for (let i = 0; i < count; i++) {
    const z = ST.loop ? (60 + r() * (ST.segs.length - 80)) * SEG : (60 + r() * (ST.finishIdx - 160)) * SEG,
      offset = [-0.66, 0, 0.66][Math.floor(r() * 3)],
      sp = ST.MAX_SPEED * (0.35 + r() * 0.3);
    const car = {
      z,
      offset,
      speed: sp,
      img: imgs[i % 4],
      ci: i % 4,
      pct: 0
    };
    findSeg(z).cars.push(car);
    ST.cars.push(car);
  }
}
// ---------- vácuo: logo atrás de outro carro, alinhado com ele, o ar mais leve deixa passar da velocidade máxima ----------
/** Força do vácuo (0 a 1) para quem está em z (frente do carro) e x (posição lateral no mundo, em larguras da pista),
 *  olhando os carros à frente: mais forte quanto mais perto. 'self' é ignorado. O jogador entra como líder possível. */
export function draftAt(z: number, x: number, self: Car | null) {
  const L = ST.trackLength,
    R = ST.phys.vacLen * SEG;
  let best = 0;
  const look = (oz: number, ox: number) => {
    let d = oz - z;
    if (ST.loop) d = (d % L + L) % L;
    if (d <= SEG * 0.5 || d >= R || Math.abs(ox - x) > ST.phys.vacLargura) return;
    // força total até 'vacCheio' do alcance; depois enfraquece em linha reta até o fim do alcance
    const full = R * ST.phys.vacCheio;
    best = Math.max(best, d <= full ? 1 : 1 - (d - full) / Math.max(1, R - full));
  };
  for (const c of ST.cars) if (c !== self) look(c.z, c.offset * (findSeg(c.z).p1.world.w || 1));
  if (self) look(ST.pos + ST.PLAYER_Z, ST.playerX);
  return best;
}
/** Aproxima o valor atual do vácuo do alvo (tuning.json > fisica.vacSubida / vacQueda, por segundo). */
export const draftEase = (cur: number, want: number, dt: number) => want > cur ? Math.min(want, cur + dt * ST.phys.vacSubida) : Math.max(want, cur - dt * ST.phys.vacQueda);
export function resetRace() {
  ST.draft = 0;
  ST.fuel = 1;
  ST.tire = 1;
  ST.pitDone = false;
  ST.pit = null;
  ST.streaks = [];
  ST.yawV = 0;
  ST.pitchV = 0;
  ST.todStep = -1; // horários que mudam recomeçam do início
  ST.susp = 0;
  ST.suspV = 0;
  ST.roll = 0;
  nitro.tank = 1;
  nitro.active = false;
  nitro.empty = false;
  nitro.wait = 0;
  nitro.cool = 0;
  ST.pos = ST.mode === 'race' ? ST.RACE_Z0 : 0;
  ST.playerX = 0;
  ST.speed = 0;
  ST.steer = 0;
  ST.outF = 0;
  ST.lapTime = 0;
  ST.curSec = -1;
  ST.secStat = null;
  ST.raceTime = 0;
  ST.items = 0;
  ST.offroad = false;
  ST.flash = null;
  ST.offs = {
    sky: 0,
    mtn: 0,
    hill: 0
  };
  for (const s of ST.segs) for (const sp of s.sprites) if (sp.item) sp.taken = false;
  makeCars();
}

// ================= Corrida única: circuito, oponentes e posições =================
// rc = configuração escolhida pelo jogador no menu; gp = estado da corrida em andamento.
export function init() {
  ST.W = 384;
  ST.H = 216;
  ST.canvas = document.getElementById('screen') as HTMLCanvasElement;
  // ================= Estado =================
  // o tipo do canvas (CPU ou placa de vídeo) é fixado aqui, na primeira vez que o contexto é criado
  ST.ctx = ST.canvas.getContext('2d', {
    willReadFrequently: !gpuCanvas()
  })!;
  ST.state = 'menu';
  ST.pos = 0;
  ST.playerX = 0;
  ST.speed = 0;
  ST.raceTime = 0;
  ST.items = 0;
  ST.offroad = false;
  ST.cd = 0;
  ST.goFlash = 0;
  ST.finalTime = 0;
  ST.resultDelay = 0;
  ST.scrapeT = 0;
  ST.scrapeSide = 0;
  ST.lastScrape = 0;
  ST.groundNow = 'grass';
  ST.streaks = [];
  ST.brakeOn = false;
  ST.yawV = 0;
  ST.pitchV = 0;
  ST.lastBX = 0;
  ST.lastBY = 0;
  ST.fuel = 1;
  ST.tire = 1;
  ST.pit = null;
  ST.pitDone = false;
  ST.pendingPit = null;
  ST.pitTap = false;
  ST.parts = [];
  ST.slip = 0;
  ST.slipDir = 1;
  ST.lastPX = 0;
  ST.lastPY = 0;
  ST.susp = 0;
  ST.suspV = 0;
  ST.roll = 0;
  ST.vertK = 0;
  ST.lastGas = false;
  ST.cars = [];
  ST.offs = {
    sky: 0,
    mtn: 0,
    hill: 0
  };
  ST.flash = null;
  ST.shake = 0;
  ST.tGlobal = 0;
  ST.steerDir = 0;
  ST.steer = 0;
  ST.outF = 0;
  ST.testTraffic = 0;
  ST.draft = 0;
}
