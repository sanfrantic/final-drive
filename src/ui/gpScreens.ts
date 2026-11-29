// Menu, HUD e resultado da corrida única.
import { menuOpen } from "./mainMenu";
import { t } from "../core/i18n";
import type { TimeOfDay } from "../core/types";
import { $ } from "./dom";
import { startEndless } from "../modes/endless";
import { ST } from "../core/state";
import { stopMusic } from "../audio/audio";
import { clamp, fmt } from "../core/util";
import { menuBackdrop } from "../main/boot";
import { racersSorted, restoreTod, startGp } from "../race/ai";
import { RIVALS, pc, rc } from "../race/rules";
import { text, textW } from "../render/font";
import { P } from "../render/palette";
import { R, disc } from "../render/sprites";
import { drawMinimap } from "../track/plan";
import { CAR_COLORS, FULL_MAX, NAME_MAX, applyCarColor, cleanName, playerName, saveProfile } from "./profile";
import { el, show } from "./screens";
import { openSetup } from "./setupScreen";

// ---------- corrida única: menu, HUD e resultado ----------
export function openGpMenu() {
  for (const id of ['menu', 'gpResult', 'pause', 'result']) show($(id), false);
  $('gTrack').value = rc.track;
  $('gLaps').value = String(rc.laps);
  $('gOpp').value = String(rc.opp);
  $('gDiff').value = rc.diff;
  $('gElas').value = rc.elastic;
  $('gFuel').value = String(rc.fuelOn ? rc.fuelMul : 0);
  $('gTire').value = String(rc.tireOn ? rc.tireMul : 0);
  $('gTod').value = rc.tod;
  ST.state = 'gpmenu';
  show($('gpMenu'), true);
  $('btnGpGo').focus();
}
// ---------- treino livre: menu com circuito, ponto de partida, fantasma, combustível, pneus e nitro ----------
export function openPrMenu() {
  for (const id of ['menu', 'gpResult', 'pause', 'result']) show($(id), false);
  $('pTrack').value = rc.track;
  $('pStart').value = String(pc.start);
  $('pGhost').checked = pc.ghost;
  $('pFuel').checked = pc.fuelOn;
  $('pTire').checked = pc.tireOn;
  $('pNitro').checked = pc.nitroLap;
  ST.state = 'prmenu';
  show($('prMenu'), true);
  $('btnPrGo').focus();
}
export function readPrForm() {
  rc.track = $('pTrack').value;
  pc.start = parseInt($('pStart').value, 10) || 0;
  pc.ghost = $('pGhost').checked;
  pc.fuelOn = $('pFuel').checked;
  pc.tireOn = $('pTire').checked;
  pc.nitroLap = $('pNitro').checked;
}
export function readGpForm() {
  rc.track = $('gTrack').value;
  rc.laps = clamp(parseInt($('gLaps').value, 10) || 1, 1, 99);
  rc.opp = clamp(parseInt($('gOpp').value, 10) || 0, 0, 19);
  rc.diff = $('gDiff').value;
  rc.elastic = $('gElas').value;
  const f = parseFloat($('gFuel').value),
    t = parseFloat($('gTire').value);
  rc.fuelOn = f > 0;
  rc.fuelMul = f || 1;
  rc.tireOn = t > 0;
  rc.tireMul = t || 1;
  rc.tod = $('gTod').value as TimeOfDay;
}
export function toMenu() {
  restoreTod();
  for (const id of ['gpMenu', 'prMenu', 'gpResult', 'enResult', 'pause', 'result']) show($(id), false);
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
  if (gp.practice) {
    const cur = gp.prog > 0 ? gp.time - gp.lapStart : 0;
    text(ST.ctx, t('practice'), 6, 5, P.gold);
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
export function showGpResults() {
  const gp = ST.gp!;
  ST.state = 'results';
  const L = ST.trackLength,
    o = racersSorted(),
    winT = o[0].fin ? o[0].t : null;
  const me = o.findIndex(q => !q.ai) + 1;
  $('gpTitle').textContent = me === 1 ? t('h.res.victory') : me <= 3 ? t('h.res.podium', me) : t('h.res.place', me);
  let h = t('h.res.head');
  o.forEach((q, k) => {
    const c = q.c,
      name = c ? c.name : t('h.res.you', playerName()),
      best = c ? c.best : gp.best,
      stops = c ? c.stops : gp.stops;
    let tm;
    // quem terminou vem antes na lista, então o 1º também terminou (winT existe)
    if (q.fin) tm = k === 0 ? fmt(q.t!) : '+' + (q.t! - winT!).toFixed(2) + 's';else {
      const left = rc.laps * L - q.prog;
      if (left > L) tm = t(left >= 2 * L ? 'h.res.laps' : 'h.res.lap1', Math.floor(left / L));else {
        const avg = q.prog / Math.max(1, gp.time);
        tm = '+' + Math.max(0, gp.time + left / avg - (winT || gp.time)).toFixed(2) + 's';
      }
    }
    h += '<tr class="' + (c ? '' : 'me') + '"><td>' + (k + 1) + '</td><td>' + name + '</td><td>' + tm + '</td><td>' + (best ? fmt(best) : '--') + '</td><td>' + stops + '</td></tr>';
  });
  $('gpTable').innerHTML = h;
  show($('gpResult'), true);
  $('btnGpAgain').focus();
}
const trackName = () => t(rc.track === 'oito' ? 'trk_oito' : 'trk_nuuvem');
/** Corrida única: depois do menu vem a tela de acerto; LARGAR sai com o carro passando e começa a corrida. */
export function goGp() {
  readGpForm();
  openSetup({ title: t('singleRace') + ' - ' + trackName(), go: t('st_go'), onGo: () => startGp(), onBack: openGpMenu, flyby: true });
}
export function goPractice() {
  readPrForm();
  openSetup({ title: t('practiceShort') + ' - ' + trackName(), go: t('st_start'), onGo: () => startGp(true), onBack: openPrMenu, flyby: true });
}
// ================= Loop =================
export function init() {
  $('btnGp').onclick = openGpMenu;
  $('btnPractice').onclick = openPrMenu;
  $('btnEndless').onclick = () => startEndless();
  $('btnEnAgain').onclick = () => startEndless();
  $('btnEnMenu').onclick = toMenu;
  $('btnPrGo').onclick = goPractice;
  $('btnPrBack').onclick = () => {
    show($('prMenu'), false);
    ST.state = 'menu';
    show(el.menu, true);
  };
  // nome e sobrenome no menu principal
  for (const [id, key] of [['mName', 'name'], ['mSurname', 'surname']] as const) {
    const inp = $(id);
    inp.value = ST.profile[key];
    inp.addEventListener('input', () => {
      ST.profile[key] = cleanName(inp.value, NAME_MAX);
      saveProfile();
    });
    inp.addEventListener('keydown', e => {
      if (e.code === 'Enter') {
        e.preventDefault();
        inp.blur();
      }
      e.stopPropagation();
    });
    inp.addEventListener('keyup', e => e.stopPropagation());
  }
  // nomes dos adversários
  {
    const g = $('gNames');
    ST.profile.rivals.forEach((n, i) => {
      const w = document.createElement('label');
      w.style.cssText = 'display:flex;gap:4px;align-items:center;font-size:12px';
      w.textContent = i + 1 + '. ';
      const t = document.createElement('input');
      t.type = 'text';
      t.maxLength = FULL_MAX;
      t.value = n;
      t.style.cssText = 'width:100%;font:inherit;text-transform:uppercase;background:#2a2540;color:#fff;border:1px solid #555;padding:3px';
      t.addEventListener('input', () => {
        ST.profile.rivals[i] = cleanName(t.value, FULL_MAX) || RIVALS[i];
        saveProfile();
      });
      t.addEventListener('keydown', e => e.stopPropagation());
      t.addEventListener('keyup', e => e.stopPropagation());
      w.appendChild(t);
      g.appendChild(w);
    });
  }
  applyCarColor();
  $('btnGpGo').onclick = goGp;
  $('btnGpBack').onclick = () => {
    show($('gpMenu'), false);
    ST.state = 'menu';
    show(el.menu, true);
  };
  $('btnGpAgain').onclick = () => startGp();
  $('btnGpEdit').onclick = () => {
    stopMusic(0.6);
    openGpMenu();
  };
  $('btnGpMenu').onclick = toMenu;
  el.btnMenu.onclick = toMenu;
}
