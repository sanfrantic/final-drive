// Menus, pausa, ajustes, painel de testes e escala da tela.
import { menuActivate } from "./mainMenu";
import { horizonChoice, setHorizonChoice } from "../render/horizons";
import { initSettingsTabs } from "./settingsTabs";
import { carChoice, curModel, liveryChoice, setCarChoice, setLiveryChoice, setModelScale } from "../render/carModels";
import { rebuildSprites } from "../render/indexed";
import { U, setUnits } from "../core/units";
import { applyTuning, resetTuning, tuningChanged, tuningText } from "../core/tuning";
import type { GameMode, SpriteDef, TimeOfDay } from "../core/types";
import { ST } from "../core/state";
import { applySound, audioInit, playMusic, sfx, stopMusic, vol } from "../audio/audio";
import { GPU_KEY, KMH_BASE, PHYS_DEF, RES_KEY, gpuCanvas, params, recalcConsts } from "../core/config";
import { benchBoth } from "../debug/bench";
import { fmt } from "../core/util";
import { endIntro, startIntro } from "../game/camera";
import { makeCars, resetRace } from "../game/world";
import { buildTest, jumpTo, nextSectionAhead } from "../modes/testTrack";
import { showEndlessResults, startEndless } from "../modes/endless";
import { startGp } from "../race/ai";
import { rc } from "../race/rules";
import { buildBG } from "../render/background";
import { applyTOD } from "../render/palette";
import { T } from "../render/sprites";
import { buildRace, recolor } from "../track/build";
import { $, field } from "./dom";
import { goGp, goPractice, openGpMenu, showGpResults, toMenu } from "./gpScreens";

// ================= Telas =================
/** Elementos da página por id. Tipados como campo de formulário porque muitos são inputs/selects. */
export const el: Record<string, HTMLInputElement> = {};
export function show(o: Element, v: boolean) {
  o.classList.toggle('hidden', !v);
}
export function setMode(m: GameMode) {
  ST.mode = m;
  if (m === 'test') buildTest();else buildRace();
  resetRace();
  show(el.testPanel, m === 'test');
  fit();
  renderTestPanel();
}
export function startTest() {
  ST.fuel = 1;
  ST.tire = 1;
  ST.pitDone = false;
  ST.pit = null;
  audioInit();
  playMusic();
  ST.cycDist = 0;
  ST.todStep = -1;
  setMode('test');
  ST.state = 'race';
  ST.goFlash = 0.9;
  sfx('go');
  show(el.menu, false);
  show(el.result, false);
  show(el.pause, false);
}
export function start() {
  audioInit();
  playMusic();
  if (ST.mode !== 'race') setMode('race');
  resetRace();
  startIntro();
  show(el.menu, false);
  show(el.result, false);
  show(el.pause, false);
}
export function primary() {
  if (ST.settingsOpen) return;
  if (ST.state === 'intro') {
    endIntro();
    return;
  }
  if (ST.state === 'gpmenu') {
    goGp();
    return;
  }
  if (ST.state === 'prmenu') {
    goPractice();
    return;
  }
  if (ST.state === 'results' && ST.mode === 'gp') {
    startGp();
    return;
  }
  if (ST.state === 'results' && ST.mode === 'endless') {
    startEndless();
    return;
  }
  if (ST.state === 'menu') {
    ST.SHOW_CAMPAIGN ? start() : menuActivate();
  } else if (ST.state === 'results') start();else if (ST.state === 'paused' && ST.mode === 'test') togglePause();else if (ST.state === 'paused') togglePause();
}
export function togglePause() {
  if (ST.settingsOpen) return;
  if (ST.state === 'race' || ST.state === 'countdown' || ST.state === 'intro') {
    ST.prevState = ST.state;
    ST.state = 'paused';
    show(el.pause, true);
  } else if (ST.state === 'paused') {
    ST.state = ST.prevState;
    show(el.pause, false);
  }
}
export function showResults() {
  if (ST.mode === 'gp') {
    showGpResults();
    return;
  }
  if (ST.mode === 'endless') {
    showEndlessResults();
    return;
  }
  ST.state = 'results';
  const beat = ST.finalTime <= ST.target;
  el.rTitle.textContent = beat ? 'TEMPO BATIDO!' : 'QUASE LÁ!';
  el.rTime.textContent = fmt(ST.finalTime);
  el.rTarget.textContent = fmt(ST.target);
  el.rItems.textContent = ST.items + '/3';
  // a premiação da campanha é entregue fora do jogo: aqui só o resultado da corrida
  let h = '';
  if (beat) h += '<p>Você ficou <b>' + (ST.target - ST.finalTime).toFixed(2) + ' s</b> abaixo do tempo-alvo.</p>';else h += '<p>Faltaram <b>' + (ST.finalTime - ST.target).toFixed(2) + ' s</b>. Tente de novo!</p>';
  el.rPrize.innerHTML = h;
  show(el.result, true);
  el.btnAgain.focus();
}
export function renderTestPanel() {
  if (ST.mode !== 'test') {
    return;
  }
  const kmh = (v: number) => Math.round(v / ST.BASE_SPEED * KMH_BASE);
  let h = '<tr><th>Seção</th><th>Tempo</th><th>V. mín</th><th>Desvio</th><th>Fora</th><th>Batidas</th></tr>';
  ST.sections.forEach((q, i) => {
    const r = ST.secRes[i],
      l = r && r.last,
      b = r && r.best;
    h += '<tr class="' + (i === ST.curSec ? 'cur' : '') + '"><td>' + q.name + '</td>' + (l ? '<td>' + l.t.toFixed(2) + 's<br><span class="small">melhor ' + b!.t.toFixed(2) + '</span></td><td>' + kmh(l.vmin) + '</td><td class="' + (l.xmax > 1 ? 'bad' : '') + '">' + l.xmax.toFixed(2) + '</td><td class="' + (l.off > 0 ? 'bad' : '') + '">' + l.off.toFixed(1) + 's</td><td class="' + (l.hits ? 'bad' : '') + '">' + l.hits + '</td>' : '<td colspan="5" class="small" style="text-align:center">sem passagem ainda</td>') + '</tr>';
  });
  el.tpTable.innerHTML = h;
  el.tpPhys.textContent = 'Física: resposta ' + ST.phys.resp + ' · direção ' + ST.phys.auth + ' (perde ' + Math.round(ST.phys.fall * 100) + '% na máxima) · centrífuga ' + ST.phys.out + ' · aderência ' + ST.phys.grip + (ST.cfg.model === 'old' ? ' (modelo antigo)' : '');
}
export function retarget() {
  if (ST.mode !== 'race') return;
  ST.ideal = (ST.finishZ - ST.PLAYER_Z - ST.RACE_Z0) / ST.MAX_SPEED;
  const alvo = parseFloat(params.get('alvo') ?? '');
  ST.target = alvo > 0 ? alvo : Math.ceil(ST.ideal * 1.2);
  el.mTarget.textContent = fmt(ST.target);
  info();
}
export const PR = [['tireDur', 'vtireDur', 'tireDur'], ['tireSlip', 'vtireSlip', 'tireSlip'], ['tireLoss', 'vtireLoss', 'tireLoss'], ['tireT', 'vtireT', 'tireT'], ['fuelDur', 'vfuelDur', 'fuelDur'], ['fuelLift', 'vfuelLift', 'fuelLift'], ['pitLim', 'vpitLim', 'pitLim'], ['yaw', 'vyaw', 'yaw'], ['susp', 'vsusp', 'susp'], ['slipTh', 'vslipTh', 'slipTh'], ['sparkF', 'vsparkF', 'sparkF'], ['nTop', 'vnTop', 'nTop'], ['nAcc', 'vnAcc', 'nAcc'], ['nDur', 'vnDur', 'nDur'], ['nRech', 'vnRech', 'nRech'], ['nDelay', 'vnDelay', 'nDelay'], ['vac', 'vvac', 'vac'], ['vacLen', 'vvacLen', 'vacLen'], ['nWait', 'vnWait', 'nWait'], ['nMin', 'vnMin', 'nMin'], ['nDecay', 'vnDecay', 'nDecay'], ['pWall', 'vWall', 'wallDrag'], ['pResp', 'vResp', 'resp'], ['pAuth', 'vAuth', 'auth'], ['pFall', 'vFall', 'fall'], ['pOut', 'vOut', 'out'], ['pGrip', 'vGrip', 'grip']];
export function syncPhys() {
  for (const [i, v, k] of PR) {
    const inp = $(i);
    inp.value = String(ST.phys[k]);
    $(v).textContent = (+ST.phys[k]).toFixed(2);
    inp.disabled = ST.cfg.model === 'old' && ['resp', 'auth', 'fall', 'out', 'grip'].includes(k);
  }
  $('pModel').value = ST.cfg.model;
}
export function setRes() {
  const [w, h] = ST.cfg.res.split('x').map(Number);
  ST.W = w;
  ST.H = h;
  ST.canvas.width = ST.W;
  ST.canvas.height = ST.H;
  ST.ctx = ST.canvas.getContext('2d', {
    willReadFrequently: !gpuCanvas()
  })!;
  ST.ctx.imageSmoothingEnabled = false;
  // telas largas usam o carro ampliado (mesma proporção): refaz os sprites quando a versão muda
  if (setModelScale(ST.W)) rebuildSprites();
  buildBG();
  fit();
  info();
}
export function fit() {
  const side = ST.mode === 'test' && !el.testPanel.classList.contains('hidden') && !el.tpBody.classList.contains('hidden') && innerWidth >= 900 ? 412 : 0;
  el.stage.style.right = side + 'px';
  const vw = innerWidth - side,
    vh = innerHeight;
  let s = Math.min(vw / ST.W, vh / ST.H);
  if (ST.cfg.scale === 'int' || ST.cfg.scale === 'auto' && s >= 2) s = Math.max(1, Math.floor(s));
  el.box.style.width = Math.round(ST.W * s) + 'px';
  el.box.style.height = Math.round(ST.H * s) + 'px';
  ST.curScale = s;
  info();
}
export function info() {
  if (ST.mode === 'gp' && ST.gp && ST.gp.practice) {
    el.sInfo.textContent = 'Treino livre: circuito com ' + ST.segs.length + ' segmentos, sem oponentes e sem limite de voltas. R recomeça do ponto de partida.';
    return;
  }
  if (ST.mode === 'gp') {
    el.sInfo.textContent = 'Corrida única: circuito com ' + ST.segs.length + ' segmentos, ' + rc.laps + ' voltas, ' + rc.opp + ' oponentes.';
    return;
  }
  if (ST.mode === 'test') {
    el.sInfo.textContent = 'Pista de testes: ' + ST.segs.length + ' segmentos em circuito fechado, ' + ST.sections.length + ' seções. Escala atual ' + ST.curScale.toFixed(2) + '×.';
    return;
  }
  el.sInfo.textContent = 'Pista: ' + ST.finishIdx + ' segmentos · tempo ideal (sem erros) ' + ST.ideal.toFixed(1) + ' s · tempo-alvo ' + ST.target + ' s · escala atual ' + ST.curScale.toFixed(2) + '×. Use ?alvo=80 no endereço para testar outro tempo-alvo.';
}
export function init() {
  ['menu', 'pause', 'result', 'settings', 'mTarget', 'rTitle', 'rTime', 'rTarget', 'rItems', 'rPrize', 'btnStart', 'btnResume', 'btnRestart', 'btnAgain', 'btnClose', 'gear', 'debug', 'touch', 'box', 'sRes', 'sColor', 'sScale', 'sFog', 'sAuto', 'sSound', 'sDebug', 'sInfo', 'tbGas', 'btnTest', 'btnMenu', 'testPanel', 'tpBody', 'tpToggle', 'tpPrev', 'tpNext', 'tpRep', 'tpSpeed', 'tpTable', 'tpPhys', 'tpCopy', 'stage', 'tpTraffic', 'fuelOut'].forEach(id => el[id] = $(id));
  ST.settingsOpen = false;
  ST.prevState = 'menu';
  el.btnStart.onclick = start;
  $('btnFuelRetry').onclick = () => {
    show(el.fuelOut, false);
    startTest();
  };
  $('btnFuelMenu').onclick = () => {
    show(el.fuelOut, false);
    toMenu();
  };
  el.btnTest.onclick = startTest;
  $('btnTestDbg').onclick = () => { closeSettings(); startTest(); };
  el.btnMenu.onclick = () => {
    show(el.pause, false);
    if (ST.mode === 'endless' || ST.mode === 'gp') {
      toMenu();
      return;
    }
    ST.state = 'menu';
    stopMusic(0.6);
    if (ST.mode !== 'race') setMode('race');
    show(el.menu, true);
  };
  el.btnRestart.onclick = () => {
    show(el.pause, false);
    ST.mode === 'test' ? startTest() : ST.mode === 'gp' ? startGp(!!(ST.gp && ST.gp.practice)) : ST.mode === 'endless' ? startEndless() : start();
  };
  el.tpToggle.onclick = () => {
    el.tpBody.classList.toggle('hidden');
    fit();
  };
  el.tpPrev.onclick = () => {
    if (ST.state === 'race') jumpTo(((ST.curSec >= 0 ? ST.curSec : nextSectionAhead()) - 1 + ST.sections.length) % ST.sections.length);
  };
  el.tpNext.onclick = () => {
    if (ST.state === 'race') jumpTo((ST.curSec >= 0 ? ST.curSec + 1 : nextSectionAhead()) % ST.sections.length);
  };
  el.tpRep.onclick = () => {
    if (ST.state === 'race') jumpTo(ST.curSec >= 0 ? ST.curSec : ST.lastJump);
  };
  el.tpTraffic.onchange = () => {
    ST.testTraffic = parseInt(el.tpTraffic.value, 10);
    if (ST.loop) makeCars();
    el.tpTraffic.blur();
  };
  el.tpSpeed.onchange = () => {
    ST.entrySpeed = parseFloat(el.tpSpeed.value);
    el.tpSpeed.blur();
  };
  el.tpCopy.onclick = () => {
    const t = Object.keys(ST.phys).map(k => k + ' ' + ST.phys[k]).join(' · ') + ' · modelo ' + ST.cfg.model;
    try {
      navigator.clipboard.writeText(t).then(() => {
        el.tpCopy.textContent = 'COPIADO!';
        setTimeout(() => el.tpCopy.textContent = 'COPIAR VALORES', 1200);
      }).catch(() => {});
    } catch (_) {}
  };
  el.btnAgain.onclick = start;
  el.btnResume.onclick = togglePause;
  $('btnPauseCfg').onclick = () => {
    ST.settingsOpen = true;
    show(el.settings, true);
  };
  el.gear.onclick = openSettings;
  el.btnClose.onclick = closeSettings;
  initSettingsTabs();
  el.sRes.value = ST.cfg.res;
  el.sRes.onchange = () => {
    ST.cfg.res = el.sRes.value;
    try { localStorage.setItem(RES_KEY, ST.cfg.res); } catch (_) { /* sem armazenamento */ }
    setRes();
  };
  el.sColor.onchange = () => {
    ST.cfg.color = el.sColor.value;
  };
  el.sScale.onchange = () => {
    ST.cfg.scale = el.sScale.value;
    fit();
  };
  el.sFog.onchange = () => {
    ST.cfg.fog = el.sFog.checked;
  };
  el.sAuto.onchange = () => {
    ST.cfg.autoGas = el.sAuto.checked;
    el.tbGas.classList.toggle('hidden', ST.cfg.autoGas);
  };
  el.sSound.onchange = () => {
    ST.cfg.sound = el.sSound.checked;
    applySound();
  };
  el.sDebug.onchange = () => {
    ST.cfg.debug = el.sDebug.checked;
    show(el.debug, ST.cfg.debug);
  };
  ([['vMaster', 'lMaster', 'master'], ['vMusic', 'lMusic', 'music'], ['vSfx', 'lSfx', 'sfx'], ['vCrowd', 'lCrowd', 'crowd']] as [string, string, keyof typeof vol][]).forEach(([i, l, k]) => {
    const inp = $(i),
      lab = $(l);
    inp.value = String(Math.round(vol[k] * 100));
    lab.textContent = inp.value + '%';
    inp.addEventListener('input', () => {
      vol[k] = +inp.value / 100;
      lab.textContent = inp.value + '%';
      applySound();
    });
  });
  $('fSpeed').onchange = e => {
    ST.speedScale = parseFloat(field(e).value);
    recalcConsts();
    retarget();
  };
  $('fFov').onchange = e => {
    ST.FOV = parseFloat(field(e).value);
    recalcConsts();
    retarget();
  };
  $('fRumble').onchange = e => {
    ST.RUMBLE = parseInt(field(e).value, 10);
    recolor();
  };
  $('fPosts').onchange = e => {
    ST.cfg.posts = field(e).checked;
  };
  const gpuEl = $('fGpu') as HTMLInputElement;
  gpuEl.checked = gpuCanvas();
  gpuEl.onchange = () => { try { localStorage.setItem(GPU_KEY, gpuEl.checked ? '1' : '0'); } catch (_) { /* sem armazenamento */ } };
  $('btnBench').onclick = () => benchBoth();
  $('fGround').onchange = e => {
    ST.cfg.groundTex = field(e).checked;
  };
  $('fPostHit').onchange = e => {
    T.post.impact = field(e).value as SpriteDef['impact'];
  };
  $('sMusic').onchange = e => {
    ST.cfg.music = field(e).checked;
    applySound();
  };
  $('fuOn').onchange = e => {
    ST.cfg.fuelOn = field(e).checked;
    ST.fuel = 1;
    ST.tire = 1;
  };
  $('tiOn').onchange = e => {
    ST.cfg.tireOn = field(e).checked;
    ST.tire = 1;
  };
  $('fuEmpty').onchange = e => {
    ST.cfg.fuelEmpty = field(e).value;
  };
  $('fxStack').onchange = e => {
    ST.cfg.stack = field(e).checked;
  };
  $('sHorizon').value = horizonChoice();
  $('sHorizon').onchange = e => {
    setHorizonChoice(field(e).value);
    field(e).blur();
  };
  {
    const sel = $('sLivery') as unknown as HTMLSelectElement, m = curModel();
    sel.innerHTML = '';
    for (const [id, nm] of [['nenhuma', 'Nenhuma (só a cor principal)'], ...(m && m.liveries ? m.liveries.map(l => [l.id, l.name]) : [])]) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = nm;
      sel.appendChild(o);
    }
    sel.value = liveryChoice();
    sel.onchange = () => {
      setLiveryChoice(sel.value);
      rebuildSprites();
      sel.blur();
    };
  }
  $('sCarModel').value = carChoice();
  $('sCarModel').onchange = e => {
    setCarChoice(field(e).value);
    rebuildSprites();
    field(e).blur();
  };
  $('fxTire').onchange = e => {
    ST.cfg.tireFx = field(e).checked;
  };
  $('sTod').onchange = e => {
    applyTOD(field(e).value as TimeOfDay);
    field(e).blur();
  };
  $('fVibe').onchange = e => {
    ST.cfg.vibe = field(e).checked;
  };
  for (const [i, v, k] of PR) {
    $(i).addEventListener('input', e => {
      ST.phys[k] = parseFloat(field(e).value);
      $(v).textContent = ST.phys[k].toFixed(2);
      renderTestPanel();
    });
  }
  $('pModel').onchange = e => {
    ST.cfg.model = field(e).value;
    ST.steer = 0;
    ST.outF = 0;
    syncPhys();
  };
  $('pReset').onclick = () => {
    Object.assign(ST.phys, PHYS_DEF);
    syncPhys();
  };
  // unidades de medida (km/h ou mph...), salvas no navegador
  // unidades: cada uma escolhida livremente (salvas no navegador)
  for (const [id, key] of [['sUSpeed', 'speed'], ['sUDist', 'dist'], ['sUWeight', 'weight']] as const) {
    ($(id) as unknown as HTMLSelectElement).value = U[key];
    $(id).onchange = e => setUnits({ [key]: field(e).value });
  }
  // ---------- calibração (src/data/tuning.json): copiar os valores em uso, colar e aplicar, voltar ao arquivo ----------
  const tunStatus = (msg?: string) => {
    $('tunStatus').textContent = (msg ? msg + ' ' : '') + (tuningChanged() ? 'Em uso: valores aplicados aqui (diferentes do arquivo).' : 'Em uso: valores do arquivo.');
  };
  $('tunCopy').onclick = () => {
    const txt = tuningText();
    ($('tunText') as unknown as HTMLTextAreaElement).value = txt;
    const done = () => tunStatus('Copiado.');
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, () => tunStatus('Selecione o texto e copie (Ctrl+C).'));else tunStatus('Selecione o texto e copie (Ctrl+C).');
  };
  $('tunApply').onclick = () => {
    try {
      const bad = applyTuning(($('tunText') as unknown as HTMLTextAreaElement).value);
      syncPhys();
      tunStatus('Aplicado.' + (bad.length ? ' Ignorados (nome ou tipo inválido): ' + bad.join(', ') + '.' : ''));
    } catch (e) {
      tunStatus('Erro no JSON: ' + (e as Error).message);
    }
  };
  $('tunReset').onclick = () => {
    resetTuning();
    syncPhys();
    tunStatus('Valores do arquivo restaurados.');
  };
  tunStatus();
  syncPhys();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (ST.state === 'race' || ST.state === 'countdown' || ST.state === 'intro')) togglePause();
    if (ST.ac) {
      document.hidden ? ST.ac.suspend() : ST.ac.resume();
    }
  });
  addEventListener('blur', () => {
    if (ST.state === 'race' || ST.state === 'countdown' || ST.state === 'intro') togglePause();
  });
  ST.curScale = 1;
  addEventListener('resize', fit);

  // ---------- corrida única: menu, HUD e resultado ----------
}
/** Abre os Ajustes do protótipo (botão ⚙, tecla F2 ou '); na corrida, pausa. */
export function openSettings() {
  ST.settingsOpen = true;
  $('sLivery').value = liveryChoice(); // pode ter mudado na tela de acerto
  show(el.settings, true);
  if (ST.state === 'race' || ST.state === 'countdown') {
    ST.prevState = ST.state;
    ST.state = 'paused';
  }
}
export function closeSettings() {
  ST.settingsOpen = false;
  show(el.settings, false);
  if (ST.state === 'paused' && el.pause.classList.contains('hidden')) ST.state = ST.prevState;
  el.box.focus && el.box.focus();
}
/** F2 / ': abre ou fecha. */
export function toggleSettings() {
  if (ST.settingsOpen) closeSettings();else openSettings();
}
