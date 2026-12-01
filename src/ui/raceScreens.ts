// Telas de corrida no canvas (P126; substituem os menus em HTML para o jogador):
// - CORRIDA ÚNICA e TIME ATTACK: cartão do circuito à esquerda (traçado, extensão e recorde; < > troca) e a lista
//   de opções à direita, terminando em LARGAR / COMEÇAR; ADVERSÁRIOS abre a lista de nomes.
// - PAUSA: janela sobre o jogo (CONTINUAR, RECOMEÇAR, SOM, MENU).
// - Resultados da corrida única (classificação com rolagem), do Infinito e "sem combustível".
// O painel F2 (Ajustes) e o painel da pista de testes continuam em HTML: são de desenvolvimento.
import { defaultTodOf } from "../render/ambient";
import { firstKey, kbIs } from "../input/binds";
import { ST } from "../core/state";
import { t } from "../core/i18n";
import { clamp, fmt } from "../core/util";
import type { TimeOfDay } from "../core/types";
import { text, textW } from "../render/font";
import { P } from "../render/palette";
import { mk } from "../render/sprites";
import { smallText, smallW } from "../render/fontSmall";
import { sfx, audioInit, stopMusic } from "../audio/audio";
import { RIVALS, pc, rc } from "../race/rules";
import { racersSorted, startGp } from "../race/ai";
import { records, totalKey } from "../race/records";
import { fmtGap, qualiRows, raceFromQuali, restartQuali, skipQuali, startSingleRace } from "../race/quali";
import { buildPlan } from "../track/plan";
import { startEndless, fmtKm } from "../modes/endless";
import { FULL_MAX, playerName, saveProfile } from "./profile";
import { openSetup } from "./setupScreen";
import { blockRows, menuOpen } from "./mainMenu";
import { start, startTest } from "./screens";
import { toMenu } from "./gpScreens";
import {
  type G, type Row, type PadKey, CARD_ON, R, background, canvasPos, dimGame, drawList, gapW, header, inRect, keepVisible, margin,
  nextRow, padEdges, panel, prompts, rowActivate, rowClick, startTextEdit, textEditing, ticker, visRows
} from "./widgets";

type Rect = [number, number, number, number];
const trackName = (id = rc.track) => t(id === 'oito' ? 'trk_oito' : 'trk_nuuvem');
const trackIds = () => Object.keys(ST.TRACKS || { nuuvem: 1, oito: 1 });

// ======================= CORRIDA ÚNICA / TIME ATTACK =======================
/** sel: -1 = cartão do circuito; 0.. = linhas. names: lista de nomes dos adversários aberta */
export const RS = { kind: 'gp' as 'gp' | 'pr', t: 0, sel: -1, scroll: 0, names: false, nSel: 0, nScroll: 0 };
const cyc = <T,>(list: T[], get: () => T, set: (v: T) => void, label: (v: T) => string): Row => ({
  label: () => '',
  value: () => label(get()),
  step: d => { const i = Math.max(0, list.indexOf(get())); set(list[(i + d + list.length) % list.length]); sfx('beep'); }
});
const named = (key: string, r: Row): Row => ({ ...r, label: () => t(key) });
const onOff = (key: string, get: () => boolean, set: (v: boolean) => void): Row => named(key, { label: () => '', value: () => t(get() ? 'mm_on' : 'mm_off'), step: () => { set(!get()); sfx('beep'); } });
const MULS = [0, 0.5, 1, 2, 4], MUL_K: Record<string, string> = { 0: 'mm_off', 0.5: 'rs_mul05', 1: 'rs_mul1', 2: 'rs_mul2', 4: 'rs_mul4' };
const gpRows: Row[] = [
  named('rs_laps', { label: () => '', value: () => String(rc.laps), step: d => { rc.laps = clamp(rc.laps + d, 1, 99); sfx('beep'); } }),
  named('rs_opp', { label: () => '', value: () => String(rc.opp), step: d => { rc.opp = clamp(rc.opp + d, 0, 19); sfx('beep'); } }),
  named('rs_diff', cyc(['facil', 'medio', 'dificil'], () => rc.diff, v => { rc.diff = v; }, v => t({ facil: 'rs_easy', medio: 'rs_medium', dificil: 'rs_hard' }[v] || 'rs_medium'))),
  named('rs_elastic', cyc(['off', 'leve', 'medio', 'forte'], () => rc.elastic, v => { rc.elastic = v; }, v => t({ off: 'mm_off', leve: 'rs_light', medio: 'rs_mid', forte: 'rs_strong' }[v] || 'rs_mid'))),
  named('rs_tod', cyc(['day', 'dusk', 'night', 'day2dusk', 'dusk2night', 'night2day'] as TimeOfDay[], () => rc.tod, v => { rc.tod = v; }, v => t('rs_' + v))),
  named('rs_fuel', cyc(MULS, () => (rc.fuelOn ? rc.fuelMul : 0), v => { rc.fuelOn = v > 0; rc.fuelMul = v || 1; }, v => t(MUL_K[v]))),
  named('rs_tire', cyc(MULS, () => (rc.tireOn ? rc.tireMul : 0), v => { rc.tireOn = v > 0; rc.tireMul = v || 1; }, v => t(MUL_K[v]))),
  { ...named('rs_quali', cyc([true, false], () => rc.quali, v => { rc.quali = v; }, v => t(v ? 'rs_qualiFly' : 'rs_qualiSkip'))), desc: () => t('rs_dQuali') },
  { label: () => t('rs_rivals'), act: () => { RS.names = true; RS.nSel = 0; RS.nScroll = 0; RS.t = 0; sfx('go'); } },
  { label: () => t('rs_go'), act: () => go(), main: true }
];
const prRows: Row[] = [
  named('rs_tod', cyc(['day', 'dusk', 'night', 'day2dusk', 'dusk2night', 'night2day'] as TimeOfDay[], () => rc.tod, v => { rc.tod = v; }, v => t('rs_' + v))),
  named('rs_startPt', cyc([0, 1, 2], () => pc.start, v => { pc.start = v; }, v => t('rs_sp' + v))),
  onOff('rs_ghost', () => pc.ghost, v => { pc.ghost = v; }),
  onOff('rs_fuel', () => pc.fuelOn, v => { pc.fuelOn = v; }),
  onOff('rs_tire', () => pc.tireOn, v => { pc.tireOn = v; }),
  onOff('rs_nitroLap', () => pc.nitroLap, v => { pc.nitroLap = v; }),
  { label: () => t('rs_begin'), act: () => go(), main: true }
];
let editIdx = -1;
let NAMEROWS: Row[] = [];
/** linhas dos nomes (montadas na primeira vez: RIVALS vem de outro módulo) */
const nameRowsGet = () => NAMEROWS.length ? NAMEROWS : (NAMEROWS = RIVALS.map((_, i) => ({
  label: () => (i < 9 ? ' ' : '') + (i + 1) + '.',
  value: () => ST.profile.rivals[i] || RIVALS[i],
  act: () => { editIdx = i; startTextEdit(() => ST.profile.rivals[i] || RIVALS[i], v => { ST.profile.rivals[i] = v || RIVALS[i]; saveProfile(); }, FULL_MAX, () => { editIdx = -1; sfx('beep'); }); },
  editing: () => textEditing() && editIdx === i,
  inline: true
} as Row)));
const rows = () => (RS.names ? nameRowsGet() : RS.kind === 'gp' ? gpRows : prRows);

function openRaceMenu(kind: 'gp' | 'pr') {
  for (const id of ['menu', 'pause', 'result']) document.getElementById(id)?.classList.add('hidden');
  if (!trackIds().includes(rc.track)) rc.track = 'nuuvem';
  Object.assign(RS, { kind, t: 0, names: false, scroll: 0 });
  // volta ao mesmo lugar quando vem da tela de acerto; senão começa no circuito
  if (RS.sel >= rows().length) RS.sel = -1;
  ST.state = kind === 'gp' ? 'gpmenu' : 'prmenu';
}
export const openGpMenu = () => openRaceMenu('gp');
export const openPrMenu = () => openRaceMenu('pr');
/** LARGAR / COMEÇAR: tela de acerto e, de lá, a corrida */
export function go() {
  audioInit();
  sfx('go');
  if (RS.kind === 'gp') openSetup({ title: t('singleRace') + ' - ' + trackName(), go: t('st_go'), onGo: () => startSingleRace(), onBack: openGpMenu, flyby: true });
  else openSetup({ title: t('mm_timeAttack') + ' - ' + trackName(), go: t('st_start'), onGo: () => startGp(true), onBack: openPrMenu, flyby: true });
}
function trackStep(d: number) {
  const ids = trackIds(), i = Math.max(0, ids.indexOf(rc.track));
  rc.track = ids[(i + d + ids.length) % ids.length];
  rc.tod = defaultTodOf(rc.track); // cada pista vem com o seu horário padrão (render/ambient.ts)
  sfx('beep');
}
// ---------- traçado do circuito (prévia): calculado uma vez por circuito e tamanho ----------
const MAPS: Record<string, { pts: number[][]; N: number }> = {};
const MAPIMG: Record<string, HTMLCanvasElement> = {};
function mapOf(id: string) {
  if (!MAPS[id]) {
    const B = buildPlan(ST.TRACKS[id]);
    MAPS[id] = { pts: B.map, N: B.N };
  }
  return MAPS[id];
}
function mapFit(id: string, w: number, h: number) {
  const m = mapOf(id).pts;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of m) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const s = Math.min((w - 8) / (x1 - x0), (h - 8) / (y1 - y0)), ox = (w - (x1 - x0) * s) / 2, oy = (h - (y1 - y0) * s) / 2;
  return (p: number[]) => [Math.round(ox + (p[0] - x0) * s), Math.round(oy + (p[1] - y0) * s)];
}
function mapImg(id: string, w: number, h: number) {
  const k = id + ':' + w + 'x' + h + ':' + P.white;
  if (MAPIMG[k]) return MAPIMG[k];
  const f = mapFit(id, w, h), pts = mapOf(id).pts.map(f);
  return (MAPIMG[k] = mk(w, h, g => {
    for (const [x, y] of pts) R(g, P.black, x - 2, y - 2, 5, 5);
    for (const [x, y] of pts) R(g, P.rockD, x - 1, y - 1, 3, 3);
    for (const [x, y] of pts) R(g, P.rockL, x, y, 1, 1);
    const [sx, sy] = pts[0];
    R(g, P.gold, sx - 2, sy - 2, 5, 5);
  }));
}
// ---------- layout ----------
let CARD: Rect = [0, 0, 0, 0], ARR_L: Rect = [0, 0, 0, 0], ARR_R: Rect = [0, 0, 0, 0], HEAD: Rect = [0, 0, 0, 0];
let LISTHIT: { i: number; r: Rect }[] = [];
const L = { M: 14, G: 9, top: 30, bot: 150, lx: 0, lw: 0 };
function layout() {
  L.M = margin();
  L.G = gapW();
  L.top = 30;
  L.bot = ST.H - 26 - Math.max(6, L.G - 2);
  const cw = Math.round((ST.W - 2 * L.M) * 0.4);
  CARD = [L.M, L.top, cw, L.bot - L.top];
  L.lx = L.M + cw + L.G;
  L.lw = ST.W - L.M - L.lx - 4;
}
function trackCard(g: G) {
  const [x, y, w, h] = CARD, on = RS.sel === -1 && !RS.names, id = rc.track, ids = trackIds(),
    blink = Math.floor(RS.t * 4) % 2;
  panel(g, x, y, w, h, on ? CARD_ON() : P.dark, 8, on ? (blink ? P.gold : P.goldD) : undefined);
  smallText(g, t('rs_circuit'), x + 10, y + 6, on ? P.gold : P.goldD, null);
  const cnt = ids.indexOf(id) + 1 + '/' + ids.length;
  smallText(g, cnt, x + w - 8 - smallW(cnt), y + 6, P.rock, null);
  text(g, trackName(id), x + 10, y + 14, on ? P.white : P.rock, 1, P.black);
  // traçado com um ponto correndo a volta
  // linhas de informação embaixo: extensão + recordes (3 na corrida única, 1 no Time Attack)
  const gpk = RS.kind === 'gp', info = gpk ? 4 : 2, mh = h - 36 - info * 11, mw = w - 24;
  if (mh > 20) {
    const mx = x + 12, my = y + 26;
    g.drawImage(mapImg(id, mw, mh), mx, my);
    const M = mapOf(id), f = mapFit(id, mw, mh), k = Math.floor(RS.t * 220) % M.N, [px, py] = f(M.pts[k]);
    R(g, P.black, mx + px - 2, my + py - 2, 5, 5);
    R(g, ST.P_DAY ? ST.P_DAY.carC : P.pur, mx + px - 1, my + py - 1, 3, 3);
  }
  // extensão e recordes: na corrida única, volta da qualificação, volta em corrida e tempo total
  // (para o número de voltas escolhido); no Time Attack, a melhor volta
  const rec = records(), by = y + h - 4 - info * 11;
  const lines: [string, string][] = [[t('rs_length'), fmtKm(mapOf(id).N)]];
  const tm = (v: number | undefined) => v ? fmt(v) : '--:--.--';
  if (gpk) lines.push([t('rs_recQuali'), tm(rec.qLap[id])], [t('rs_recLap'), tm(rec.gpLap[id])], [t('rs_recTotal'), tm(rec.gpTotal[totalKey(id, rc.laps)])]);
  else lines.push([t('rs_record'), tm(rec.lap[id])]);
  lines.forEach(([lb, v], k) => {
    const ly = by + k * 11, isRec = k > 0;
    smallText(g, lb, x + 10, ly, P.goldD, null);
    text(g, v, x + w - 10 - textW(v), ly - 2, !isRec ? P.rock : v.startsWith('-') ? P.rockD : P.gold, 1, P.black);
  });
  // setas para trocar de circuito
  const ay = y + 26 + Math.max(0, mh) / 2 - 4;
  ARR_L = [x + 1, ay - 4, 12, 16];
  ARR_R = [x + w - 13, ay - 4, 12, 16];
  if (ids.length > 1) {
    const c = on ? P.gold : P.rockD;
    text(g, '<', x + 3, ay, c, 1, P.black);
    text(g, '>', x + w - 9, ay, c, 1, P.black);
  }
}
function raceMenuDraw(g: G) {
  layout();
  background(g, RS.t);
  const title = RS.kind === 'gp' ? t('singleRace') : t('mm_timeAttack');
  HEAD = RS.names ? header(g, t('mm_play') + ' / ' + title, t('rs_rivals'), 10) : header(g, t('mm_play'), title, 10);
  if (RS.names) {
    LISTHIT = drawList(g, nameRowsGet(), RS.nSel, RS.nScroll, L.M, L.top, ST.W - 2 * L.M - 4, L.bot - L.top, RS.t);
  } else {
    trackCard(g);
    LISTHIT = drawList(g, rows(), RS.sel, RS.scroll, L.lx, L.top, L.lw, L.bot - L.top, RS.t);
  }
  const cr = RS.sel >= 0 ? rows()[RS.sel] : null;
  const tip = textEditing() ? t('mm_editHint') : RS.names ? t('rs_dRivals') : RS.sel === -1 ? t('rs_dTrack') : cr && cr.desc ? cr.desc() : RS.kind === 'gp' ? t('rs_dGp') : t('rs_dPr', firstKey('restart'));
  ticker(g, tip, RS.t);
  prompts(g, [['A', t('mm_select')], ['B', t('mm_back')]]);
}
function raceMenuBack() {
  if (RS.names) { RS.names = false; RS.t = 0; sfx('beep'); return; }
  sfx('beep');
  ST.state = 'menu';
  menuOpen();
}
function raceMenuMove(k: string) {
  const list = rows();
  if (RS.names) {
    const was = RS.nSel;
    if (k === 'ArrowDown') RS.nSel = nextRow(list, RS.nSel, 1);
    if (k === 'ArrowUp') RS.nSel = nextRow(list, RS.nSel, -1);
    if (RS.nSel !== was) sfx('beep');
    RS.nScroll = keepVisible(RS.nSel, RS.nScroll, visRows(L.bot - L.top));
    return;
  }
  if (RS.sel === -1) {
    if (k === 'ArrowLeft' || k === 'ArrowRight') trackStep(k === 'ArrowLeft' ? -1 : 1);
    if (k === 'ArrowDown' || (k === 'ArrowRight' && trackIds().length < 2)) { RS.sel = 0; sfx('beep'); }
  } else {
    if (k === 'ArrowUp') { RS.sel = RS.sel === 0 ? -1 : nextRow(list, RS.sel, -1); sfx('beep'); }
    if (k === 'ArrowDown') { const n = nextRow(list, RS.sel, 1); if (n !== RS.sel) { RS.sel = n; sfx('beep'); } }
    const o = list[RS.sel];
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && o && o.step) o.step(k === 'ArrowLeft' ? -1 : 1);
  }
  if (RS.sel >= 0) RS.scroll = keepVisible(RS.sel, RS.scroll, visRows(L.bot - L.top));
}
function raceMenuActivate() {
  if (RS.names) { rowActivate(nameRowsGet()[RS.nSel]); return; }
  if (RS.sel === -1) { RS.sel = 0; sfx('beep'); return; }
  rowActivate(rows()[RS.sel]);
}
function raceMenuClick(px: number, py: number) {
  if (inRect(px, py, HEAD)) { raceMenuBack(); return; }
  if (!RS.names) {
    if (trackIds().length > 1 && inRect(px, py, ARR_L)) { RS.sel = -1; trackStep(-1); return; }
    if (trackIds().length > 1 && inRect(px, py, ARR_R)) { RS.sel = -1; trackStep(1); return; }
    if (inRect(px, py, CARD)) { if (RS.sel !== -1) { RS.sel = -1; sfx('beep'); } return; }
  }
  for (const h of LISTHIT) if (inRect(px, py, h.r)) {
    const list = rows();
    if (RS.names) RS.nSel = h.i; else RS.sel = h.i;
    rowClick(list[h.i], px, h.r[0], h.r[2]);
    return;
  }
}

// ======================= JANELAS SOBRE O JOGO =======================
type DlgKind = '' | 'pause' | 'gp' | 'quali' | 'en' | 'fuel';
/** janela aberta: pausa, resultado da corrida única, do Infinito ou sem combustível */
export const DLG = { kind: '' as DlgKind, t: 0, sel: 0, scroll: 0, sub: false, subSel: 0, title: '', en: { dist: 0, cp: 0, best: 0, rec: false } };
let BTNS: Rect[] = [], DLGHIT: { i: number; r: Rect }[] = [], SUBHEAD: Rect = [0, 0, 0, 0];
const PAUSE_BASE: Row[] = [
  { label: () => t('rs_resume'), value: () => '', act: () => closePause() },
  { label: () => t('rs_restart'), value: () => '', act: () => restart() },
  { label: () => t('mm_sound'), act: () => { DLG.sub = true; DLG.subSel = 0; DLG.t = 0; sfx('go'); } }
];
const PAUSE_SKIP: Row = { label: () => t('rs_skipQuali'), value: () => '', act: () => { DLG.kind = ''; skipQuali(); } };
const PAUSE_MENU: Row = { label: () => t('rs_menu'), value: () => '', act: () => { DLG.kind = ''; toMenu(); } };
let pauseRows: Row[] = [];
let soundRows: Row[] = [];
/** recomeça a corrida/modo em andamento */
function restart() {
  DLG.kind = '';
  if (ST.mode === 'test') startTest();
  else if (ST.mode === 'gp' && ST.gp && ST.gp.quali) restartQuali();
  else if (ST.mode === 'gp') startGp(!!(ST.gp && ST.gp.practice));
  else if (ST.mode === 'endless') startEndless();
  else start();
}
export function openPause() {
  ST.prevState = ST.state;
  ST.state = 'paused';
  Object.assign(DLG, { kind: 'pause', t: 0, sel: 0, sub: false });
  soundRows = blockRows('sound');
  // na qualificação dá para pular direto para a corrida (largando em último)
  pauseRows = [...PAUSE_BASE, ...(ST.mode === 'gp' && ST.gp && ST.gp.quali ? [PAUSE_SKIP] : []), PAUSE_MENU];
}
export function closePause() {
  if (ST.state !== 'paused') return;
  ST.state = ST.prevState;
  DLG.kind = '';
}
export function showGpResultsC() {
  ST.state = 'results';
  Object.assign(DLG, { kind: 'gp', t: 0, sel: 0, scroll: -1 });
}
export function showQualiResultsC() {
  ST.state = 'results';
  Object.assign(DLG, { kind: 'quali', t: 0, sel: 0, scroll: -1 });
}
export function showEndlessResultsC(dist: number, cp: number, best: number, rec: boolean) {
  Object.assign(DLG, { kind: 'en', t: 0, sel: 0, en: { dist, cp, best, rec } });
}
export function showFuelOut() {
  Object.assign(DLG, { kind: 'fuel', t: 0, sel: 0 });
}
const dlgOn = () => DLG.kind !== '' && (DLG.kind === 'pause' ? ST.state === 'paused' : DLG.kind === 'fuel' ? ST.state === 'fuelout' : ST.state === 'results');
function buttons(): { label: string; run: () => void }[] {
  if (DLG.kind === 'quali') return [
    { label: t('rs_startRace'), run: () => { DLG.kind = ''; raceFromQuali(); } },
    { label: t('rs_menu'), run: () => { DLG.kind = ''; toMenu(); } }
  ];
  if (DLG.kind === 'gp') return [
    { label: t('rs_raceAgain'), run: () => { DLG.kind = ''; startSingleRace(); } },
    { label: t('rs_editRace'), run: () => { DLG.kind = ''; stopMusic(0.6); openGpMenu(); } },
    { label: t('rs_menu'), run: () => { DLG.kind = ''; toMenu(); } }
  ];
  if (DLG.kind === 'en') return [
    { label: t('rs_playAgain'), run: () => { DLG.kind = ''; startEndless(); } },
    { label: t('rs_menu'), run: () => { DLG.kind = ''; toMenu(); } }
  ];
  if (DLG.kind === 'fuel') return [
    { label: t('rs_restart'), run: () => restart() },
    { label: t('rs_menu'), run: () => { DLG.kind = ''; toMenu(); } }
  ];
  return [];
}
/** botões lado a lado numa faixa [x, x+w] */
function drawButtons(g: G, list: { label: string }[], sel: number, x: number, y: number, w: number) {
  const gap = 6, bw = Math.floor((w - gap * (list.length - 1)) / list.length), h = 13, blink = Math.floor(DLG.t * 4) % 2;
  BTNS = [];
  list.forEach((b, i) => {
    const bx = x + i * (bw + gap), on = sel === i;
    panel(g, bx, y, bw, h, on ? (i === 0 ? P.pur : CARD_ON()) : P.dark, 4, on ? (blink ? P.gold : P.goldD) : undefined);
    text(g, b.label, bx + Math.round((bw - textW(b.label)) / 2), y + 3, on ? P.white : P.rock, 1, P.black);
    BTNS.push([bx, y, bw, h]);
  });
}
/** caixa central com título (escala 2 quando cabe) */
function box(g: G, w: number, h: number, title: string, col = P.gold): Rect {
  const x = Math.round((ST.W - w) / 2), y = Math.round((ST.H - h) / 2);
  panel(g, x, y, w, h, P.dark, 8, P.purD);
  R(g, P.pur, x + 8, y + 1, w - 9, 1);
  const s = textW(title, 2) <= w - 20 ? 2 : 1;
  text(g, title, x + Math.round((w - textW(title, s)) / 2), y + 8, col, s, P.black);
  return [x, y, w, h];
}
function pauseDraw(g: G) {
  const M = margin(), w = Math.min(ST.W - 2 * M, 220), n = DLG.sub ? soundRows.length : pauseRows.length,
    practice = ST.mode === 'gp' && ST.gp && ST.gp.practice, h = 34 + n * 16 + (practice ? 10 : 0) + 6;
  const [x, y] = box(g, w, h, DLG.sub ? t('rs_paused') + ' / ' + t('mm_sound') : t('rs_paused'));
  SUBHEAD = [x, y, w, 24];
  const list = DLG.sub ? soundRows : pauseRows, sel = DLG.sub ? DLG.subSel : DLG.sel;
  DLGHIT = drawList(g, list, sel, 0, x + 10, y + 30, w - 20, n * 16, DLG.t);
  if (practice && !DLG.sub) { const hint = t('rs_rHint', firstKey('restart')); smallText(g, hint, x + Math.round((w - smallW(hint)) / 2), y + h - 12, P.rock, null); }
}
/** linha da classificação: posição, nome, tempo/diferença, melhor volta, paradas */
type ResRow = { pos: number; name: string; tm: string; best: string; stops: string; me: boolean };
function gpTable(): ResRow[] {
  const gp = ST.gp!, Lt = ST.trackLength, o = racersSorted(), winT = o[0].fin ? o[0].t : null;
  return o.map((q, k) => {
    const c = q.c, best = c ? c.best : gp.best, stops = c ? c.stops : gp.stops;
    let tm: string;
    if (q.fin) tm = k === 0 ? fmt(q.t!) : '+' + (q.t! - winT!).toFixed(2);
    else {
      const left = rc.laps * Lt - q.prog;
      if (left > Lt) tm = Math.floor(left / Lt) >= 2 ? t('rs_lapsN', Math.floor(left / Lt)) : t('rs_lap1');
      else { const avg = q.prog / Math.max(1, gp.time); tm = '+' + Math.max(0, gp.time + left / avg - (winT || gp.time)).toFixed(2); }
    }
    return { pos: k + 1, name: c ? c.name : playerName(), tm, best: best ? fmt(best) : '--', stops: String(stops), me: !c };
  });
}
let RESROWS: ResRow[] = [], RES_V = 0;
/** grid da qualificação: posição, nome, tempo e diferença para a pole */
function qualiTable(): ResRow[] {
  const q = qualiRows(), p = q[0] ? q[0].time : 0;
  return q.map((r, k) => ({ pos: k + 1, name: r.name, tm: r.time < 900 ? fmt(r.time) : '--', best: r.time < 900 ? fmtGap(r.time - p) : '', stops: '', me: r.me }));
}
function gpResDraw(g: G) {
  const M = margin(), x = M, y = 6, w = ST.W - 2 * M, h = ST.H - 12, Q = DLG.kind === 'quali';
  if (DLG.t === 0 || !RESROWS.length) RESROWS = Q ? qualiTable() : gpTable();
  const me = RESROWS.find(r => r.me)!,
    title = Q ? (me.pos === 1 ? t('rs_polePos') : t('rs_gridPos', me.pos)) : me.pos === 1 ? t('rs_victory') : me.pos <= 3 ? t('rs_podium') + ' ' + t('place', me.pos) : t('place', me.pos);
  panel(g, x, y, w, h, P.dark, 8, P.purD);
  const s = textW(title, 2) <= w - 20 ? 2 : 1;
  text(g, title, x + Math.round((w - textW(title, s)) / 2), y + 6, me.pos <= 3 ? P.gold : P.white, s, P.black);
  const sub = trackName() + ' - ' + (Q ? t('rs_quali') : rc.laps + ' ' + t('rs_laps'));
  smallText(g, sub, x + Math.round((w - smallW(sub)) / 2), y + 8 + 8 * s + 3, P.rock, null);
  // colunas
  const ty = y + 8 + 8 * s + 14, cx = [x + 10, x + 28, x + Math.round(w * 0.66), x + Math.round(w * 0.86), x + w - 10];
  smallText(g, '#', cx[0], ty, P.goldD, null);
  smallText(g, t('rs_hDriver'), cx[1], ty, P.goldD, null);
  smallText(g, t('rs_hTime'), cx[2] - smallW(t('rs_hTime')), ty, P.goldD, null);
  const h3 = Q ? t('rs_hGap') : t('rs_hBest');
  smallText(g, h3, cx[3] - smallW(h3), ty, P.goldD, null);
  if (!Q) smallText(g, t('rs_hStops'), cx[4] - smallW(t('rs_hStops')), ty, P.goldD, null);
  const by = y + h - 19, rowsTop = ty + 8, RH = 9;
  RES_V = Math.max(3, Math.floor((by - 4 - rowsTop) / RH));
  if (DLG.scroll < 0) DLG.scroll = clamp(me.pos - 1 - Math.floor(RES_V / 2), 0, Math.max(0, RESROWS.length - RES_V));
  DLG.scroll = clamp(DLG.scroll, 0, Math.max(0, RESROWS.length - RES_V));
  for (let k = 0; k < RES_V && DLG.scroll + k < RESROWS.length; k++) {
    const r = RESROWS[DLG.scroll + k], ry = rowsTop + k * RH, c = r.me ? P.gold : P.white;
    if (r.me) R(g, CARD_ON(), x + 4, ry - 1, w - 8, RH);
    else if (k % 2) R(g, P.black, x + 4, ry - 1, w - 8, RH);
    text(g, String(r.pos), cx[0], ry, r.pos <= 3 ? P.gold : P.rock, 1, null);
    let nm = r.name;
    while (nm.length > 1 && cx[1] + textW(nm) > cx[2] - textW(r.tm) - 6) nm = nm.slice(0, -1);
    text(g, nm, cx[1], ry, c, 1, null);
    text(g, r.tm, cx[2] - textW(r.tm), ry, c, 1, null);
    text(g, r.best, cx[3] - textW(r.best), ry, r.me ? P.gold : P.rock, 1, null);
    text(g, r.stops, cx[4] - textW(r.stops), ry, r.me ? P.gold : P.rock, 1, null);
  }
  if (RESROWS.length > RES_V) {
    const hh = RES_V * RH, bh = Math.max(6, hh * RES_V / RESROWS.length), sy = rowsTop - 1 + (hh - bh) * DLG.scroll / (RESROWS.length - RES_V);
    R(g, P.black, x + w - 4, rowsTop - 1, 2, hh);
    R(g, P.rock, x + w - 4, sy, 2, bh);
  }
  drawButtons(g, buttons(), DLG.sel, x + 10, by, w - 20);
}
function enResDraw(g: G) {
  const M = margin(), w = Math.min(ST.W - 2 * M, 240), e = DLG.en, h = 104;
  const [x, y] = box(g, w, h, e.rec ? t('rs_newRecord') : t('rs_timeUp'), e.rec ? P.gold : P.white);
  const line = (k: string, v: string, yy: number, col: string) => { smallText(g, k, x + 16, yy + 2, P.goldD, null); text(g, v, x + w - 16 - textW(v), yy, col, 1, P.black); };
  line(t('mm_distance'), fmtKm(e.dist), y + 32, P.white);
  line(t('rs_checkpoints'), String(e.cp), y + 44, P.white);
  line(t('rs_record'), fmtKm(e.best), y + 56, e.rec ? P.gold : P.rock);
  drawButtons(g, buttons(), DLG.sel, x + 10, y + h - 21, w - 20);
}
function fuelDraw(g: G) {
  const M = margin(), w = Math.min(ST.W - 2 * M, 240), h = 72;
  const [x, y] = box(g, w, h, t('rs_noFuel'), P.rumR);
  const d = t('rs_noFuelD');
  smallText(g, d, x + Math.round((w - smallW(d)) / 2), y + 32, P.white, null);
  drawButtons(g, buttons(), DLG.sel, x + 10, y + h - 21, w - 20);
}
function dlgDraw(g: G) {
  dimGame(g, DLG.kind === 'pause' && ST.state === 'paused'); // na pausa o fundo escurecido fica guardado (P134)
  if (DLG.kind === 'pause') pauseDraw(g);
  else if (DLG.kind === 'gp' || DLG.kind === 'quali') gpResDraw(g);
  else if (DLG.kind === 'en') enResDraw(g);
  else if (DLG.kind === 'fuel') fuelDraw(g);
}
function dlgMove(k: string) {
  if (DLG.kind === 'pause') {
    const list = DLG.sub ? soundRows : pauseRows;
    let s = DLG.sub ? DLG.subSel : DLG.sel;
    const was = s;
    if (k === 'ArrowDown') s = nextRow(list, s, 1);
    if (k === 'ArrowUp') s = nextRow(list, s, -1);
    if (s !== was) sfx('beep');
    if (DLG.sub) DLG.subSel = s; else DLG.sel = s;
    const o = list[s];
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && o.step) o.step(k === 'ArrowLeft' ? -1 : 1);
    return;
  }
  const n = buttons().length;
  if (k === 'ArrowLeft' && DLG.sel > 0) { DLG.sel--; sfx('beep'); }
  if (k === 'ArrowRight' && DLG.sel < n - 1) { DLG.sel++; sfx('beep'); }
  if ((DLG.kind === 'gp' || DLG.kind === 'quali') && (k === 'ArrowUp' || k === 'ArrowDown')) DLG.scroll += k === 'ArrowUp' ? -1 : 1;
}
function dlgActivate() {
  audioInit();
  if (DLG.kind === 'pause') { rowActivate(DLG.sub ? soundRows[DLG.subSel] : pauseRows[DLG.sel]); return; }
  const b = buttons()[DLG.sel];
  if (b) { sfx('go'); b.run(); }
}
function dlgBack() {
  if (DLG.kind === 'pause') {
    if (DLG.sub) { DLG.sub = false; DLG.t = 0; sfx('beep'); } else closePause();
  }
}
function dlgClick(px: number, py: number) {
  if (DLG.kind === 'pause') {
    if (DLG.sub && inRect(px, py, SUBHEAD)) { dlgBack(); return; }
    const list = DLG.sub ? soundRows : pauseRows;
    for (const h of DLGHIT) if (inRect(px, py, h.r)) {
      if (DLG.sub) DLG.subSel = h.i; else DLG.sel = h.i;
      rowClick(list[h.i], px, h.r[0], h.r[2]);
      return;
    }
    return;
  }
  BTNS.forEach((r, i) => { if (inRect(px, py, r)) { DLG.sel = i; dlgActivate(); } });
}

// ======================= entrada e quadro =======================
const inMenu = () => ST.state === 'gpmenu' || ST.state === 'prmenu';
const active = () => !ST.settingsOpen && (inMenu() || dlgOn());
const padPrev: Record<string, boolean> = {};
/** recomeçar o Time Attack com a pausa aberta (botão escolhido no controle; ver input/input.ts) */
export function pauseRestart() { if (DLG.kind === 'pause') restart(); }
function key(k: PadKey | string) {
  if (textEditing()) return;
  if (inMenu()) {
    if (k === 'a' || k === 'Enter') raceMenuActivate();
    else if (k === 'back' || k === 'Escape') raceMenuBack();
    else if (k.startsWith('Arrow')) raceMenuMove(k);
    return;
  }
  if (k === 'a' || k === 'Enter') dlgActivate();
  else if (k === 'back' || k === 'Escape') dlgBack();
  // Start (ou o botão escolhido para a pausa) fecha a pausa em input/input.ts > padRaceButtons
  else if (k.startsWith('Arrow')) dlgMove(k);
}
/** antes da simulação de cada quadro: tempo das animações e controle */
export function raceScreensTick(dt: number) {
  const edges = padEdges(padPrev); // lido sempre, para não disparar ao abrir uma tela com o botão já apertado
  if (!active()) return;
  if (inMenu()) RS.t += dt; else DLG.t += dt;
  for (const k of edges) key(k);
}
/** depois do desenho do jogo: a tela ou a janela aberta */
export function raceScreensDraw() {
  if (!active()) return;
  const g = ST.ctx;
  if (inMenu()) raceMenuDraw(g);
  else dlgDraw(g);
}
export function init() {
  addEventListener('keydown', e => {
    if (!active() || textEditing()) return;
    if (e.code === 'F2' || e.code === 'Backquote' || e.code === 'Quote') return;
    let used = true;
    if (e.code.startsWith('Arrow')) key(e.code);
    else if (e.code === 'Enter' || e.code === 'Space') key('Enter');
    else if (e.code === 'Escape' || e.code === 'Backspace') key('Escape');
    else if (kbIs(e.code, 'pause') && DLG.kind === 'pause') closePause();
    else if (kbIs(e.code, 'restart') && DLG.kind === 'pause' && ST.mode === 'gp' && ST.gp && ST.gp.practice) restart();
    else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  ST.canvas.addEventListener('pointerdown', e => {
    if (!active()) return;
    const [x, y] = canvasPos(e);
    if (inMenu()) raceMenuClick(x, y); else dlgClick(x, y);
  });
  ST.canvas.addEventListener('wheel', e => {
    if (!active()) return;
    const d = e.deltaY > 0 ? 'ArrowDown' : 'ArrowUp';
    if (inMenu()) {
      if (RS.names) raceMenuMove(d);
      else RS.scroll = clamp(RS.scroll + (d === 'ArrowDown' ? 1 : -1), 0, Math.max(0, rows().length - visRows(L.bot - L.top)));
    } else if (DLG.kind === 'gp' || DLG.kind === 'quali') DLG.scroll += d === 'ArrowDown' ? 1 : -1;
    e.preventDefault();
  }, { passive: false });
}
/** testes automáticos: escolhe o circuito e o número de oponentes e larga (sem passar pelos controles) */
export function testSetGp(track: string, opp: number, quali = false) {
  rc.track = track;
  rc.opp = opp;
  rc.quali = quali;
}
