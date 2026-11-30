// Teclado, toque e controle.
import { $ } from "../ui/dom";
import { ST } from "../core/state";
import { applySound, audioInit } from "../audio/audio";
import { jumpTo, nextSectionAhead } from "../modes/testTrack";
import { startGp } from "../race/ai";
import { closeSettings, el, fit, primary, toggleSettings, togglePause } from "../ui/screens";
import { setupKey } from "../ui/setupScreen";
import { pitMenuKey } from "../game/pit";
import { kbAction, kbIs, loadKeyboardLayout, padActionEdges, padDown } from "./binds";
import { pauseRestart } from "../ui/raceScreens";

// ================= Entrada =================
export type Action = 'gas' | 'brake' | 'left' | 'right' | 'nitro';
export const keys: Partial<Record<Action, boolean>> = {};
/** ações de pilotagem; as teclas e botões de cada uma vêm de input/binds.ts (remapeáveis) */
const DRIVE: Action[] = ['gas', 'brake', 'left', 'right', 'nitro'];
const driveKey = (code: string) => { const a = kbAction(code); return a && (DRIVE as string[]).includes(a) ? a as Action : undefined; };
/** solta tudo (ao trocar os comandos, para nenhuma ação ficar presa) */
export function releaseKeys() { for (const a of DRIVE) keys[a] = false; }
export const touch: Record<Action, boolean> = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  nitro: false
};
export function readPad() {
  const out = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    nitro: false,
    axis: 0
  };
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    const b = (i: number) => gp.buttons[i] && gp.buttons[i].pressed;
    if (Math.abs(gp.axes[0]) > 0.15) out.axis = gp.axes[0];
    // o analógico sempre esterça; os botões vêm dos comandos escolhidos (input/binds.ts)
    if (gp.axes[0] < -0.3 || padDown(gp, 'left')) out.left = true;
    if (gp.axes[0] > 0.3 || padDown(gp, 'right')) out.right = true;
    if (padDown(gp, 'gas')) out.gas = true;
    if (padDown(gp, 'nitro')) out.nitro = true;
    if (padDown(gp, 'brake')) out.brake = true;
    const a = b(0);
    // menus, pausa e resultados no canvas leem o controle sozinhos; aqui só o resultado da campanha antiga
    if (a && !ST.padPrev.a && ST.state === 'results' && ST.mode === 'race') primary();
    ST.padPrev = {
      a,
      start: false
    };
    break;
  }
  return out;
}
export function input() {
  const p = readPad();
  const i = {
    axis: p.axis,
    left: keys.left || touch.left || p.left,
    right: keys.right || touch.right || p.right,
    gas: keys.gas || touch.gas || p.gas,
    brake: keys.brake || touch.brake || p.brake,
    nitro: keys.nitro || touch.nitro || p.nitro
  };
  if (ST.touchUsed && ST.cfg.autoGas && !i.brake) i.gas = true;
  return i;
}
/** pausa e recomeçar pelo controle (botões escolhidos): o único leitor desses botões, a cada quadro, para a pausa não
 *  abrir e fechar no mesmo quadro. A pausa abre na corrida e fecha na janela da pausa; recomeçar vale no Time Attack. */
const padPrevAct: Partial<Record<'pause' | 'restart', boolean>> = {};
export function padRaceButtons() {
  for (const a of padActionEdges(padPrevAct, ['pause', 'restart'])) {
    if (a === 'pause') togglePause();
    if (a === 'restart' && practiceOn()) { if (ST.state === 'paused') pauseRestart(); else startGp(true); }
  }
}
/** Time Attack em andamento (onde recomeçar vale) */
const practiceOn = () => ST.mode === 'gp' && !!ST.gp && ST.gp.practice && !ST.gp.quali && (ST.state === 'race' || ST.state === 'paused');

// ================= Áudio =================
// Música: music.mp3 = introdução (music_start) + trecho em loop (music_loop), emendados.
// Tocada com Web Audio (loopStart/loopEnd), o que dá uma repetição sem emenda audível.
// Como alguns navegadores não removem o silêncio que o MP3 acrescenta no início,
// o deslocamento real é medido comparando um trecho conhecido do áudio (impressão digital).
export function init() {
  addEventListener('keydown', e => {
    const tg = e.target as HTMLInputElement;
    const typing = tg && (tg.tagName === 'TEXTAREA' || tg.tagName === 'INPUT' && (tg.type === 'text' || tg.type === 'number'));
    // Ajustes do protótipo: F2 em qualquer lugar; ' (acento agudo/crase) fora de campos de texto; Esc fecha
    if (e.code === 'F2' || !typing && (e.code === 'Backquote' || e.code === 'Quote')) {
      e.preventDefault();
      toggleSettings();
      return;
    }
    if (ST.settingsOpen && e.code === 'Escape') {
      e.preventDefault();
      closeSettings();
      return;
    }
    if (ST.settingsOpen) return;
    if (tg && (tg.tagName === 'SELECT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'INPUT' && tg.type === 'number')) return;
    if (ST.state === 'setup') {
      if (setupKey(e.code)) e.preventDefault();
      return;
    }
    if (ST.state === 'pit' && pitMenuKey(e.code)) {
      e.preventDefault();
      return;
    }
    const k = driveKey(e.code);
    if (k) {
      keys[k] = true;
      e.preventDefault();
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      primary();
    }
    if (e.code === 'Escape' || kbIs(e.code, 'pause')) {
      e.preventDefault();
      togglePause();
    }
    if (ST.mode === 'test' && ST.state === 'race') {
      const d = /^Digit(\d)$/.exec(e.code);
      if (d) {
        jumpTo(d[1] === '0' ? 9 : +d[1] - 1);
      }
      if (e.code === 'BracketRight') jumpTo((ST.curSec >= 0 ? ST.curSec + 1 : nextSectionAhead()) % ST.sections.length);
      if (e.code === 'BracketLeft') jumpTo(((ST.curSec >= 0 ? ST.curSec : nextSectionAhead()) - 1 + ST.sections.length) % ST.sections.length);
      if (e.code === 'KeyR') jumpTo(ST.curSec >= 0 ? ST.curSec : ST.lastJump);
      if (e.code === 'KeyB') {
        const k = ST.sections.findIndex(q => q.name.indexOf('BOX') >= 0);
        if (k >= 0) jumpTo(k);
      }
      if (e.code === 'KeyV') {
        const k = ST.sections.findIndex(q => q.name.indexOf('VITRINE') >= 0);
        if (k >= 0) jumpTo(k);
      }
    }
    // Time Attack: a tecla de recomeçar (R por padrão) volta do ponto de partida escolhido (o fantasma da melhor volta continua)
    if (kbIs(e.code, 'restart') && practiceOn()) startGp(true);
    if (e.code === 'KeyT' && ST.mode === 'test') {
      el.tpBody.classList.toggle('hidden');
      fit();
    }
    if (e.code === 'KeyM') {
      ST.cfg.sound = !ST.cfg.sound;
      el.sSound.checked = ST.cfg.sound;
      applySound();
    }
    if (e.code === 'KeyN') {
      ST.cfg.music = !ST.cfg.music;
      $('sMusic').checked = ST.cfg.music;
      applySound();
    }
  });
  addEventListener('keyup', e => {
    const k = driveKey(e.code);
    if (k) keys[k] = false;
  });
  ST.touchUsed = false;
  loadKeyboardLayout(); // nomes das teclas no teclado do jogador, para a tela de CONTROLES
  document.querySelectorAll<HTMLElement>('#touch .tb').forEach(b => {
    const k = b.dataset.k as Action;
    const on = (e: PointerEvent) => {
      e.preventDefault();
      touch[k] = true;
      ST.touchUsed = true;
      b.classList.add('on');
      audioInit();
      try {
        b.setPointerCapture(e.pointerId);
      } catch (_) {}
    };
    const off = (e: PointerEvent) => {
      touch[k] = false;
      b.classList.remove('on');
    };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
  });
  ST.padPrev = {
    a: false,
    start: false
  };
}
