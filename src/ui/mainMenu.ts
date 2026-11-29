// Menu principal no canvas (substitui o menu em HTML), no estilo do mockup aprovado pelo Victor:
// painéis com o canto de cima chanfrado, abas JOGAR / PERFIL, um cartão grande (corrida única) e quatro menores,
// perfil no canto, faixa de dica correndo embaixo e legenda de botões. Cartões entram deslizando em cascata; o
// escolhido ganha borda dourada piscando e a arte acende.
// Controles: setas / direcional; Enter, Espaço ou A escolhe; Esc ou B volta à tela de título; Q / E ou LB / RB trocam
// de aba; clique ou toque nos cartões, abas e linhas.
import { ST } from "../core/state";
import { t, I18N, LANGS, type Lang } from "../core/i18n";
import { text, textW } from "../render/font";
import { P, mixHex } from "../render/palette";
import { IMG } from "../render/sprites";
import { curModel, sliceStep } from "../render/carModels";
import { sfx, audioInit } from "../audio/audio";
import { openGpMenu, openPrMenu } from "./gpScreens";
import { startEndless } from "../modes/endless";
import { openSettings, startTest } from "./screens";
import { CAR_COLORS, NAME_MAX, cleanName, playerName, saveProfile } from "./profile";
import { setLang } from "./lang";
import { backToTitle } from "./attract";

type G = CanvasRenderingContext2D;
export const MM = { tab: 0, sel: [0, 0], t: 0, editing: -1 };
const R = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
/** painel com o canto de cima à esquerda chanfrado */
function panel(g: G, x: number, y: number, w: number, h: number, col: string, ch = 6, edge?: string) {
  for (let r = 0; r < h; r++) { const cut = Math.max(0, ch - r); R(g, col, x + cut, y + r, w - cut, 1); }
  if (edge) { for (let r = 0; r < ch; r++) R(g, edge, x + ch - r - 1, y + r, 1, 1); R(g, edge, x + ch, y, w - ch, 1); R(g, edge, x, y + ch, 1, h - ch); R(g, edge, x, y + h - 1, w, 1); R(g, edge, x + w - 1, y, 1, h); }
}
function dither(g: G, x: number, y: number, w: number, h: number, c: string, ph = 0) {
  g.fillStyle = c;
  for (let j = 0; j < h; j++) for (let i = (j + ph) & 1; i < w; i += 2) g.fillRect(x + i, y + j, 1, 1);
}
// ---------- itens ----------
type Item = { id: string; name: () => string; desc: () => string; run: () => void };
const PLAY: Item[] = [
  { id: 'gp', name: () => t('singleRace'), desc: () => t('mm_dGp'), run: openGpMenu },
  { id: 'practice', name: () => t('practice'), desc: () => t('mm_dPractice'), run: openPrMenu },
  { id: 'endless', name: () => t('mm_endless'), desc: () => t('mm_dEndless'), run: () => startEndless() },
  { id: 'test', name: () => t('mm_test'), desc: () => t('mm_dTest'), run: startTest },
  { id: 'settings', name: () => t('mm_settings'), desc: () => t('mm_dSettings'), run: openSettings }
];
// layout relativo ao tamanho da tela (a resolução é escolhida em Ajustes: 256×224 a 426×240)
const M = 8, TOP = 46;
/** cartões: o grande à esquerda, quatro menores em grade (recalculado a cada quadro) */
let CARDS: [number, number, number, number][] = [];
function layout() {
  const W = ST.W, H = ST.H, bot = H - 30, ah = bot - TOP, aw = W - 2 * M,
    bw = Math.round(aw * 0.4), gap = 5, sw = Math.floor((aw - bw - 2 * gap) / 2), sh = Math.floor((ah - gap) / 2),
    x1 = M + bw + gap, x2 = x1 + sw + gap;
  CARDS = [[M, TOP, bw, ah], [x1, TOP, sw, sh], [x2, TOP, aw - bw - sw - 2 * gap, sh], [x1, TOP + sh + gap, sw, ah - sh - gap], [x2, TOP + sh + gap, aw - bw - sw - 2 * gap, ah - sh - gap]];
}
/** texto em até duas linhas dentro da largura w (quebra no espaço) */
function wrap(s: string, w: number): string[] {
  if (textW(s) <= w || s.indexOf(' ') < 0) return [s];
  const p = s.split(' ');
  let a = p[0], i = 1;
  while (i < p.length && textW(a + ' ' + p[i]) <= w) a += ' ' + p[i++];
  return [a, p.slice(i).join(' ')];
}
const NAV: Record<string, number[]> = { ArrowRight: [1, 2, 2, 4, 4], ArrowLeft: [0, 0, 1, 0, 3], ArrowDown: [0, 3, 4, 3, 4], ArrowUp: [0, 1, 2, 1, 2] };
const PROF_ROWS = 3; // nome, sobrenome, idioma

/** chamado ao abrir o menu (vindo do título ou voltando de um modo) */
export function menuOpen() {
  MM.t = 0;
  MM.editing = -1;
}
function langStep(d: number) {
  const i = LANGS.indexOf(I18N.lang);
  setLang(LANGS[(i + d + LANGS.length) % LANGS.length] as Lang);
  sfx('beep');
}
/** escolhe um item do menu pelo id (usado pelos testes automáticos) */
export function menuGo(id: string) {
  const i = PLAY.findIndex(p => p.id === id);
  if (i < 0) return;
  MM.tab = 0;
  MM.sel[0] = i;
  menuActivate();
}
/** Escolher (Enter, A, clique) */
export function menuActivate() {
  audioInit();
  if (MM.tab === 0) {
    sfx('go');
    PLAY[MM.sel[0]].run();
    return;
  }
  const r = MM.sel[1];
  if (r < 2) startEdit(r);
  else langStep(1);
}
function move(code: string) {
  if (MM.tab === 0) {
    const m = NAV[code];
    if (m && m[MM.sel[0]] !== MM.sel[0]) { MM.sel[0] = m[MM.sel[0]]; sfx('beep'); }
  } else {
    if (code === 'ArrowDown' && MM.sel[1] < PROF_ROWS - 1) { MM.sel[1]++; sfx('beep'); }
    if (code === 'ArrowUp' && MM.sel[1] > 0) { MM.sel[1]--; sfx('beep'); }
    if (MM.sel[1] === 2 && (code === 'ArrowLeft' || code === 'ArrowRight')) langStep(code === 'ArrowLeft' ? -1 : 1);
  }
}
function setTab(i: number) {
  if (i === MM.tab) return;
  MM.tab = i;
  MM.t = 0;
  sfx('beep');
}
// ---------- edição do nome (campo de texto escondido: funciona com teclado físico e com o teclado do celular) ----------
let inp: HTMLInputElement | null = null;
function startEdit(row: number) {
  if (!inp) return;
  MM.editing = row;
  const key = row === 0 ? 'name' : 'surname';
  inp.value = ST.profile[key];
  inp.maxLength = NAME_MAX;
  inp.focus();
  inp.setSelectionRange(inp.value.length, inp.value.length);
}
function endEdit() {
  MM.editing = -1;
  if (inp) inp.blur();
}
// ---------- passo (controle) ----------
let padPrev: Record<string, boolean> = {};
export function menuTick(dt: number) {
  if (ST.state !== 'menu' || ST.settingsOpen) return;
  MM.t += dt;
  // fundo: a câmera passeia devagar pela pista
  ST.pos = (ST.pos + ST.MAX_SPEED * 0.18 * dt) % ST.trackLength;
  ST.playerX = 0;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    const b = (i: number) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const now: Record<string, boolean> = {
      ArrowLeft: b(14) || gp.axes[0] < -0.5, ArrowRight: b(15) || gp.axes[0] > 0.5,
      ArrowUp: b(12) || gp.axes[1] < -0.5, ArrowDown: b(13) || gp.axes[1] > 0.5,
      back: b(1), lb: b(4), rb: b(5)
    };
    for (const k in now) if (now[k] && !padPrev[k]) {
      if (k === 'back') backToTitle();
      else if (k === 'lb') setTab(0);
      else if (k === 'rb') setTab(1);
      else move(k);
    }
    padPrev = now;
    break;
  }
}
// ---------- desenho ----------
function logo(g: G, x: number, y: number) {
  const s = 'FINAL DRIVE', w = textW(s, 2);
  text(g, s, x + 1, y + 1, P.purD, 2, null);
  text(g, s, x, y, P.white, 2, P.black);
  const sx = x + ((MM.t * 70) % (w + 120)) - 60;
  g.save();
  g.beginPath();
  g.rect(sx, y, 8, 16);
  g.clip();
  text(g, s, x, y, P.gold, 2, null);
  g.restore();
  R(g, P.pur, x, y + 17, w, 2);
  R(g, P.gold, x, y + 17, 16, 2);
}
function profilePanel(g: G) {
  const w = Math.min(140, ST.W - 160), x = ST.W - M - w, y = 8, h = 24;
  panel(g, x, y, w, h, P.dark, 6);
  const c = CAR_COLORS[ST.profile.color] || CAR_COLORS[0];
  R(g, c[2] || c[1], x + 8, y + 5, 14, 14);
  R(g, c[1], x + 8, y + 5, 14, 3);
  R(g, mixHex(c[1], P.black, 0.35), x + 8, y + 16, 14, 3);
  let nm = playerName();
  while (nm.length > 1 && textW(nm) > w - 34) nm = nm.slice(0, -1);
  text(g, nm, x + 28, y + 5, P.white, 1, P.black);
  text(g, t('mm_profile'), x + 28, y + 14, P.rock, 1, null);
}
function tabs(g: G) {
  const y = 34, names = [t('mm_play'), t('mm_profile')];
  let x = M;
  R(g, P.rockD, x, y, 11, 9); text(g, 'Q', x + 3, y + 1, P.dark, 1, null);
  x += 16;
  TABR.length = 0;
  names.forEach((n, i) => {
    const w = textW(n);
    text(g, n, x, y + 1, i === MM.tab ? P.white : P.rock, 1, P.black);
    if (i === MM.tab) R(g, P.gold, x, y + 10, w, 1);
    TABR.push([x - 2, y - 2, w + 4, 13]);
    x += w + 10;
  });
  R(g, P.rockD, x, y, 11, 9); text(g, 'E', x + 3, y + 1, P.dark, 1, null);
}
const TABR: [number, number, number, number][] = [];
/** arte de cada cartão: o grande mostra o seu carro na pista; os menores, um ícone por modo */
function cardArt(g: G, i: number, x: number, y: number, w: number, h: number, on: boolean) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (i === 0) {
    const hy = y + Math.round(h * 0.42);
    R(g, P.sky1 || P.blu, x, y, w, hy - y);
    R(g, P.sky4 || P.glass, x, hy - 6, w, 6);
    R(g, P.grassL, x, hy, w, y + h - hy);
    const cx = x + w / 2;
    for (let r = 0; r < y + h - hy; r++) {
      const hw = 3 + r * 1.25, band = ((r + Math.floor(MM.t * 24)) >> 2) & 1;
      R(g, band ? P.grassD : P.grassL, x, hy + r, w, 1);
      R(g, band ? P.roadD : P.roadL, cx - hw, hy + r, hw * 2, 1);
      R(g, band ? P.rumR : P.rumW, cx - hw - Math.max(1, hw / 7), hy + r, Math.max(1, hw / 7), 1);
      R(g, band ? P.rumR : P.rumW, cx + hw, hy + r, Math.max(1, hw / 7), 1);
    }
    // o carro do jogador (fatias do modelo, com as cores e a pintura escolhidas)
    const m = curModel(), sl = IMG.slices;
    if (m && sl && sl.length) {
      const st = sliceStep(m), bx = Math.round(cx - m.w / 2), by = y + h - m.h - 4;
      if (IMG.carShadow) g.drawImage(IMG.carShadow, bx - 2, by + m.h - IMG.carShadow.height + 1 - Math.round(st.up * (sl.length - 1) / 2));
      for (let k = sl.length - 1; k >= 0; k--) {
        if ((k === m.wheelF || k === m.wheelR) && IMG.wheelSlice) g.drawImage(IMG.wheelSlice, bx, by - Math.round(st.up * k));
        g.drawImage(sl[k], bx, by - Math.round(st.up * k));
      }
    }
    if (!on) dither(g, x, y, w, h, P.dark, 0);
  } else {
    const col = on ? P.pur : P.rockD, hi = on ? P.gold : P.rock, ax = x + w - 34, ay = y + h - 30;
    if (i === 1) { // cronômetro
      for (let a = 0; a < 24; a++) { const an = a / 24 * Math.PI * 2; R(g, col, ax + 14 + Math.cos(an) * 11, ay + 14 + Math.sin(an) * 11, 2, 2); }
      R(g, col, ax + 12, ay - 1, 5, 3);
      const an = MM.t * (on ? 3 : 0.5);
      for (let r = 0; r < 9; r++) R(g, hi, ax + 14 + Math.cos(an - 1.57) * r, ay + 14 + Math.sin(an - 1.57) * r, 1, 1);
    } else if (i === 2) { // infinito
      for (let a = 0; a < 48; a++) { const an = a / 48 * Math.PI * 2, d = 1 + Math.sin(an) ** 2; R(g, col, ax + 14 + 13 * Math.cos(an) / d, ay + 14 + 13 * Math.sin(an) * Math.cos(an) / d, 2, 2); }
      const an = MM.t * (on ? 2.5 : 0.6), d = 1 + Math.sin(an) ** 2;
      R(g, hi, ax + 13 + 13 * Math.cos(an) / d, ay + 13 + 13 * Math.sin(an) * Math.cos(an) / d, 3, 3);
    } else if (i === 3) { // cones
      for (let k = 0; k < 3; k++) { const cx2 = ax + 2 + k * 11, cy = ay + 26; for (let r = 0; r < 12; r++) R(g, r > 4 && r < 7 ? P.white : on ? P.orange : col, cx2 + 5 - r * 0.35, cy - 12 + r, 1 + r * 0.7, 1); R(g, P.dark, cx2, cy, 10, 2); }
    } else { // engrenagem
      const an = MM.t * (on ? 1.2 : 0.2);
      for (let a = 0; a < 8; a++) { const b = an + a / 8 * Math.PI * 2; R(g, col, ax + 12 + Math.cos(b) * 12, ay + 12 + Math.sin(b) * 12, 5, 5); }
      for (let a = 0; a < 20; a++) { const b = a / 20 * Math.PI * 2; R(g, col, ax + 13 + Math.cos(b) * 8, ay + 13 + Math.sin(b) * 8, 3, 3); }
    }
  }
  g.restore();
}
function playTab(g: G) {
  CARDS.forEach(([cx, cy, cw, ch], i) => {
    const on = MM.sel[0] === i,
      intro = Math.max(0, 1 - (MM.t - 0.06 * i) * 4),
      ox = Math.round(intro * intro * 50),
      blink = Math.floor(MM.t * 4) % 2;
    panel(g, cx + ox, cy, cw, ch, on ? P.dark : mixHex(P.dark, P.black, 0.35), 8, on ? (blink ? P.gold : P.goldD) : undefined);
    if (i === 0) cardArt(g, 0, cx + ox + 4, cy + 26, cw - 8, ch - 30, on);
    else cardArt(g, i, cx + ox, cy, cw, ch, on);
    const lines = wrap(PLAY[i].name(), cw - 14);
    lines.forEach((ln, j) => text(g, ln, cx + ox + 9, cy + 7 + j * 9, on ? P.white : P.rock, 1, P.black));
    if (i === 0) text(g, t('mm_gpSub'), cx + ox + 9, cy + 7 + lines.length * 9, on ? P.gold : P.rockD, 1, null);
    if (on) R(g, P.gold, cx + ox + cw - 5, cy + ch - 5, 4, 4);
  });
}
const ROWS_Y = 50;
function profileTab(g: G) {
  const rows: [string, string][] = [
    [t('mm_name'), ST.profile.name || '-'],
    [t('mm_surname'), ST.profile.surname || '-'],
    [t('mm_lang'), '< ' + LANG_SHOW[I18N.lang] + ' >']
  ];
  rows.forEach(([k, v], i) => {
    const y = ROWS_Y + i * 22, on = MM.sel[1] === i,
      intro = Math.max(0, 1 - (MM.t - 0.06 * i) * 4), ox = Math.round(intro * intro * 50);
    const rw = ST.W - 2 * M;
    panel(g, M + ox, y, rw, 18, on ? P.dark : mixHex(P.dark, P.black, 0.35), 6, on ? (Math.floor(MM.t * 4) % 2 ? P.gold : P.goldD) : undefined);
    text(g, k, M + 10 + ox, y + 6, on ? P.white : P.rock, 1, P.black);
    const editing = MM.editing === i,
      val = editing && inp ? cleanName(inp.value, NAME_MAX) + (Math.floor(MM.t * 3) % 2 ? '_' : ' ') : v;
    text(g, val, ST.W - M - 10 + ox - textW(val), y + 6, editing ? P.gold : on ? P.white : P.rock, 1, P.black);
  });
  wrap(t('mm_profHint'), ST.W - 2 * M - 4).forEach((ln, j) => text(g, ln, M + 2, ROWS_Y + 3 * 22 + 4 + j * 9, P.rock, 1, P.black));
}
const LANG_SHOW: Record<string, string> = { pt: 'PORTUGUES', en: 'ENGLISH', ja: 'にほんご' };
function ticker(g: G) {
  const x = M, y = ST.H - 27, w = ST.W - 2 * M, h = 12;
  panel(g, x, y, w, h, P.dark, 4);
  R(g, P.pur, x + 4, y, 10, h);
  text(g, 'I', x + 7, y + 3, P.white, 1, null);
  const tip = (MM.tab === 0 ? PLAY[MM.sel[0]].desc() : MM.editing >= 0 ? t('mm_editHint') : t('mm_dProfile')) + '     ';
  const tw = textW(tip) + 6, tx = x + 18 - ((MM.t * 28) % tw);
  g.save();
  g.beginPath();
  g.rect(x + 16, y, w - 18, h);
  g.clip();
  text(g, tip, Math.round(tx), y + 3, P.white, 1, null);
  text(g, tip, Math.round(tx + tw), y + 3, P.white, 1, null);
  g.restore();
}
function btnIcon(g: G, x: number, y: number, label: string) {
  for (let r = 0; r < 9; r++) { const hw = [2, 3, 4, 4, 4, 4, 4, 3, 2][r]; R(g, P.rock, x + 4 - hw, y + r, hw * 2 + 1, 1); }
  text(g, label, x + 2, y + 1, P.dark, 1, null);
}
function prompts(g: G) {
  const items: [string, string][] = [['A', t('mm_select')], ['B', t('mm_back')]];
  let x = ST.W - 8;
  for (let i = items.length - 1; i >= 0; i--) {
    const [k, l] = items[i], w = 12 + textW(l);
    x -= w;
    btnIcon(g, x, ST.H - 12, k);
    text(g, l, x + 12, ST.H - 11, P.rock, 1, P.black);
    x -= 10;
  }
  text(g, 'V' + __VERSION__, M, ST.H - 11, P.rockD, 1, null);
}
export function menuDraw() {
  if (ST.state !== 'menu' || ST.settingsOpen) return;
  const g = ST.ctx;
  layout();
  g.fillStyle = 'rgba(12,10,24,0.62)';
  g.fillRect(0, 0, ST.W, ST.H);
  logo(g, M, 8);
  profilePanel(g);
  tabs(g);
  if (MM.tab === 0) playTab(g);
  else profileTab(g);
  ticker(g);
  prompts(g);
  // entrada: o menu inteiro acende em degraus
  if (MM.t < 0.25) {
    g.fillStyle = `rgba(0,0,0,${1 - MM.t / 0.25})`;
    g.fillRect(0, 0, ST.W, ST.H);
  }
}
// ---------- entrada ----------
function hitAt(px: number, py: number) {
  for (let i = 0; i < TABR.length; i++) { const [x, y, w, h] = TABR[i]; if (px >= x && px < x + w && py >= y && py < y + h) { setTab(i); return; } }
  if (MM.tab === 0) {
    for (let i = 0; i < CARDS.length; i++) {
      const [x, y, w, h] = CARDS[i];
      if (px >= x && px < x + w && py >= y && py < y + h) {
        if (MM.sel[0] === i) menuActivate();
        else { MM.sel[0] = i; sfx('beep'); }
        return;
      }
    }
  } else {
    for (let i = 0; i < PROF_ROWS; i++) {
      const y = ROWS_Y + i * 22;
      if (py >= y && py < y + 18 && px >= M && px < ST.W - M) {
        MM.sel[1] = i;
        if (i === 2) langStep(px < ST.W / 2 ? -1 : 1);
        else startEdit(i);
        return;
      }
    }
  }
}
export function init() {
  document.body.classList.add('cmenu');
  // campo escondido para editar nome e sobrenome
  inp = document.createElement('input');
  inp.type = 'text';
  inp.autocomplete = 'off';
  inp.setAttribute('aria-label', 'nome');
  Object.assign(inp.style, { position: 'fixed', left: '-1000px', top: '0', opacity: '0', width: '10px' });
  document.body.appendChild(inp);
  inp.addEventListener('input', () => {
    if (MM.editing < 0 || !inp) return;
    const key = MM.editing === 0 ? 'name' : 'surname';
    ST.profile[key] = cleanName(inp.value, NAME_MAX);
    saveProfile();
    const html = document.getElementById(MM.editing === 0 ? 'mName' : 'mSurname') as HTMLInputElement | null;
    if (html) html.value = ST.profile[key];
  });
  inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'Tab') { e.preventDefault(); endEdit(); sfx('beep'); }
  });
  inp.addEventListener('keyup', e => e.stopPropagation());
  inp.addEventListener('blur', () => { MM.editing = -1; });
  // teclas do menu (antes do resto do jogo)
  addEventListener('keydown', e => {
    if (ST.state !== 'menu' || ST.settingsOpen || MM.editing >= 0) return;
    if (e.code === 'F2' || e.code === 'Backquote' || e.code === 'Quote') return;
    const tg = e.target as HTMLElement;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'SELECT' || tg.tagName === 'TEXTAREA')) return;
    let used = true;
    if (e.code.startsWith('Arrow')) move(e.code);
    else if (e.code === 'Enter' || e.code === 'Space') menuActivate();
    else if (e.code === 'Escape' || e.code === 'Backspace') backToTitle();
    else if (e.code === 'KeyQ' || e.code === 'PageUp') setTab(0);
    else if (e.code === 'KeyE' || e.code === 'PageDown') setTab(1);
    else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  ST.canvas.addEventListener('pointerdown', e => {
    if (ST.state !== 'menu' || ST.settingsOpen) return;
    const r = ST.canvas.getBoundingClientRect();
    hitAt((e.clientX - r.left) / r.width * ST.W, (e.clientY - r.top) / r.height * ST.H);
  });
}
