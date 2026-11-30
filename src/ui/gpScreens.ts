// HUD da corrida única e volta ao menu (as telas de opções, pausa e resultados estão em ui/raceScreens.ts).
import { menuOpen } from "./mainMenu";
import { t } from "../core/i18n";
import { $ } from "./dom";
import { ST } from "../core/state";
import { stopMusic } from "../audio/audio";
import { fmt } from "../core/util";
import { menuBackdrop } from "../main/boot";
import { QH, restoreTod } from "../race/ai";
import { rc } from "../race/rules";
import { text, textW } from "../render/font";
import { P } from "../render/palette";
import { R, disc } from "../render/sprites";
import { drawMinimap } from "../track/plan";
import { NAME_MAX, applyCarColor, cleanName, saveProfile } from "./profile";
import { el, show } from "./screens";

// ---------- corrida única: a tela de opções, a pausa e os resultados ficam no canvas (ui/raceScreens.ts, P126) ----------
export { openGpMenu, openPrMenu } from "./raceScreens";
export function toMenu() {
  restoreTod();
  show($('result'), false);
  ST.state = 'menu';
  stopMusic(0.6);
  menuBackdrop();
  show(el.menu, true);
  menuOpen();
}
export function gpHud() {
  const gp = ST.gp!;
  const n = ST.cars.length + 1;
  drawMinimap();
  if (gp.quali) {
    // volta lançada: tempo correndo, a pole como referência e a diferença para ela em cada setor
    const cur = gp.prog > 0 && !gp.partial ? (ST.state === 'finished' ? gp.last : gp.time - gp.lapStart) : 0, pl = QH.pole;
    text(ST.ctx, t('rs_quali'), 6, 5, P.gold);
    text(ST.ctx, fmt(cur), 6, 14, P.white, 2);
    if (pl) text(ST.ctx, t('rs_pole') + ' ' + fmt(pl.time), 6, 33, P.white);
    if (pl) text(ST.ctx, pl.name, 6, 42, P.rock);
    const ss = gp.split.self;
    if (ss) text(ST.ctx, ss.name + ' ' + (ss.g <= 0 ? '-' : '+') + Math.abs(ss.g).toFixed(2), 6, 51, ss.g <= 0 ? P.grn : P.rumR);
    if (ST.goFlash > 0) {
      const s = 3;
      text(ST.ctx, t('go'), Math.round(ST.W / 2 - textW(t('go'), s) / 2), Math.round(ST.H * 0.32), P.gold, s);
    }
    return;
  }
  if (gp.practice) {
    const cur = gp.prog > 0 ? gp.time - gp.lapStart : 0;
    text(ST.ctx, t('mm_timeAttack'), 6, 5, P.gold);
    text(ST.ctx, fmt(cur), 6, 14, P.white, 2);
    text(ST.ctx, t('best') + ' ' + (gp.best ? fmt(gp.best) : '--:--.--'), 6, 33, P.white);
    text(ST.ctx, t('last') + ' ' + (gp.last ? fmt(gp.last) : '--:--.--'), 6, 42, P.white);
    // diferença para a melhor volta em cada divisa de setor: verde = mais rápido, vermelho = mais lento
    const ss = gp.split.self;
    if (ss) text(ST.ctx, ss.name + ' ' + (ss.g <= 0 ? '-' : '+') + Math.abs(ss.g).toFixed(2), 6, 51, ss.g <= 0 ? P.grn : P.rumR);
    const lt = t('lapN', Math.max(1, gp.lapsDone + 1));
    text(ST.ctx, lt, Math.round(ST.W / 2 - textW(lt) / 2), 5, P.gold);
    if (ST.goFlash > 0) {
      const s = 3;
      text(ST.ctx, t('go'), Math.round(ST.W / 2 - textW(t('go'), s) / 2), Math.round(ST.H * 0.32), P.gold, s);
    }
    return;
  }
  text(ST.ctx, t('pos'), 6, 5, P.gold);
  text(ST.ctx, gp.place + '/' + n, 6, 14, P.white, 2);
  const lap = Math.min(rc.laps, Math.max(1, gp.lapsDone + 1)),
    lt = t('lapNofM', lap, rc.laps);
  text(ST.ctx, lt, Math.round(ST.W / 2 - textW(lt) / 2), 5, P.gold);
  const tt = fmt(gp.finished ? gp.finTime! : gp.time);
  text(ST.ctx, tt, ST.W - 6 - textW(tt), 5, P.white);
  if (gp.best) {
    const b = t('best') + ' ' + fmt(gp.best);
    text(ST.ctx, b, ST.W - 6 - textW(b), 14, P.white);
  }
  // diferença para o carro da frente e o de trás: só por alguns segundos depois de cada divisa de setor
  const sa = gp.split.ahead,
    sb = gp.split.behind;
  if (sa) text(ST.ctx, '+' + sa.g.toFixed(2) + ' ' + sa.name, 6, 33, P.rumR);
  if (sb) text(ST.ctx, '-' + sb.g.toFixed(2) + ' ' + sb.name, 6, 42, P.grn);
  // semáforo da largada
  if (ST.state === 'countdown' || ST.goFlash > 0) {
    const lit = ST.state === 'countdown' ? 4 - Math.ceil(ST.cd) : 3,
      cx = Math.round(ST.W / 2),
      cy = Math.round(ST.H * 0.3);
    R(ST.ctx, P.black, cx - 28, cy - 9, 56, 18);
    for (let k = 0; k < 3; k++) {
      const go = ST.state !== 'countdown';
      disc(ST.ctx, go ? P.grn : k < lit ? P.rumR : P.dark, cx - 17 + k * 17, cy, 6);
    }
    if (ST.goFlash > 0) {
      const s = 3;
      text(ST.ctx, t('go'), Math.round(ST.W / 2 - textW(t('go'), s) / 2), cy + 14, P.gold, s);
    }
  }
}
// ================= Loop =================
export function init() {
  // nome e sobrenome no menu antigo (escondido; o menu do canvas mantém os campos em dia)
  for (const [id, key] of [['mName', 'name'], ['mSurname', 'surname']] as const) {
    const inp = $(id);
    if (!inp) continue;
    inp.value = ST.profile[key];
    inp.addEventListener('input', () => {
      ST.profile[key] = cleanName(inp.value, NAME_MAX);
      saveProfile();
    });
    inp.addEventListener('keydown', e => e.stopPropagation());
    inp.addEventListener('keyup', e => e.stopPropagation());
  }
  applyCarColor();
}
