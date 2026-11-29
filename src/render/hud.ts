// Carro do jogador e informações na tela.
import { carBands, fxBegin, fxEnd } from "./carLight";
import { fmtShort, fmtSpeed } from "../core/units";
import { t } from "../core/i18n";
import { ST } from "../core/state";
import { CP_LEN, EN, distNow, fmtKm } from "../modes/endless";
import { KMH_BASE, SEG } from "../core/config";
import { clamp, fmt } from "../core/util";
import { INTRO_MOVE } from "../game/camera";
import { findSeg, nitro } from "../game/world";
import { fuelActive, tireActive } from "../race/rules";
import { text, textW } from "./font";
import { P } from "./palette";
import { drawParts } from "./render";
import { IMG, R, SLICES, WHEEL_F, WHEEL_R } from "./sprites";
import { TIRE, curModel, sliceStep, tireSpan } from "./carModels";
import { gpHud } from "../ui/gpScreens";
import { playerName } from "../ui/profile";

export function drawPlayer() {
  const v = ST.cfg.model === 'new' ? ST.steer : ST.steerDir;
  let img = v < -0.6 ? IMG.playerLL : v < -0.15 ? IMG.playerL : v > 0.6 ? IMG.playerRR : v > 0.15 ? IMG.playerR : IMG.player;
  if (ST.cfg.tireFx && ST.slip > 0.35) img = ST.slipDir > 0 ? IMG.driftR : IMG.driftL;
  const bounce = ST.offroad && ST.speed > 0 ? Math.floor(ST.tGlobal * 20) % 2 : 0;
  const sx = ST.shake > 0 ? Math.floor(ST.tGlobal * 40) % 2 ? 1 : -1 : 0;
  const vib = ST.cfg.vibe && ST.speed > ST.MAX_SPEED * 0.8 && ST.state !== 'paused' ? Math.floor(ST.tGlobal * (nitro.active ? 45 : 30)) % 2 * (nitro.active ? 2 : 1) : 0;
  if (ST.cfg.stack) img = IMG.player;
  // carro em fatias com modelo (pode ser maior que 64x32): mesma base de tela, centralizado
  const m = ST.cfg.stack ? curModel() : null,
    cw = m ? m.w : img.w,
    ch = m ? m.h : 32;
  const px = Math.round(ST.W / 2 - cw / 2) + sx,
    wy = ST.H - ch - Math.round(ST.H * 0.03) - bounce;
  const bx = px + Math.round(ST.roll),
    by = wy + Math.round(ST.susp) - vib,
    cx = Math.round(ST.W / 2 - 32) + sx + Math.round(ST.roll);
  // sombra e luz do trecho sobre o carro (render/carLight.ts): só quando há algo no trecho
  const fxB = ST.cfg.stack ? carBands(ST.pos + ST.PLAYER_Z, ST.playerX) : null,
    fxTop = by - (m ? sliceStep(m).up * (IMG.slices.length - 1) : 0.55 * SLICES) - 2;
  if (m && IMG.carShadow) {
    // sombra em xadrez no asfalto, centrada no meio do carro (sem suspensão); fica fora do efeito de luz
    const st = sliceStep(m), n = IMG.slices.length, yp = ST.yawV * st.side, dyp = st.up;
    ST.ctx.drawImage(IMG.carShadow, px - 2 + Math.round(yp * (n - 1) / 2), wy + ch - IMG.carShadow.height + 1 + Math.round(-dyp * (n - 1) / 2));
  }
  if (fxB) fxBegin(px - 40, fxTop - 6, cw + 80, wy + ch + 8 - (fxTop - 6));
  if (m && IMG.carShadow) {
    const st = sliceStep(m), n = IMG.slices.length, yp = ST.yawV * st.side, dyp = st.up;
    for (let i = n - 1; i >= 0; i--) {
      if (i === m.wheelF) ST.ctx.drawImage(IMG.wheelSlice, px + Math.round(yp * i + ST.steer * 2 * st.k), wy + Math.round(-dyp * i));
      if (i === m.wheelR) ST.ctx.drawImage(IMG.wheelSlice, px + Math.round(yp * i), wy + Math.round(-dyp * i));
      ST.ctx.drawImage(IMG.slices[i], bx + Math.round(yp * i), by + Math.round(-dyp * i + ST.pitchV * i * st.k));
    }
  } else if (ST.cfg.stack) {
    const yp = ST.yawV * 1.7,
      dyp = 0.55;
    // sombra no chão sob o carro inteiro: uma faixa por fatia, sem suspensão (fica no asfalto)
    // sombra sólida em cinza-azulado escuro (mais clara que os pneus, para eles se destacarem)
    const shs = [];
    for (let i = SLICES - 1; i >= 0; i--) {
      const tp = i >= 8 ? (i - 7) * 2 : 0;
      shs.push([px + 1 + tp + Math.round(yp * i), wy + 27 + Math.round(-dyp * i), 62 - 2 * tp, 5]);
    }
    for (const [x, y, w, h] of shs) R(ST.ctx, P.dark, x + 1, y + 1, w - 2, h - 2);
    for (let i = SLICES - 1; i >= 0; i--) {
      if (i === WHEEL_F) ST.ctx.drawImage(IMG.wheelSlice, px + Math.round(yp * i + ST.steer * 2), wy + Math.round(-dyp * i));
      if (i === WHEEL_R) ST.ctx.drawImage(IMG.wheelSlice, px + Math.round(yp * i), wy + Math.round(-dyp * i));
      ST.ctx.drawImage(IMG.slices[i], bx + Math.round(yp * i), by + Math.round(-dyp * i + ST.pitchV * i));
    }
  } else {
    ST.ctx.drawImage(img.wheels, px, wy);
    ST.ctx.drawImage(img.body, bx, by);
  }
  if (fxB) fxEnd(fxB, fxTop, wy + ch);
  if (ST.brakeOn) {
    const ox = bx + Math.round((img.w - 64) / 2);
    // modelo em fatias: acende os pixels das próprias lanternas
    if (m && IMG.brakeLit) ST.ctx.drawImage(IMG.brakeLit, bx, by);
    else for (const lx of [4, 48]) {
      R(ST.ctx, '#ff2a1a', ox + lx, by + 15, 12, 6);
      R(ST.ctx, '#ff7860', ox + lx + 1, by + 16, 10, 4);
      R(ST.ctx, '#fff0d8', ox + lx + 2, by + 17, 4, 1);
    }
  }
  // pneus traseiros na tela (fumaça, grama, faíscas)
  if (m) {
    const st = sliceStep(m), sp = tireSpan(m), yp = ST.yawV * st.side;
    TIRE.l = px + Math.round(yp * m.wheelR) + sp.l;
    TIRE.r = px + Math.round(yp * m.wheelR) + sp.r;
    TIRE.y = wy + sp.y - Math.round(st.up * m.wheelR);
  } else {
    TIRE.l = px + 10;
    TIRE.r = px + 54;
    TIRE.y = wy + 29;
  }
  // efeitos (fumaça, faíscas) usam um quadro de 64x32 centrado e apoiado no chão
  ST.lastPX = Math.round(ST.W / 2 - 32) + sx;
  ST.lastPY = wy + ch - 32;
  const py = by;
  ST.lastBX = bx;
  ST.lastBY = by;
  // nitro: o fogo sai para trás, em direção à câmera — miolo na boca do escapamento + labaredas que crescem ao se aproximar
  if (nitro.active) {
    const exs = m && m.exhaust.length ? m.exhaust : [[21, 24], [42, 24]];
    for (const [exo, eyo] of exs) {
      const ex = bx + exo,
        ey = by + eyo,
        j = Math.random() < 0.5 ? 1 : 0;
      R(ST.ctx, '#ff7a20', ex - 3 - j, ey - 1, 6 + 2 * j, 4 + j);
      R(ST.ctx, '#ffd040', ex - 2, ey - 1, 4, 3 + j);
      R(ST.ctx, '#e8f8ff', ex - 1, ey, 2, 2);
    }
  }
  drawParts();
  if (ST.scrapeT > 0) {
    const ex = ST.scrapeSide > 0 ? px + cw - 2 : px + 1;
    for (let i = 0; i < 6; i++) {
      const c = Math.random() < 0.5 ? P.gold : P.white;
      R(ST.ctx, c, ex + Math.round((Math.random() - 0.5) * 6) - ST.scrapeSide * Math.round(Math.random() * 8), wy + ch - 4 - Math.round(Math.random() * ch * 0.3), 1, 1);
    }
  }
}
export function teleBars() {
  const bw = 80,
    x0 = ST.W - 6 - bw,
    cx = x0 + bw / 2,
    sc = bw / 2 / 5;
  let y = ST.H - 24;
  const bar = (label: string, val: number, col: string) => {
    text(ST.ctx, label, x0 - 20, y - 1, P.white);
    R(ST.ctx, P.black, x0, y, bw, 6);
    R(ST.ctx, P.dark, x0 + 1, y + 1, bw - 2, 4);
    const a = Math.round(clamp(val, -5, 5) * sc);
    if (a) R(ST.ctx, col, a < 0 ? cx + a : cx, y + 1, Math.abs(a), 4);
    const m = Math.round(ST.tele.maxF * sc);
    R(ST.ctx, P.white, cx - m, y - 1, 1, 8);
    R(ST.ctx, P.white, cx + m, y - 1, 1, 8);
    R(ST.ctx, P.rockL, cx, y, 1, 6);
    y += 10;
  };
  bar('DIR', ST.tele.steerF, P.grn);
  bar('CEN', -ST.tele.outF, P.rumR);
}
export function nitroHud() {
  const x0 = 6,
    y = ST.H - 22,
    bw = 44,
    blink = Math.floor(ST.tGlobal * 6) % 2;
  text(ST.ctx, t('nitro'), x0, y - 1, nitro.empty ? P.rumR : P.glass);
  const bx = x0 + 34;
  R(ST.ctx, P.black, bx - 1, y - 1, bw + 2, 7);
  R(ST.ctx, P.dark, bx, y, bw, 5);
  const col = nitro.empty ? P.rumR : nitro.active ? blink ? P.gold : P.white : nitro.cool > 0 && nitro.tank < 1 ? P.glassD : P.glass; // mais escura: recarga ainda não começou
  R(ST.ctx, col, bx, y, Math.round(bw * nitro.tank), 5);
  if (nitro.empty) {
    R(ST.ctx, P.white, bx + Math.round(bw * ST.phys.nMin), y - 1, 1, 7);
    if (blink) text(ST.ctx, t('recharge'), bx + bw + 4, y - 1, P.rumR);
  } else if (ST.draft > 0.35) text(ST.ctx, t('draft'), bx + bw + 4, y - 1, ST.draft > 0.7 ? P.gold : P.white);
}
export function hud() {
  const keep = ST.dark > 0 || ST.warm > 0 ? Object.assign({}, P) : null;
  if (keep) Object.assign(P, ST.P_DAY);
  hudInner();
  if (keep) Object.assign(P, keep);
}
// aviso 'PIT >' ao se aproximar da entrada do box com pneus gastos ou pouco combustível
export function pitArrow() {
  if (!ST.pitInfo || ST.state !== 'race') return;
  const need = tireActive() && ST.tire < 0.2 || fuelActive() && ST.fuel < 0.25;
  if (!need) return;
  const N = ST.segs.length,
    i = findSeg(ST.pos + ST.PLAYER_Z).index,
    d = ((ST.pitInfo.fork - i) % N + N) % N;
  if (d > 420 || d < 1) return;
  if (Math.floor(ST.tGlobal * 5) % 4 === 0 && d > 60) return;
  const s = 2,
    x = Math.round(ST.W * 0.66),
    y = Math.round(ST.H * 0.34);
  R(ST.ctx, P.black, x - 4, y - 4, textW(t('pit'), s) + 30, 22);
  R(ST.ctx, P.gold, x - 3, y - 3, textW(t('pit'), s) + 28, 20);
  R(ST.ctx, P.black, x - 2, y - 2, textW(t('pit'), s) + 26, 18);
  text(ST.ctx, t('pit'), x, y, P.gold, s);
  const ax = x + textW(t('pit'), s) + 6;
  for (let r = 0; r < 7; r++) {
    const w = r < 4 ? r + 1 : 7 - r;
    R(ST.ctx, P.gold, ax, y + r * 2, w * 2, 2);
  }
  text(ST.ctx, fmtShort(d * SEG * (KMH_BASE / 3.6) / ST.BASE_SPEED), x + 2, y + 20, P.white);
}
export function introCard() {
  const a = clamp((ST.introT - 0.6) / 0.4, 0, 1);
  if (a <= 0) return;
  const nm = playerName(),
    slide = Math.round((1 - a) * -ST.W),
    y = Math.round(ST.H * 0.2);
  const t1 = t('driver');
  text(ST.ctx, t1, Math.round(ST.W / 2 - textW(t1) / 2) + slide, y, P.gold);
  const ns = textW(nm, 2) <= ST.W - 12 ? 2 : 1; // nome comprido: em tamanho normal
  text(ST.ctx, nm, Math.round(ST.W / 2 - textW(nm, ns) / 2) + slide, y + 12, P.white, ns);
  if (ST.introT > INTRO_MOVE && Math.floor(ST.tGlobal * 3) % 2) text(ST.ctx, t('ready'), Math.round(ST.W / 2 - textW(t('ready'), 2) / 2), Math.round(ST.H * 0.42), P.gold, 2);
}
export function hudInner() {
  if (ST.state === 'menu' || ST.state === 'gpmenu' || ST.state === 'prmenu' || ST.state === 'title') return; // menu: só a pista ao fundo
  if (ST.state === 'intro') {
    introCard();
    return;
  }
  nitroHud();
  if (ST.loop) {
    if (ST.mode === 'gp') gpHud();else {
      text(ST.ctx, t('lap'), 6, 5, P.gold);
      text(ST.ctx, fmt(ST.lapTime), 6, 14, P.white, 2);
      text(ST.ctx, t('best') + ' ' + (ST.bestLap ? fmt(ST.bestLap) : '--:--.--'), 6, 33, P.white);
      const nm = ST.curSec >= 0 ? ST.sections[ST.curSec].name : t('straight');
      text(ST.ctx, nm, Math.round(ST.W / 2 - textW(nm) / 2), 5, P.gold);
    }
    text(ST.ctx, fmtSpeed(ST.speed / ST.BASE_SPEED * KMH_BASE), 6, ST.H - 12, nitro.active ? P.gold : P.white);
    if (ST.mode === 'test') teleBars();
    if (tireActive()) {
      const y = ST.H - 42,
        bw = 44,
        low = ST.tire < 0.2,
        blink = Math.floor(ST.tGlobal * 5) % 2;
      text(ST.ctx, t('tire'), 6, y - 1, low && blink ? P.rumR : P.white);
      R(ST.ctx, P.black, 39, y - 1, bw + 2, 7);
      R(ST.ctx, P.dark, 40, y, bw, 5);
      R(ST.ctx, ST.tire < 0.25 ? P.rumR : ST.tire < 0.5 ? P.yel : P.glass, 40, y, Math.round(bw * ST.tire), 5);
      if (low && blink && ST.fuel >= 0.25) text(ST.ctx, t('tiresWorn'), Math.round(ST.W / 2 - textW(t('tiresWorn')) / 2), Math.round(ST.H * 0.25), P.gold);
    }
    if (fuelActive()) {
      const y = ST.H - 32,
        bw = 44,
        low = ST.fuel < 0.25,
        blink = Math.floor(ST.tGlobal * 5) % 2;
      text(ST.ctx, t('fuel'), 6, y - 1, low && blink ? P.rumR : P.white);
      R(ST.ctx, P.black, 39, y - 1, bw + 2, 7);
      R(ST.ctx, P.dark, 40, y, bw, 5);
      R(ST.ctx, ST.fuel < 0.25 ? P.rumR : ST.fuel < 0.5 ? P.yel : P.grn, 40, y, Math.round(bw * ST.fuel), 5);
      if (ST.fuel <= 0 && blink) text(ST.ctx, ST.cfg.fuelEmpty === 'limp' ? t('noFuelPit') : t('noFuel'), Math.round(ST.W / 2 - textW(ST.cfg.fuelEmpty === 'limp' ? t('noFuelPit') : t('noFuel')) / 2), Math.round(ST.H * 0.25), P.rumR);else if (low && blink) text(ST.ctx, t('pitGo'), Math.round(ST.W / 2 - textW(t('pitGo')) / 2), Math.round(ST.H * 0.25), P.gold);
    }
    pitArrow();
    if (ST.flash && ST.flash.t > 0) {
      text(ST.ctx, ST.flash.txt, Math.round(ST.W / 2 - textW(ST.flash.txt, 2) / 2), Math.round(ST.H * 0.42), P.gold, 2);
    }
    return;
  }
  if (ST.mode === 'endless') {
    endlessHud();
    return;
  }
  text(ST.ctx, 'TEMPO', 6, 5, P.gold);
  text(ST.ctx, fmt(ST.raceTime), 6, 14, ST.state === 'race' && ST.raceTime > ST.target ? P.rumR : P.white, 2);
  text(ST.ctx, 'ALVO ' + fmt(ST.target), 6, 33, P.white);
  text(ST.ctx, 'ITENS', ST.W - 6 - textW('ITENS'), 5, P.gold);
  for (let i = 0; i < 3; i++) ST.ctx.drawImage(i < ST.items ? IMG.item : IMG.itemOff, ST.W - 6 - 48 + i * 16, 14);
  text(ST.ctx, fmtSpeed(ST.speed / ST.BASE_SPEED * KMH_BASE), 6, ST.H - 12, P.white);
  const bw = Math.round(ST.W * 0.26),
    bx = Math.round(ST.W / 2 - bw / 2),
    by = 7;
  R(ST.ctx, P.black, bx - 1, by - 1, bw + 2, 5);
  R(ST.ctx, P.dark, bx, by, bw, 3);
  R(ST.ctx, P.purL, bx, by, Math.round(bw * clamp((ST.pos - ST.RACE_Z0) / (ST.finishZ - ST.PLAYER_Z - ST.RACE_Z0), 0, 1)), 3);
  R(ST.ctx, P.white, bx + bw, by - 3, 1, 9);
  R(ST.ctx, P.black, bx + bw + 1, by - 3, 3, 2);
  R(ST.ctx, P.white, bx + bw + 1, by - 1, 3, 2);
  if (ST.state === 'countdown') {
    const n = String(Math.ceil(ST.cd));
    const s = 4;
    text(ST.ctx, n, Math.round(ST.W / 2 - textW(n, s) / 2), Math.round(ST.H * 0.32), P.gold, s);
  }
  if (ST.goFlash > 0) {
    const s = 4;
    text(ST.ctx, 'VAI!', Math.round(ST.W / 2 - textW('VAI!', s) / 2), Math.round(ST.H * 0.32), P.gold, s);
  }
  if (ST.state === 'finished') {
    const msg = ST.finalTime <= ST.target ? 'TEMPO BATIDO!' : 'CHEGADA!';
    text(ST.ctx, msg, Math.round(ST.W / 2 - textW(msg, 2) / 2), Math.round(ST.H * 0.3), P.gold, 2);
  }
  if (ST.flash && ST.flash.t > 0) {
    const s = 2;
    text(ST.ctx, ST.flash.txt, Math.round(ST.W / 2 - textW(ST.flash.txt, s) / 2), Math.round(ST.H * 0.42), P.gold, s);
  }
}

// ================= Profundidade de cor =================
// ---------- modo infinito: tempo restante no centro, distância à esquerda, checkpoints e barra até o próximo à direita ----------
function endlessHud() {
  const W = ST.W,
    low = EN.time < 10 && !EN.over,
    blink = Math.floor(ST.tGlobal * 4) % 2;
  text(ST.ctx, t('time'), Math.round(W / 2 - textW(t('time')) / 2), 5, P.gold);
  const ts = String(Math.ceil(EN.time));
  text(ST.ctx, ts, Math.round(W / 2 - textW(ts, 3) / 2), 14, low && blink ? P.rumR : P.white, 3);
  text(ST.ctx, t('distance'), 6, 5, P.gold);
  text(ST.ctx, fmtKm(distNow()), 6, 14, P.white);
  if (EN.best > 0) text(ST.ctx, t('record') + ' ' + fmtKm(EN.best), 6, 23, distNow() > EN.best ? P.gold : P.white);
  text(ST.ctx, t('checkpoint'), W - 6 - textW(t('checkpoint')), 5, P.gold);
  text(ST.ctx, String(EN.cp), W - 6 - textW(String(EN.cp), 2), 14, P.white, 2);
  const nx = EN.cps[0];
  if (nx) {
    const bw = Math.round(W * 0.2),
      bx = W - 6 - bw,
      by = 33,
      z0 = (nx.idx - CP_LEN) * SEG,
      f = clamp((ST.pos + ST.PLAYER_Z - z0) / (CP_LEN * SEG), 0, 1);
    R(ST.ctx, P.black, bx - 1, by - 1, bw + 2, 5);
    R(ST.ctx, P.dark, bx, by, bw, 3);
    R(ST.ctx, P.purL, bx, by, Math.round(bw * f), 3);
  }
  text(ST.ctx, fmtSpeed(ST.speed / ST.BASE_SPEED * KMH_BASE), 6, ST.H - 12, nitro.active ? P.gold : P.white);
  if (ST.state === 'countdown') {
    const n = String(Math.ceil(ST.cd));
    text(ST.ctx, n, Math.round(W / 2 - textW(n, 4) / 2), Math.round(ST.H * 0.32), P.gold, 4);
  }
  if (ST.goFlash > 0) text(ST.ctx, t('go'), Math.round(W / 2 - textW(t('go'), 4) / 2), Math.round(ST.H * 0.32), P.gold, 4);
  if (ST.flash && ST.flash.t > 0) text(ST.ctx, ST.flash.txt, Math.round(W / 2 - textW(ST.flash.txt, 2) / 2), Math.round(ST.H * 0.42), P.gold, 2);
  if (EN.banner) text(ST.ctx, EN.banner.txt, Math.round(W / 2 - textW(EN.banner.txt) / 2), Math.round(ST.H * 0.42) + 18, P.white);
}
