// Menu principal no canvas (substitui o menu em HTML), no estilo do mockup aprovado pelo Victor:
// painéis com o canto de cima chanfrado, abas JOGAR / OPÇÕES, perfil no canto, faixa de dica correndo
// embaixo (fonte pequena) e legenda de botões. JOGAR: cartão grande reservado à CAMPANHA (trancada por enquanto) e
// quatro menores: CORRIDA ÚNICA, MULTIPLAYER (trancado), INFINITO e TIME ATTACK (o treino livre).
// OPÇÕES (P122, pedido do Victor): blocos no mesmo formato da aba JOGAR — PERFIL (grande), UNIDADES, SOM, GRÁFICOS
// e RECORDES; escolher um bloco abre a lista dele (cada linha usa o controle equivalente dos Ajustes, então tudo
// continua salvo e aplicado do mesmo jeito). B / Esc na lista volta aos blocos.
// A pista de testes saiu do menu: fica nos Ajustes (F2 → Geral) e na tecla T no menu.
// Controles: setas / direcional; Enter, Espaço ou A escolhe; Esc ou B volta à tela de título; Q / E ou LB / RB trocam
// de aba; clique ou toque nos cartões, abas e linhas.
import { ST } from "../core/state";
import { t, I18N, LANGS, type Lang } from "../core/i18n";
import { text, textW } from "../render/font";
import { P, mixHex } from "../render/palette";
import { IMG } from "../render/sprites";
import { sfx, audioInit } from "../audio/audio";
import { openGpMenu, openPrMenu } from "./gpScreens";
import { startEndless } from "../modes/endless";
import { openSettings, startTest } from "./screens";
import { CAR_COLORS, NAME_MAX, cleanName, playerName, saveProfile } from "./profile";
import { setLang } from "./lang";
import { smallText, smallW } from "../render/fontSmall";
import { endlessBest, records } from "../race/records";
import { fmtKm } from "../modes/endless";
import { backToTitle } from "./attract";

type G = CanvasRenderingContext2D;
/** tab: aba; sel: cartão escolhido em cada aba; sub: bloco de OPÇÕES aberto (-1 = nenhum); row: linha na lista */
export const MM = { tab: 0, sel: [1, 0], t: 0, editing: -1, scroll: 0, sub: -1, row: 0 };
const TABS = 2;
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
type Item = { id: string; name: () => string; desc: () => string; run: () => void; locked?: boolean };
const PLAY: Item[] = [
  { id: 'campaign', name: () => t('mm_campaign'), desc: () => t('mm_dCampaign'), run: () => {}, locked: true },
  { id: 'gp', name: () => t('singleRace'), desc: () => t('mm_dGp'), run: openGpMenu },
  { id: 'multi', name: () => t('mm_multi'), desc: () => t('mm_dMulti'), run: () => {}, locked: true },
  { id: 'endless', name: () => t('mm_endless'), desc: () => t('mm_dEndless'), run: () => startEndless() },
  { id: 'practice', name: () => t('mm_timeAttack'), desc: () => t('mm_dPractice'), run: openPrMenu },
  { id: 'test', name: () => t('mm_test'), desc: () => t('mm_dTest'), run: startTest, locked: false }
];
// ---------- OPÇÕES: cada linha liga a um controle dos Ajustes (id) ou é um campo do perfil ----------
type Opt = { label: () => string; id?: string; kind: 'edit' | 'select' | 'check' | 'range' | 'button'; key?: 'name' | 'surname'; run?: () => void };
/** blocos de OPÇÕES (rows vazio = RECORDES, que é só leitura) */
type Block = { id: string; name: () => string; desc: () => string; rows: Opt[] };
const BLOCKS: Block[] = [
  { id: 'profile', name: () => t('mm_profile'), desc: () => t('mm_dProfile'), rows: [
    { label: () => t('mm_name'), kind: 'edit', key: 'name' },
    { label: () => t('mm_surname'), kind: 'edit', key: 'surname' },
    { label: () => t('mm_lang'), id: 'sLang', kind: 'select' }
  ] },
  { id: 'units', name: () => t('mm_units'), desc: () => t('mm_dUnits'), rows: [
    { label: () => t('mm_uSpeed'), id: 'sUSpeed', kind: 'select' },
    { label: () => t('mm_uDist'), id: 'sUDist', kind: 'select' },
    { label: () => t('mm_uWeight'), id: 'sUWeight', kind: 'select' }
  ] },
  { id: 'sound', name: () => t('mm_sound'), desc: () => t('mm_dSound'), rows: [
    { label: () => t('mm_vMusic'), id: 'vMusic', kind: 'range' },
    { label: () => t('mm_vSfx'), id: 'vSfx', kind: 'range' },
    { label: () => t('mm_vCrowd'), id: 'vCrowd', kind: 'range' }
  ] },
  { id: 'graphics', name: () => t('mm_graphics'), desc: () => t('mm_dGraphics'), rows: [
    { label: () => t('mm_res'), id: 'sRes', kind: 'select' },
    { label: () => t('mm_ground'), id: 'fGround', kind: 'check' },
    { label: () => t('mm_posts'), id: 'fPosts', kind: 'check' },
    { label: () => t('mm_fog'), id: 'sFog', kind: 'check' },
    { label: () => t('mm_advanced'), kind: 'button', run: openSettings }
  ] },
  { id: 'records', name: () => t('mm_records'), desc: () => t('mm_dRecords'), rows: [] }
];
const curRows = () => (MM.sub >= 0 ? BLOCKS[MM.sub].rows : []);
const ctl = (id?: string) => (id ? document.getElementById(id) as (HTMLInputElement & HTMLSelectElement) | null : null);
/** texto de um controle na fonte do jogo (sem acentos e sem símbolos que ela não tem) */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/×/g, 'X').replace(/·/g, '/').toUpperCase().replace(/[^A-Z0-9 .,:\-\/!?%+()<>]/g, '').trim();
function optValue(o: Opt): string {
  if (o.kind === 'edit') return ST.profile[o.key!] || '-';
  if (o.kind === 'button') return '>';
  const c = ctl(o.id);
  if (!c) return '-';
  if (o.kind === 'check') return c.checked ? t('mm_on') : t('mm_off');
  if (o.kind === 'range') return c.value + '%';
  if (o.id === 'sLang') return LANG_SHOW[c.value] || c.value;
  const op = c.options[c.selectedIndex];
  return plain(op ? op.text.split('(')[0] : c.value);
}
function optStep(o: Opt, d: number) {
  const c = ctl(o.id);
  if (o.kind === 'edit') { startEdit(o.key === 'name' ? 0 : 1); return; }
  if (o.kind === 'button') { o.run && o.run(); return; }
  if (!c) return;
  if (o.kind === 'check') {
    c.checked = !c.checked;
    c.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (o.kind === 'range') {
    c.value = String(clampN(+c.value + d * 10, +c.min || 0, +c.max || 100));
    c.dispatchEvent(new Event('input', { bubbles: true }));
    c.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (o.id === 'sLang') {
    langStep(d);
    return;
  } else {
    const n = c.options.length;
    c.selectedIndex = ((c.selectedIndex + d) % n + n) % n;
    c.dispatchEvent(new Event('change', { bubbles: true }));
  }
  sfx('beep');
}
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// layout relativo ao tamanho da tela (a resolução é escolhida em Ajustes: 256×224 a 426×240), com margens e
// espaços proporcionais à largura para a tela respirar
let M = 14, GAP = 9, TOP = 54, BOT = 145;
/** cartões: o grande à esquerda, quatro menores em grade (recalculado a cada quadro; o mesmo para JOGAR e OPÇÕES) */
let CARDS: [number, number, number, number][] = [];
function layout() {
  const W = ST.W, H = ST.H;
  M = Math.round(W * 0.045);
  GAP = Math.round(W * 0.028);
  TOP = 54;
  BOT = H - 26 - Math.max(6, GAP - 2);
  const ah = BOT - TOP, aw = W - 2 * M, gap = GAP,
    bw = Math.round(aw * 0.4), sw = Math.floor((aw - bw - 2 * gap) / 2), sh = Math.floor((ah - gap) / 2),
    x1 = M + bw + gap, x2 = x1 + sw + gap, sw2 = aw - bw - sw - 2 * gap;
  CARDS = [[M, TOP, bw, ah], [x1, TOP, sw, sh], [x2, TOP, sw2, sh], [x1, TOP + sh + gap, sw, ah - sh - gap], [x2, TOP + sh + gap, sw2, ah - sh - gap]];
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

/** chamado ao abrir o menu (vindo do título ou voltando de um modo) */
export function menuOpen() {
  MM.t = 0;
  MM.editing = -1;
}
/** lista de um bloco: título em cima, linhas de 12 px com 4 px de respiro */
const ROW_H = 16, ROW_IN = 12, LIST_TOP = () => TOP + 16;
function visRows() { return Math.max(3, Math.floor((BOT - LIST_TOP() + (ROW_H - ROW_IN)) / ROW_H)); }
function langStep(d: number) {
  const i = LANGS.indexOf(I18N.lang);
  setLang(LANGS[(i + d + LANGS.length) % LANGS.length] as Lang);
  sfx('beep');
}
/** escolhe um item do menu pelo id (usado pelos testes automáticos) */
export function menuGo(id: string) {
  const i = PLAY.findIndex(p => p.id === id);
  if (i < 0) return;
  audioInit();
  PLAY[i].run();
}
/** Escolher (Enter, A, clique) */
export function menuActivate() {
  audioInit();
  if (MM.tab === 0) {
    const it = PLAY[MM.sel[0]];
    if (it.locked) { sfx('scrape'); lockShake = 0.3; return; }
    sfx('go');
    it.run();
    return;
  }
  if (MM.tab === 1) {
    if (MM.sub < 0) openBlock(MM.sel[1]);
    else if (curRows().length) optStep(curRows()[MM.row], 1);
  }
}
function openBlock(i: number) {
  MM.sub = i;
  MM.row = 0;
  MM.scroll = 0;
  MM.t = 0;
  sfx('go');
}
/** B / Esc: fecha o bloco aberto; nos blocos e em JOGAR, volta à tela de título */
function back() {
  if (MM.tab === 1 && MM.sub >= 0) {
    MM.sub = -1;
    MM.t = 0;
    sfx('beep');
    return;
  }
  backToTitle();
}
let lockShake = 0;
function move(code: string) {
  if (MM.tab === 0 || MM.sub < 0) {
    const m = NAV[code], k = MM.tab;
    if (m && m[MM.sel[k]] !== MM.sel[k]) { MM.sel[k] = m[MM.sel[k]]; sfx('beep'); }
  } else {
    const rows = curRows();
    if (!rows.length) return;
    if (code === 'ArrowDown' && MM.row < rows.length - 1) { MM.row++; sfx('beep'); }
    if (code === 'ArrowUp' && MM.row > 0) { MM.row--; sfx('beep'); }
    const o = rows[MM.row];
    if ((code === 'ArrowLeft' || code === 'ArrowRight') && o.kind !== 'edit' && o.kind !== 'button') optStep(o, code === 'ArrowLeft' ? -1 : 1);
    const v = visRows();
    if (MM.row < MM.scroll) MM.scroll = MM.row;
    if (MM.row >= MM.scroll + v) MM.scroll = MM.row - v + 1;
  }
}
function setTab(i: number) {
  i = (i + TABS) % TABS;
  if (i === MM.tab) return;
  MM.tab = i;
  MM.sub = -1;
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
  if (lockShake > 0) lockShake -= dt;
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
      if (k === 'back') back();
      else if (k === 'lb') setTab(MM.tab - 1);
      else if (k === 'rb') setTab(MM.tab + 1);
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
  const w = Math.min(140, ST.W - 170), x = ST.W - M - w, y = 10, h = 24;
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
  const y = 38, names = [t('mm_play'), t('mm_options')];
  let x = M;
  R(g, P.rockD, x, y, 11, 9); text(g, 'Q', x + 3, y + 1, P.dark, 1, null);
  x += 18;
  TABR.length = 0;
  names.forEach((n, i) => {
    const w = textW(n);
    text(g, n, x, y + 1, i === MM.tab ? P.white : P.rock, 1, P.black);
    if (i === MM.tab) R(g, P.gold, x, y + 10, w, 1);
    TABR.push([x - 3, y - 3, w + 6, 15]);
    x += w + 16;
  });
  R(g, P.rockD, x - 4, y, 11, 9); text(g, 'E', x - 1, y + 1, P.dark, 1, null);
}
const TABR: [number, number, number, number][] = [];
/** ícones dos cartões (pixel art desenhada por código; acendem e se mexem no cartão escolhido) */
function cardArt(g: G, i: number, x: number, y: number, w: number, h: number, on: boolean, locked: boolean) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const col = locked ? mixHex(P.rockD, P.dark, 0.4) : on ? P.pur : P.rockD, hi = locked ? P.rockD : on ? P.gold : P.rock,
    big = i === 0, sz = big ? 2 : 1, ax = x + w - (big ? 72 : 34), ay = y + h - (big ? 64 : 30), tm = MM.t;
  const B = (c: string, px: number, py: number, pw: number, ph: number) => R(g, c, ax + px * sz, ay + py * sz, pw * sz, ph * sz);
  if (i === 0) { // campanha: troféu
    B(col, 6, 2, 20, 3); B(col, 7, 5, 18, 8); B(col, 9, 13, 14, 3); B(col, 12, 16, 8, 3); B(col, 14, 19, 4, 4); B(col, 9, 23, 14, 3);
    B(col, 2, 4, 4, 2); B(col, 2, 6, 2, 5); B(col, 26, 4, 4, 2); B(col, 28, 6, 2, 5);
    B(hi, 9, 6, 2, 6); B(hi, 9, 6, 6, 1);
  } else if (i === 1) { // corrida única: bandeira quadriculada tremulando
    B(col, 2, 0, 1, 26);
    for (let cx2 = 0; cx2 < 6; cx2++) for (let cy = 0; cy < 4; cy++) {
      const wv = Math.round(Math.sin(cx2 * 0.9 - tm * (on ? 6 : 1.5)) * 1.2);
      B((cx2 + cy) % 2 ? col : hi, 3 + cx2 * 4, 1 + cy * 4 + wv, 4, 4);
    }
  } else if (i === 2) { // multiplayer: dois controles
    for (const [ox, oy] of [[0, 6], [14, 12]] as [number, number][]) {
      B(col, ox, oy, 16, 8); B(col, ox + 2, oy + 8, 4, 3); B(col, ox + 10, oy + 8, 4, 3);
      B(hi, ox + 2, oy + 3, 4, 1); B(hi, ox + 3, oy + 2, 1, 3); B(hi, ox + 11, oy + 2, 2, 2); B(hi, ox + 13, oy + 4, 2, 2);
    }
  } else if (i === 3) { // infinito
    for (let a = 0; a < 48; a++) { const an = a / 48 * Math.PI * 2, d = 1 + Math.sin(an) ** 2; B(col, 14 + 13 * Math.cos(an) / d, 14 + 13 * Math.sin(an) * Math.cos(an) / d, 2, 2); }
    const an = tm * (on ? 2.5 : 0.6), d = 1 + Math.sin(an) ** 2;
    B(hi, 13 + 13 * Math.cos(an) / d, 13 + 13 * Math.sin(an) * Math.cos(an) / d, 3, 3);
  } else { // time attack: cronômetro
    for (let a = 0; a < 24; a++) { const an = a / 24 * Math.PI * 2; B(col, 14 + Math.cos(an) * 11, 14 + Math.sin(an) * 11, 2, 2); }
    B(col, 12, -1, 5, 3);
    const an = tm * (on ? 3 : 0.5);
    for (let r = 0; r < 9; r++) B(hi, 14 + Math.cos(an - 1.57) * r, 14 + Math.sin(an - 1.57) * r, 1, 1);
  }
  g.restore();
}
/** cadeado (itens trancados) */
function padlock(g: G, x: number, y: number) {
  R(g, P.rock, x + 2, y, 6, 2); R(g, P.rock, x + 1, y + 1, 2, 5); R(g, P.rock, x + 7, y + 1, 2, 5);
  R(g, P.gold, x, y + 5, 10, 7); R(g, P.goldD, x, y + 10, 10, 2); R(g, P.dark, x + 4, y + 7, 2, 3);
}
/** grade de cartões (JOGAR e os blocos de OPÇÕES): entram deslizando em cascata; o escolhido tem a borda piscando */
function cardGrid(g: G, items: { name: () => string; locked?: boolean }[], sel: number, art: (g: G, i: number, x: number, y: number, w: number, h: number, on: boolean, locked: boolean) => void) {
  CARDS.forEach(([cx, cy, cw, ch], i) => {
    const it = items[i];
    if (!it) return;
    const on = sel === i,
      intro = Math.max(0, 1 - (MM.t - 0.06 * i) * 4),
      sh = on && it.locked && lockShake > 0 ? Math.round(Math.sin(lockShake * 60) * 2) : 0,
      ox = Math.round(intro * intro * 50) + sh,
      blink = Math.floor(MM.t * 4) % 2;
    panel(g, cx + ox, cy, cw, ch, on ? CARD_ON() : P.dark, 8, on ? (it.locked ? P.rock : blink ? P.gold : P.goldD) : undefined);
    const lines = wrap(it.name(), cw - 18),
      // nos cartões pequenos e baixos (320x180), o ícone some se for encostar no título: o texto vem primeiro
      tw = Math.max(...lines.map(l => textW(l))) + 12, tb = 10 + lines.length * 10 + (it.locked ? 14 : 0),
      clash = i > 0 && tw > cw - 38 && tb > ch - 32;
    if (!clash) art(g, i, cx + ox, cy, cw, ch, on, !!it.locked);
    lines.forEach((ln, j) => text(g, ln, cx + ox + 10, cy + 9 + j * 10, it.locked ? P.rockD : on ? P.white : P.rock, 1, P.black));
    if (it.locked) {
      padlock(g, cx + ox + 10, cy + 12 + lines.length * 10);
      smallText(g, t('mm_soon'), cx + ox + 24, cy + 16 + lines.length * 10, P.rockD, null);
    }
    if (on) R(g, it.locked ? P.rock : P.gold, cx + ox + cw - 6, cy + ch - 6, 4, 4);
  });
}
/** ícones dos blocos de OPÇÕES; o grande (PERFIL) mostra o próprio perfil */
function optArt(g: G, i: number, x: number, y: number, w: number, h: number, on: boolean) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const col = on ? P.pur : P.rockD, hi = on ? P.gold : P.rock, tm = MM.t, ax = x + w - 34, ay = y + h - 30;
  const B = (c: string, px: number, py: number, pw: number, ph: number) => R(g, c, ax + px, ay + py, pw, ph);
  if (i === 0) { // perfil: cor do carro, nome, sobrenome e idioma
    const c = CAR_COLORS[ST.profile.color] || CAR_COLORS[0], sx = x + 10, sy = y + 26;
    R(g, c[2] || c[1], sx, sy, 22, 22); R(g, c[1], sx, sy, 22, 5); R(g, mixHex(c[1], P.black, 0.35), sx, sy + 17, 22, 5);
    const tx = sx + 30, tw = w - (tx - x) - 10;
    const fit = (s: string) => { while (s.length > 1 && textW(s) > tw) s = s.slice(0, -1); return s; };
    text(g, fit(ST.profile.name || t('player')), tx, sy + 2, on ? P.white : P.rock, 1, P.black);
    if (ST.profile.surname) text(g, fit(ST.profile.surname), tx, sy + 13, on ? P.white : P.rock, 1, P.black);
    smallText(g, t('mm_lang'), sx, sy + 32, on ? P.gold : P.goldD, null);
    text(g, LANG_SHOW[I18N.lang] || I18N.lang, sx, sy + 40, P.rock, 1, P.black);
  } else if (i === 1) { // unidades: régua
    B(col, 0, 12, 30, 10);
    for (let k = 0; k <= 6; k++) B(hi, 2 + k * 4.3, 12, 1, k % 2 ? 3 : 5);
    smallText(g, 'KM', ax + 2, ay + 4, hi, null); smallText(g, 'MI', ax + 18, ay + 4, col, null);
  } else if (i === 2) { // som: alto-falante com ondas
    B(col, 2, 9, 6, 8); B(col, 8, 6, 3, 14); B(col, 11, 3, 3, 20);
    const n = on ? 1 + Math.floor(tm * 4) % 3 : 3;
    for (let k = 0; k < n; k++) { const r = 5 + k * 5; for (let a = -3; a <= 3; a++) B(k === n - 1 && on ? hi : col, 16 + r * Math.cos(a * 0.3) - 2, 13 + r * Math.sin(a * 0.3), 2, 2); }
  } else if (i === 3) { // gráficos: monitor com pixels
    B(col, 0, 2, 30, 20); B(mixHex(P.dark, P.black, 0.3), 2, 4, 26, 16); B(col, 12, 22, 6, 3); B(col, 7, 25, 16, 2);
    for (let py = 0; py < 4; py++) for (let px = 0; px < 6; px++) if ((px * 3 + py * 5 + Math.floor(tm * (on ? 5 : 1))) % 7 < 3) B((px + py) % 2 ? hi : col, 3 + px * 4, 5 + py * 4, 3, 3);
  } else { // recordes: pódio com estrela
    B(col, 0, 16, 10, 10); B(col, 10, 8, 10, 18); B(col, 20, 13, 10, 13);
    B(hi, 14, 12, 2, 6); B(hi, 3, 19, 4, 1); B(hi, 23, 16, 4, 1);
    if (!on || Math.floor(tm * 3) % 2) { B(P.gold, 14, 0, 2, 6); B(P.gold, 12, 2, 6, 2); }
  }
  g.restore();
}
function playTab(g: G) { cardGrid(g, PLAY, MM.sel[0], cardArt); }
function optionsTab(g: G) {
  if (MM.sub < 0) { cardGrid(g, BLOCKS, MM.sel[1], optArt); return; }
  // bloco aberto: título com o caminho e a lista
  const bk = BLOCKS[MM.sub], head = t('mm_options') + ' /', hw = smallW(head);
  smallText(g, head, M, TOP + 3, P.rock, null);
  text(g, bk.name(), M + hw + 4, TOP + 1, P.gold, 1, P.black);
  R(g, P.pur, M, TOP + 11, ST.W - 2 * M, 1);
  HEADR = [M - 2, TOP - 2, hw + 8 + textW(bk.name()), 14];
  if (!bk.rows.length) { recordsList(g); return; }
  const v = visRows(), rw = ST.W - 2 * M, rows = bk.rows, lx = M + 10;
  for (let k = 0; k < v && MM.scroll + k < rows.length; k++) {
    const i = MM.scroll + k, o = rows[i], y = LIST_TOP() + k * ROW_H, on = MM.row === i,
      intro = Math.max(0, 1 - (MM.t - 0.04 * k) * 5), ox = Math.round(intro * intro * 40);
    panel(g, M + ox, y, rw, ROW_IN, on ? CARD_ON() : P.dark, 4, on ? (Math.floor(MM.t * 4) % 2 ? P.gold : P.goldD) : undefined);
    text(g, o.label(), lx + ox, y + 2, on ? P.white : P.rock, 1, P.black);
    const editing = o.kind === 'edit' && MM.editing === (o.key === 'name' ? 0 : 1),
      val0 = editing && inp ? cleanName(inp.value, NAME_MAX) + (Math.floor(MM.t * 3) % 2 ? '_' : ' ') : optValue(o),
      arrows = on && (o.kind === 'select' || o.kind === 'range' || o.kind === 'check'),
      val = arrows ? '< ' + val0 + ' >' : val0;
    text(g, val, ST.W - M - 10 + ox - textW(val), y + 2, editing ? P.gold : on ? P.white : P.rock, 1, P.black);
    if (o.kind === 'range') {
      const c = ctl(o.id), f = c ? +c.value / 100 : 0, bx = lx + textW(o.label()) + 12 + ox, bw = ST.W - M - 10 - textW(val) - 12 - bx;
      if (bw > 24) { R(g, mixHex(P.dark, P.black, 0.4), bx, y + 4, bw, 3); R(g, on ? P.gold : P.rock, bx, y + 4, Math.round(bw * f), 3); }
    }
  }
  // barra de rolagem
  if (rows.length > v) {
    const x = ST.W - M + 3, y0 = LIST_TOP(), hh = v * ROW_H - (ROW_H - ROW_IN), bh = Math.max(6, hh * v / rows.length), by = y0 + (hh - bh) * MM.scroll / (rows.length - v);
    R(g, mixHex(P.dark, P.black, 0.4), x, y0, 2, hh);
    R(g, P.rock, x, by, 2, bh);
  }
}
let HEADR: [number, number, number, number] = [0, 0, 0, 0];
function fmtLap(s: number) {
  const m = Math.floor(s / 60), r = s - m * 60;
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2);
}
function recordsList(g: G) {
  const rec = records(), rows: [string, string, string][] = [];
  for (const k of ['nuuvem', 'oito']) {
    const nm = t(k === 'oito' ? 'trk_oito' : 'trk_nuuvem');
    rows.push([nm, t('mm_timeAttack'), rec.lap[k] ? fmtLap(rec.lap[k]) : '--:--.--']);
    rows.push([nm, t('singleRace'), rec.gpLap[k] ? fmtLap(rec.gpLap[k]) : '--:--.--']);
  }
  const eb = endlessBest();
  rows.push([t('mm_endless'), t('mm_distance'), eb ? fmtKm(eb) : '--']);
  rows.forEach(([a, b, c], k) => {
    const y = LIST_TOP() + k * ROW_H, intro = Math.max(0, 1 - (MM.t - 0.04 * k) * 5), ox = Math.round(intro * intro * 40);
    panel(g, M + ox, y, ST.W - 2 * M, ROW_IN, P.dark, 4);
    text(g, a, M + 10 + ox, y + 2, P.white, 1, P.black);
    smallText(g, b, M + Math.round((ST.W - 2 * M) * 0.45) + ox, y + 4, P.rock, null);
    text(g, c, ST.W - M - 10 + ox - textW(c), y + 2, c.startsWith('-') ? P.rockD : P.gold, 1, P.black);
  });
}
const LANG_SHOW: Record<string, string> = { pt: 'PORTUGUES', en: 'ENGLISH', ja: 'にほんご' };
function ticker(g: G) {
  const x = M, y = ST.H - 25, w = ST.W - 2 * M, h = 9;
  panel(g, x, y, w, h, P.dark, 3);
  R(g, P.pur, x + 3, y, 7, h);
  smallText(g, 'I', x + 5, y + 2, P.white, null);
  const tip = (MM.tab === 0 ? PLAY[MM.sel[0]].desc() : MM.editing >= 0 ? t('mm_editHint') : MM.sub < 0 ? BLOCKS[MM.sel[1]].desc() : curRows().length ? t('mm_dOptions') : t('mm_dRecords')) + '     ';
  const tw = smallW(tip) + 6, tx = x + 14 - ((MM.t * 24) % tw);
  g.save();
  g.beginPath();
  g.rect(x + 12, y, w - 14, h);
  g.clip();
  smallText(g, tip, tx, y + 2, P.white, null);
  smallText(g, tip, tx + tw, y + 2, P.white, null);
  g.restore();
}
function btnIcon(g: G, x: number, y: number, label: string) {
  for (let r = 0; r < 7; r++) { const hw = [2, 3, 3, 3, 3, 3, 2][r]; R(g, P.rock, x + 3 - hw, y + r, hw * 2 + 1, 1); }
  smallText(g, label, x + 2, y + 1, P.dark, null);
}
function prompts(g: G) {
  const items: [string, string][] = [['A', t('mm_select')], ['B', t('mm_back')]];
  let x = ST.W - M;
  const y = ST.H - 11;
  for (let i = items.length - 1; i >= 0; i--) {
    const [k, l] = items[i], w = 10 + smallW(l);
    x -= w;
    btnIcon(g, x, y, k);
    smallText(g, l, x + 10, y + 1, P.rock, null);
    x -= 8;
  }
  smallText(g, 'V' + __VERSION__, M, y + 1, P.rockD, null);
}
// tons do menu: fundo mais escuro que os cartões; o escolhido um tom acima
let BGk = '', BGc = '', CONc = '';
function tones() { if (BGk !== P.dark) { BGk = P.dark; BGc = mixHex(P.dark, P.black, 0.55); CONc = mixHex(P.dark, P.rockD, 0.4); } }
const BG = () => (tones(), BGc), CARD_ON = () => (tones(), CONc);
/** fundo: cor sólida com listras diagonais bem sutis andando devagar */
function background(g: G) {
  R(g, BG(), 0, 0, ST.W, ST.H);
  g.fillStyle = mixHex(P.dark, P.black, 0.42);
  const o = Math.floor(MM.t * 6) % 16;
  for (let y = 0; y < ST.H; y++) for (let x = -16 + ((o + y) % 16); x < ST.W; x += 16) g.fillRect(x, y, 5, 1);
}
export function menuDraw() {
  if (ST.state !== 'menu' || ST.settingsOpen) return;
  const g = ST.ctx;
  layout();
  background(g);
  logo(g, M, 10);
  profilePanel(g);
  tabs(g);
  if (MM.tab === 0) playTab(g);
  else optionsTab(g);
  ticker(g);
  prompts(g);
}
// ---------- entrada ----------
function hitAt(px: number, py: number) {
  for (let i = 0; i < TABR.length; i++) { const [x, y, w, h] = TABR[i]; if (px >= x && px < x + w && py >= y && py < y + h) { setTab(i); return; } }
  if (MM.tab === 0 || MM.sub < 0) {
    const k = MM.tab;
    for (let i = 0; i < CARDS.length; i++) {
      const [x, y, w, h] = CARDS[i];
      if (px >= x && px < x + w && py >= y && py < y + h) {
        if (MM.sel[k] === i) menuActivate();
        else { MM.sel[k] = i; sfx('beep'); }
        return;
      }
    }
    return;
  }
  // bloco aberto: o título volta aos blocos; as linhas mudam o valor
  const [hx, hy, hw, hh] = HEADR;
  if (px >= hx && px < hx + hw && py >= hy && py < hy + hh) { back(); return; }
  const rows = curRows(), v = visRows();
  for (let k = 0; k < v && MM.scroll + k < rows.length; k++) {
    const y = LIST_TOP() + k * ROW_H;
    if (py >= y && py < y + ROW_IN && px >= M && px < ST.W - M) {
      const i = MM.scroll + k, o = rows[i];
      MM.row = i;
      if (o.kind === 'edit' || o.kind === 'button' || o.kind === 'check') optStep(o, 1);
      else optStep(o, px < ST.W * 0.62 ? -1 : 1);
      return;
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
    else if (e.code === 'Escape' || e.code === 'Backspace') back();
    else if (e.code === 'KeyQ' || e.code === 'PageUp') setTab(MM.tab - 1);
    else if (e.code === 'KeyE' || e.code === 'PageDown') setTab(MM.tab + 1);
    else if (e.code === 'KeyT') menuGo('test'); // pista de testes (atalho de desenvolvimento)
    else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  ST.canvas.addEventListener('wheel', e => {
    if (ST.state !== 'menu' || MM.tab !== 1 || MM.sub < 0) return;
    move(e.deltaY > 0 ? 'ArrowDown' : 'ArrowUp');
    e.preventDefault();
  }, { passive: false });
  ST.canvas.addEventListener('pointerdown', e => {
    if (ST.state !== 'menu' || ST.settingsOpen) return;
    const r = ST.canvas.getBoundingClientRect();
    hitAt((e.clientX - r.left) / r.width * ST.W, (e.clientY - r.top) / r.height * ST.H);
  });
}
