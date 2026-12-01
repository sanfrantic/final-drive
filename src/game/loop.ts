// Passo de simulação e laço de quadros.
import { padRaceButtons } from "../input/input";
import { ST } from "../core/state";
import { crowdUpdate, engineUpdate, sfx, updateDuck } from "../audio/audio";
import { STEP } from "../core/config";
import { INTRO_DUR, drawTrans, endIntro, finCamUpdate, updateTrans } from "./camera";
import { update } from "./physics";
import { updatePit } from "./pit";
import { findSeg, nitro } from "./world";
import { gpTick } from "../race/ai";
import { endlessTick } from "../modes/endless";
import { quantize } from "../render/color";
import { BENCH, benchRecord, benchStep } from "../debug/bench";
import { raceScreensDraw, raceScreensTick } from "../ui/raceScreens";
import { updateCycle } from "../render/palette";
import { render } from "../render/render";
import { IMG, T } from "../render/sprites";
import { el, showResults } from "../ui/screens";
import { setupFrame } from "../ui/setupScreen";
import { attractDraw, attractTick } from "../ui/attract";
import { menuDraw, menuTick } from "../ui/mainMenu";
import { withUI } from "../render/ambient";
import { pauseBackdropReady } from "../ui/widgets";

export function tick(dt: number) {
  updateTrans(dt);
  if (ST.state === 'intro') {
    ST.introT += dt;
    if (ST.introT >= INTRO_DUR) endIntro();
  }
  if (ST.state === 'pit') updatePit(dt);
  T.stand.img = Math.floor(ST.tGlobal * 2.5) % 2 ? IMG.stand1 : IMG.stand0;
  ST.tGlobal += dt;
  for (const q of ST.parts) if (q.grav) q.vy += q.grav * dt;
  if ((nitro.active || ST.draft > 0.35) && ST.state !== 'paused') {
    // linhas de vento: com nitro, e mais ralas no vácuo
    for (let i = 0; i < (nitro.active ? 3 : ST.draft > 0.7 ? 2 : 1); i++) {
      let a = Math.random() * Math.PI * 2;
      if (Math.sin(a) > 0.55 && Math.abs(Math.cos(a)) < 0.6) a += Math.PI;
      ST.streaks.push({
        a,
        r: 35 + Math.random() * 45,
        v: 120 + Math.random() * 120,
        len: 3 + Math.random() * 5
      });
    }
  }
  for (const q of ST.streaks) {
    q.v *= 1 + dt * 3.2;
    q.r += q.v * dt;
  }
  if (ST.streaks.length) ST.streaks = ST.streaks.filter(q => q.r < ST.W);
  for (const q of ST.parts) {
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.life -= dt;
  }
  if (ST.parts.length) ST.parts = ST.parts.filter(q => q.life > 0);
  if (ST.shake > 0) ST.shake -= dt;
  if (ST.scrapeT > 0) ST.scrapeT -= dt;
  if (ST.goFlash > 0) ST.goFlash -= dt;
  if (ST.flash) ST.flash.t -= dt;
  if (ST.state === 'countdown') {
    const before = Math.ceil(ST.cd);
    ST.cd -= dt;
    if (Math.ceil(ST.cd) !== before && ST.cd > 0) sfx('beep');
    if (ST.cd <= 0) {
      ST.state = 'race';
      ST.goFlash = 0.9;
      sfx('go');
    }
  }
  if (ST.state === 'finished') {
    ST.resultDelay -= dt;
    if (ST.resultDelay <= 0) {
      showResults();
    }
  }
  attractTick(dt);
  menuTick(dt);
  update(dt);
  if (ST.mode === 'gp') gpTick(dt);
  if (ST.mode === 'endless') endlessTick(dt);
  finCamUpdate();
  updateCycle(false);
}

// ---------- perfil do jogador: nome, cor do carro e nomes dos adversários (guardados neste navegador) ----------
export function countColors() {
  const d = ST.ctx.getImageData(0, 0, ST.W, ST.H).data,
    set = new Set();
  for (let i = 0; i < d.length; i += 4) set.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]);
  return set.size;
}
export function frame(now: number) {
  const dt = Math.min(0.25, (now - ST.last) / 1000);
  ST.last = now;
  raceScreensTick(dt); // telas no canvas (corrida única, pausa, resultados): antes da simulação, ver ui/raceScreens.ts
  if (!ST.settingsOpen) padRaceButtons(); // pausa e recomeçar pelos botões escolhidos do controle
  if (BENCH.on) {
    benchStep(dt); // medição de desempenho: câmera andando pela seção, sem simulação
  } else if (ST.state === 'setup') {
    // tela de acerto: sem simulação; só a transição de saída anda
    updateTrans(dt);
  } else if (ST.state !== 'paused' && !ST.settingsOpen) {
    ST.acc += dt;
    let n = 0;
    while (ST.acc >= STEP && n < 8) {
      tick(STEP);
      ST.acc -= STEP;
      n++;
    }
    if (n === 8) ST.acc = 0;
  }
  const tDraw = performance.now();
  if (ST.state === 'setup') withUI(() => setupFrame(dt));
  else if (ST.state === 'paused' && !ST.settingsOpen && pauseBackdropReady()) {
    // pausa: o jogo parado já está guardado, escurecido, no fundo da janela (P134); não desenha a pista de novo
  } else if (ST.state !== 'menu' && ST.state !== 'gpmenu' && ST.state !== 'prmenu' || ST.settingsOpen) render(); // os menus têm fundo próprio
  attractDraw();
  withUI(uiDraw); // menus, pausa, resultados e transição por cima do jogo: cores fixas da interface
  quantize();
  if (BENCH.on) benchRecord(performance.now() - tDraw, dt);
  engineUpdate();
  crowdUpdate(dt);
  updateDuck();
  if (ST.cfg.debug) {
    ST.fps = ST.fps * 0.95 + (dt > 0 ? 1 / dt : 60) * 0.05;
    if (ST.frameN % 30 === 0) ST.colors = countColors();
    el.debug.textContent = ST.W + '×' + ST.H + ' · ' + Math.round(ST.fps) + ' fps · ' + ST.colors + ' cores na tela\nvolante ' + ST.steer.toFixed(2) + ' · centrífuga ' + ST.outF.toFixed(2) + ' · curva ' + findSeg(ST.pos + ST.PLAYER_Z).curve.toFixed(1);
  }
  ST.frameN++;
  requestAnimationFrame(frame);
}

// ================= Início =================
// a campanha antiga (A→B com tempo-alvo) fica guardada: aparece só com ?campanha=1 no endereço
export function init2() {
  ST.last = performance.now();
  ST.acc = 0;
  ST.fps = 60;
  ST.frameN = 0;
  // ================= Loop =================
  ST.colors = 0;
}

function uiDraw() {
  menuDraw();
  raceScreensDraw();
  drawTrans();
}
