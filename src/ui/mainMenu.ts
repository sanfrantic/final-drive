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
import { sfx, audioInit } from "../audio/audio";
import { openGpMenu, openPrMenu } from "./raceScreens";
import { startEndless } from "../modes/endless";
import { openSettings, startTest } from "./screens";
import { CAR_COLORS, NAME_MAX, playerName, saveProfile } from "./profile";
import { setLang } from "./lang";
import { smallText, smallW } from "../render/fontSmall";
import { rc } from "../race/rules";
import { type G, type Row, CARD_ON, LANG_SHOW, R, background, canvasPos, drawList, endTextEdit, header, inRect, keepVisible, nextRow, padEdges, panel, plain, prompts, rowActivate, rowClick, startTextEdit, textEditing, ticker, visRows, wrap } from "./widgets";
import { endlessBest, records, totalKey } from "../race/records";
import { fmtKm } from "../modes/endless";
import { backToTitle } from "./attract";

/** tab: aba; sel: cartão escolhido em cada aba; sub: bloco de OPÇÕES aberto (-1 = nenhum); row: linha na lista */
export const MM = { tab: 0, sel: [1, 0], t: 0, scroll: 0, sub: -1, row: 0 };
const TABS = 2;
// ---------- itens ----------
type Item = { id: string; name: () => string; desc: () => string; run: () => void; locked?: boolean };
const PLAY: Item[] = [
  { id: 'campaign', name: () => t('mm_campaign'), desc: () => t('mm_dCampaign'), run: () => {}, locked: true },
  { id: 'gp', name: () => t('singleRace'), desc: () => t('mm_dGp'), run: () => openGpMenu() },
  { id: 'multi', name: () => t('mm_multi'), desc: () => t('mm_dMulti'), run: () => {}, locked: true },
  { id: 'endless', name: () => t('mm_endless'), desc: () => t('mm_dEndless'), run: () => startEndless() },
  { id: 'practice', name: () => t('mm_timeAttack'), desc: () => t('mm_dPractice'), run: () => openPrMenu() },
  { id: 'test', name: () => t('mm_test'), desc: () => t('mm_dTest'), run: () => startTest(), locked: false }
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
    { label: () => t('mm_advanced'), kind: 'button', run: () => openSettings() }
  ] },
  { id: 'records', name: () => t('mm_records'), desc: () => t('mm_dRecords'), rows: [] }
];
let ROWS: Row[] = [];
const curRows = () => (MM.sub >= 0 ? ROWS : []);
const ctl = (id?: string) => (id ? document.getElementById(id) as (HTMLInputElement & HTMLSelectElement) | null : null);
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
let editKey = '';
/** linha da lista (widgets.ts) para uma opção ligada aos Ajustes ou ao perfil */
export function optRow(o: Opt): Row {
  const r: Row = { label: o.label, value: () => optValue(o) };
  if (o.kind === 'edit') {
    const key = o.key!;
    r.act = () => { editKey = key; startTextEdit(() => ST.profile[key], v => { ST.profile[key] = v; saveProfile(); const h = document.getElementById(key === 'name' ? 'mName' : 'mSurname') as HTMLInputElement | null; if (h) h.value = v; }, NAME_MAX, () => { editKey = ''; sfx('beep'); }); };
    r.editing = () => textEditing() && editKey === key;
  } else if (o.kind === 'button') r.act = () => o.run && o.run();
  else r.step = d => optStep(o, d);
  if (o.kind === 'range') r.frac = () => { const c = ctl(o.id); return c ? +c.value / 100 : 0; };
  return r;
}
/** linhas de um bloco de OPÇÕES pelo id (a pausa usa as de som) */
export const blockRows = (id: string) => (BLOCKS.find(b => b.id === id) || BLOCKS[0]).rows.map(optRow);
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
const NAV: Record<string, number[]> = { ArrowRight: [1, 2, 2, 4, 4], ArrowLeft: [0, 0, 1, 0, 3], ArrowDown: [0, 3, 4, 3, 4], ArrowUp: [0, 1, 2, 1, 2] };

/** chamado ao abrir o menu (vindo do título ou voltando de um modo) */
export function menuOpen() {
  MM.t = 0;
  endTextEdit();
}
/** lista de um bloco: título em cima, linhas de 12 px com 4 px de respiro */
const ROW_H = 16, ROW_IN = 12, LIST_TOP = () => TOP + 16;
const listVis = () => visRows(BOT - LIST_TOP());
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
    else if (curRows().length) rowActivate(curRows()[MM.row]);
  }
}
function openBlock(i: number) {
  MM.sub = i;
  ROWS = BLOCKS[i].rows.map(optRow);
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
    const was = MM.row;
    if (code === 'ArrowDown') MM.row = nextRow(rows, MM.row, 1);
    if (code === 'ArrowUp') MM.row = nextRow(rows, MM.row, -1);
    if (MM.row !== was) sfx('beep');
    const o = rows[MM.row];
    if ((code === 'ArrowLeft' || code === 'ArrowRight') && o.step) o.step(code === 'ArrowLeft' ? -1 : 1);
    MM.scroll = keepVisible(MM.row, MM.scroll, listVis());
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
// ---------- passo (controle) ----------
let padPrev: Record<string, boolean> = {};
export function menuTick(dt: number) {
  if (ST.state !== 'menu' || ST.settingsOpen) return;
  MM.t += dt;
  if (lockShake > 0) lockShake -= dt;
  for (const k of padEdges(padPrev)) {
    if (textEditing()) continue;
    if (k === 'back') back();
    else if (k === 'a') menuActivate();
    else if (k === 'lb') setTab(MM.tab - 1);
    else if (k === 'rb') setTab(MM.tab + 1);
    else if (k !== 'start') move(k);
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
  const bk = BLOCKS[MM.sub];
  HEADR = header(g, t('mm_options'), bk.name(), TOP);
  if (!bk.rows.length) { recordsList(g); return; }
  LISTHIT = drawList(g, ROWS, MM.row, MM.scroll, M, LIST_TOP(), ST.W - 2 * M, BOT - LIST_TOP(), MM.t);
}
let HEADR: [number, number, number, number] = [0, 0, 0, 0];
let LISTHIT: { i: number; r: [number, number, number, number] }[] = [];
function fmtLap(s: number) {
  const m = Math.floor(s / 60), r = s - m * 60;
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2);
}
function recordsList(g: G) {
  // tabela: uma linha por tipo de recorde, uma coluna por circuito; o Infinito fica na última linha
  const rec = records(), trk = ['nuuvem', 'oito'], tot = (k: string) => rec.gpTotal[totalKey(k, rc.laps)];
  const lines: [string, (k: string) => number | undefined][] = [
    [t('mm_timeAttack'), k => rec.lap[k]],
    [t('rec_quali'), k => rec.qLap[k]],
    [t('rec_raceLap'), k => rec.gpLap[k]],
    [rc.laps === 1 ? t('rec_total1') : t('rec_totalN', rc.laps), tot]
  ];
  const n = lines.length + 1, top = LIST_TOP() + 10, rh = Math.max(ROW_IN + 1, Math.min(ROW_H, Math.floor((BOT - top - ROW_IN) / (n - 1)))),
    W = ST.W - 2 * M, colX = (c: number) => M + Math.round(W * (0.46 + 0.27 * c)), colW = Math.round(W * 0.27);
  // cabeçalho com os nomes dos circuitos, alinhados à direita da coluna
  trk.forEach((k, c) => { const nm = t(k === 'oito' ? 'trk_oito' : 'trk_nuuvem'); smallText(g, nm, colX(c) + colW - 10 - smallW(nm), LIST_TOP(), P.goldD, null); });
  const row = (k: number, label: string, cells: string[]) => {
    const y = top + k * rh, intro = Math.max(0, 1 - (MM.t - 0.04 * k) * 5), ox = Math.round(intro * intro * 40);
    panel(g, M + ox, y, W, ROW_IN, P.dark, 4);
    smallText(g, label, M + 10 + ox, y + 4, P.rock, null);
    cells.forEach((c, i) => {
      const x = cells.length === 1 ? ST.W - M - 10 : colX(i) + colW - 10;
      text(g, c, x + ox - textW(c), y + 2, c.startsWith('-') ? P.rockD : P.gold, 1, P.black);
    });
  };
  lines.forEach(([label, get], k) => row(k, label, trk.map(id => { const v = get(id); return v ? fmtLap(v) : '--:--.--'; })));
  const eb = endlessBest();
  row(lines.length, t('mm_endless') + ' - ' + t('mm_distance'), [eb ? fmtKm(eb) : '--']);
}
export function menuDraw() {
  if (ST.state !== 'menu' || ST.settingsOpen) return;
  const g = ST.ctx;
  layout();
  background(g, MM.t);
  logo(g, M, 10);
  profilePanel(g);
  tabs(g);
  if (MM.tab === 0) playTab(g);
  else optionsTab(g);
  ticker(g, MM.tab === 0 ? PLAY[MM.sel[0]].desc() : textEditing() ? t('mm_editHint') : MM.sub < 0 ? BLOCKS[MM.sel[1]].desc() : curRows().length ? t('mm_dOptions') : t('mm_dRecords'), MM.t);
  prompts(g, [['A', t('mm_select')], ['B', t('mm_back')]], true);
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
  if (inRect(px, py, HEADR)) { back(); return; }
  const rows = curRows();
  for (const h of LISTHIT) if (inRect(px, py, h.r) && rows[h.i]) {
    MM.row = h.i;
    rowClick(rows[h.i], px, h.r[0], h.r[2]);
    return;
  }
}
export function init() {
  document.body.classList.add('cmenu');
  // teclas do menu (antes do resto do jogo)
  addEventListener('keydown', e => {
    if (ST.state !== 'menu' || ST.settingsOpen || textEditing()) return;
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
    const [x, y] = canvasPos(e);
    hitAt(x, y);
  });
}
