// Câmeras especiais (introdução e chegada) e transições de tela.
import { ST } from "../core/state";
import { sfx } from "../audio/audio";
import { CAM_H, SEG } from "../core/config";
import { clamp, lerp, pctRem } from "../core/util";
import { findSeg } from "./world";

// a câmera segue o carro até passar sob o pórtico da chegada e só então para (o pórtico não tapa a vista)
export function finCamUpdate() {
  if (!ST.finPend || ST.state !== 'finished' && ST.state !== 'results') return;
  const L = ST.trackLength,
    az = ST.mode === 'gp' ? SEG : ST.finishZ;
  let d = ST.pos - az;
  if (ST.loop) {
    d = (d % L + L) % L;
    if (d > L / 2) d -= L;
  }
  if (d > SEG * 0.6) {
    ST.finPend = false;
    freezeCam();
  }
}
export function freezeCam() {
  const q = findSeg(ST.pos + ST.PLAYER_Z),
    t = pctRem(ST.pos + ST.PLAYER_Z, SEG);
  ST.finCam = {
    z: ST.pos,
    y: lerp(q.p1.world.y, q.p2.world.y, t),
    x: ST.playerX
  };
}
// ---------- introdução: a câmera vem de trás e de cima até a visão de corrida; o nome do piloto aparece antes da contagem ----------
export const INTRO_MOVE = 2.6;
export const INTRO_DUR = 3.4;
export const INTRO_Z = 5000;
export function startIntro() {
  ST.state = 'intro';
  ST.introT = 0;
  ST.finCam = null;
  ST.finPend = false;
}
export function introCam() {
  if (ST.state !== 'intro') return {
    z: 0,
    h: 0
  };
  const u = clamp(ST.introT / INTRO_MOVE, 0, 1),
    k = 1 - (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  // a altura acompanha a distância para o carro ficar à vista: começa mais acima no quadro e desce até a posição de corrida
  const z = INTRO_Z * k,
    ratio = lerp(CAM_H / ST.PLAYER_Z, 0.75, k);
  return {
    z,
    h: (z + ST.PLAYER_Z) * ratio - CAM_H
  };
}
export function endIntro() {
  ST.state = 'countdown';
  ST.cd = 3;
  sfx('beep');
}
// ---------- transição de tela (persianas pixeladas) para entrar e sair do box ----------
export function startTrans(onMid: () => void) {
  ST.trans = {
    t: 0,
    dur: 0.3,
    phase: 'close',
    onMid
  };
}
export function updateTrans(dt: number) {
  if (!ST.trans) return;
  ST.trans.t += dt;
  if (ST.trans.t >= ST.trans.dur) {
    if (ST.trans.phase === 'close') {
      ST.trans.onMid();
      ST.trans.phase = 'open';
      ST.trans.t = 0;
    } else ST.trans = null;
  }
}
export function drawTrans() {
  if (!ST.trans) return;
  const p = ST.trans.phase === 'close' ? ST.trans.t / ST.trans.dur : 1 - ST.trans.t / ST.trans.dur,
    bh = 6,
    nb = Math.ceil(ST.H / bh);
  ST.ctx.fillStyle = '#0a0814';
  for (let b = 0; b < nb; b++) {
    const l = clamp(p * 1.5 - b / nb * 0.5, 0, 1),
      w = Math.round(l * (ST.W + 12));
    if (w <= 0) continue;
    const x = ST.W - w;
    ST.ctx.fillRect(x, b * bh, w, bh);
    if (w < ST.W) {
      ST.ctx.fillStyle = '#2a1f48';
      for (let k = 0; k < bh; k += 2) ST.ctx.fillRect(x - 2 - (k % 4 ? 2 : 0), b * bh + k, 2, 2);
      ST.ctx.fillStyle = '#0a0814';
    }
  }
}

// ================= Telas =================
export function init() {
  ST.finCam = null;
  // ---------- câmera da chegada: fica parada na linha e o carro (e os oponentes) seguem pela pista, como no Top Gear ----------
  ST.finPend = false;
  ST.introT = 0;
  ST.trans = null;
}
