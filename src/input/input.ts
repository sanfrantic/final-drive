// Teclado, toque e controle.
import { $ } from "../ui/dom";
import { ST } from "../core/state";
import { applySound, audioInit } from "../audio/audio";
import { jumpTo, nextSectionAhead } from "../modes/testTrack";
import { startGp } from "../race/ai";
import { closeSettings, el, fit, primary, toggleSettings, togglePause } from "../ui/screens";
import { setupKey } from "../ui/setupScreen";
import { pitMenuKey } from "../game/pit";

// ================= Entrada =================
export type Action = 'gas' | 'brake' | 'left' | 'right' | 'nitro';
export const keys: Partial<Record<Action, boolean>> = {};
export const KEYMAP: Record<string, Action> = {
  ArrowUp: 'gas',
  KeyW: 'gas',
  KeyZ: 'gas',
  ArrowDown: 'brake',
  KeyS: 'brake',
  KeyX: 'brake',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyC: 'nitro',
  ShiftLeft: 'nitro',
  ShiftRight: 'nitro'
};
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
    if (gp.axes[0] < -0.3 || b(14)) out.left = true;
    if (gp.axes[0] > 0.3 || b(15)) out.right = true;
    if (b(0) || b(7)) out.gas = true;
    if (b(2) || b(5)) out.nitro = true;
    if (b(1) || b(6)) out.brake = true;
    const a = b(0),
      st = b(9);
    // menus, pausa e resultados no canvas leem o controle sozinhos; aqui só o resultado da campanha antiga
    if (a && !ST.padPrev.a && ST.state === 'results' && ST.mode === 'race') primary();
    if (st && !ST.padPrev.start) togglePause();
    ST.padPrev = {
      a,
      start: st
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
    const k = KEYMAP[e.code];
    if (k) {
      keys[k] = true;
      e.preventDefault();
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      primary();
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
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
    // treino livre: R recomeça do ponto de partida escolhido (o fantasma da melhor volta continua)
    if (e.code === 'KeyR' && ST.mode === 'gp' && ST.gp && ST.gp.practice && !ST.gp.quali && (ST.state === 'race' || ST.state === 'paused')) startGp(true);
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
    const k = KEYMAP[e.code];
    if (k) keys[k] = false;
  });
  ST.touchUsed = false;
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
