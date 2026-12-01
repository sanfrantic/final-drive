// Inicialização: monta o menu e expõe ganchos de teste.
import { ambientId, uiPalette } from "../render/ambient";
import { pauseBackdropReady } from "../ui/widgets";
import { BINDS } from "../input/binds";
import type { TimeOfDay } from "../core/types";
import { ST } from "../core/state";
import { sfx } from "../audio/audio";
import { SEG, params } from "../core/config";
import { fmt, pctRem } from "../core/util";
import { frame } from "../game/loop";
import { findSeg, nitro, resetRace } from "../game/world";
import { keys } from "../input/input";
import { startGp } from "../race/ai";
import { rc } from "../race/rules";
import { P, applyTOD } from "../render/palette";
import { IMG } from "../render/sprites";
import { buildRace } from "../track/build";
import { buildCircuit } from "../track/plan";
import { $ } from "../ui/dom";
import { el, fit, setMode, setRes, show, startTest } from "../ui/screens";
import { benchBoot } from "../debug/bench";
import { ATT, startBoot } from "../ui/attract";
import { menuGo } from "../ui/mainMenu";
import { DLG, go as raceGo, testSetGp } from "../ui/raceScreens";
import { setLang } from "../ui/lang";
import type { Lang } from "../core/i18n";

export function menuBackdrop() {
  if (ST.SHOW_CAMPAIGN) {
    if (ST.mode !== 'race') setMode('race');
    return;
  }
  ST.mode = 'gp';
  ST.gp = null;
  ST.cars = [];
  show(el.testPanel, false);
  buildCircuit();
  resetRace();
  fit();
}
export function init() {
  // ================= Início =================
  // a campanha antiga (A→B com tempo-alvo) fica guardada: aparece só com ?campanha=1 no endereço
  ST.SHOW_CAMPAIGN = params.get('campanha') === '1';
  buildRace();
  resetRace();
  show(el.btnStart, ST.SHOW_CAMPAIGN);
  show($('mCamp'), ST.SHOW_CAMPAIGN);
  show($('mFree'), !ST.SHOW_CAMPAIGN);
  {
    const h = params.get('horario');
    const m = ({
      dia: 'day',
      entardecer: 'dusk',
      noite: 'night',
      ciclo: 'cycle'
    } as Record<string, TimeOfDay>)[h ?? ''];
    if (m) {
      applyTOD(m);
      $('sTod').value = m;
    }
  }
  el.mTarget.textContent = fmt(ST.target);
  menuBackdrop();
  startBoot();
  if (matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window) {
    show(el.touch, true);
    ST.touchUsed = true;
    el.tbGas.classList.toggle('hidden', ST.cfg.autoGas);
  }
  el.sDebug.checked = ST.cfg.debug;
  show(el.debug, ST.cfg.debug);
  setRes();
  benchBoot(() => startTest()); // ?bench=cpu|gpu: medição de desempenho (debug/bench.ts)
  window.__game = {
    get gp() {
      return ST.gp;
    },
    get attract() {
      return ATT.phase;
    },
    /** menu principal no canvas: escolhe um item (testes) */
    menuGo: (id: string) => menuGo(id),
    /** testes: circuito e oponentes da corrida única, LARGAR/COMECAR e a janela aberta (pausa, resultados) */
    raceSet: (track: string, opp: number, quali = false) => testSetGp(track, opp, quali),
    raceGo: () => raceGo(),
    get dlg() {
      return DLG.kind;
    },
    setLang: (l: string) => setLang(l as Lang),
    /** ambiente da pista em uso (render/ambient.ts) e a cor de cima do céu de dia */
    get ambient() {
      return ambientId() + ':' + ST.P_DAY.sky0;
    },
    /** zebras da pista e vermelho da interface, na paleta de dia (P132: a zebra muda por pista, a interface não) */
    /** cor de fundo das janelas e de pedra na interface e no jogo (P133: a interface não segue horário nem pista) */
    get uiCols() {
      const u = uiPalette();
      return { ui: u.dark + ' ' + u.rock, game: P.dark + ' ' + P.rock };
    },
    /** a pausa reaproveita o fundo guardado e não desenha a pista (P134) */
    get pauseFrozen() {
      return pauseBackdropReady();
    },
    get curbs() {
      return [ST.P_DAY.curbW, ST.P_DAY.curbR, ST.P_DAY.rumR].join(' ');
    },
    /** comandos escolhidos (input/binds.ts) */
    get binds() {
      return BINDS;
    },
    rc,
    startGp,
    get vEnv() {
      return ST.vEnv;
    },
    get trackLength() {
      return ST.trackLength;
    },
    get state() {
      return ST.state;
    },
    get pos() {
      return ST.pos;
    },
    get raceTime() {
      return ST.raceTime;
    },
    get items() {
      return ST.items;
    },
    get speed() {
      return ST.speed;
    },
    get playerX() {
      return ST.playerX;
    },
    get curve() {
      return findSeg(ST.pos + ST.PLAYER_Z).curve;
    },
    get steer() {
      return ST.steer;
    },
    nitro,
    sfx,
    IMG,
    get cars() {
      return ST.cars;
    },
    placeCar: (i: number, d: number, o: number) => {
      const c = ST.cars[i];
      for (const q of ST.segs) {
        const k = q.cars.indexOf(c);
        if (k >= 0) q.cars.splice(k, 1);
      }
      c.z = ST.pos + ST.PLAYER_Z + d;
      c.offset = o;
      c.speed = 0;
      c.pct = pctRem(c.z, SEG);
      findSeg(c.z).cars.push(c);
    },
    get posv() {
      return ST.pos;
    },
    set posv(v) {
      ST.pos = v;
    },
    get pitInfo() {
      return ST.pitInfo;
    },
    get stands() {
      return ST.stands;
    },
    get crowd() {
      return ST.crowdSmp ? ST.crowdSmp.gain.value : ST.crowdG ? ST.crowdG.gain.value : -1;
    },
    get crowdSmp() {
      return !!ST.crowdSmp;
    },
    PLAYER_Z_: () => ST.PLAYER_Z,
    get fuel() {
      return ST.fuel;
    },
    set fuel(v) {
      ST.fuel = v;
    },
    get tire() {
      return ST.tire;
    },
    set tire(v) {
      ST.tire = v;
    },
    get pit() {
      return ST.pit;
    },
    get pitState() {
      return ST.pit ? ST.pit.t : -1;
    },
    get pitSeg() {
      const q = findSeg(ST.pos + ST.PLAYER_Z);
      return q.pit ? q.pit.a : 0;
    },
    get st() {
      return ST.state;
    },
    setTOD: (m: TimeOfDay) => applyTOD(m),
    get dark() {
      return ST.dark;
    },
    get susp() {
      return ST.susp;
    },
    get roll() {
      return ST.roll;
    },
    get slip() {
      return ST.slip;
    },
    get parts() {
      return ST.parts.length;
    },
    get music() {
      return {
        ready: !!ST.musicBuf,
        playing: !!ST.musicSrc,
        off: ST.musicOff,
        duck: ST.duckNow,
        ctxRate: ST.ac && ST.ac.sampleRate,
        loopStart: ST.musicSrc && ST.musicSrc.src.loopStart,
        loopEnd: ST.musicSrc && ST.musicSrc.src.loopEnd,
        dur: ST.musicBuf && ST.musicBuf.duration
      };
    },
    get outF() {
      return ST.outF;
    },
    phys: ST.phys,
    keys,
    cfg: ST.cfg,
    setRes,
    finishZ: ST.finishZ,
    target: ST.target,
    ideal: ST.ideal
  };
  requestAnimationFrame(frame);
}
