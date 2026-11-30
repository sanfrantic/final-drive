// Comandos remapeáveis (P130, pedido do Victor): cada ação tem 2 teclas e 2 botões do controle.
// Guardados no navegador em finaldrive.binds. A navegação dos menus é fixa (setas, Enter, Esc; direcional, A, B), e o
// analógico esquerdo sempre esterça. Esc sempre pausa, além da tecla escolhida para a pausa.
import { t } from "../core/i18n";

export type BindAction = 'gas' | 'brake' | 'left' | 'right' | 'nitro' | 'pause' | 'restart';
export const BIND_ACTIONS: BindAction[] = ['gas', 'brake', 'left', 'right', 'nitro', 'pause', 'restart'];
/** dois espaços por aparelho; null = vazio. Teclado: KeyboardEvent.code (posição física). Controle: índice do botão no
 *  mapeamento padrão do navegador (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 BACK, 9 START, 12–15 direcional) */
export type Slots<T> = [T | null, T | null];
export interface Binds { kb: Record<BindAction, Slots<string>>; pad: Record<BindAction, Slots<number>> }
const KEY = 'finaldrive.binds';
function defaults(): Binds {
  return {
    kb: {
      gas: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
      nitro: ['KeyC', 'ShiftLeft'], pause: ['KeyP', null], restart: ['KeyR', null]
    },
    pad: {
      gas: [0, 7], brake: [1, 6], left: [14, null], right: [15, null], nitro: [2, 5], pause: [9, null], restart: [8, null]
    }
  };
}
/** teclas que não podem ser escolhidas: Ajustes (F2 e ' `), Esc (pausa e voltar) e os atalhos de som (M e N) */
export const RESERVED = new Set(['F2', 'Backquote', 'Quote', 'Escape', 'KeyM', 'KeyN', 'Tab', 'MetaLeft', 'MetaRight', 'ContextMenu']);

export let BINDS: Binds = load();
let byCode: Record<string, BindAction> = {};
reindex();
function load(): Binds {
  const b = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.v === 1) for (const a of BIND_ACTIONS) {
      const k = s.kb && s.kb[a], p = s.pad && s.pad[a];
      if (Array.isArray(k) && k.length === 2) b.kb[a] = [typeof k[0] === 'string' ? k[0] : null, typeof k[1] === 'string' ? k[1] : null];
      if (Array.isArray(p) && p.length === 2) b.pad[a] = [typeof p[0] === 'number' ? p[0] : null, typeof p[1] === 'number' ? p[1] : null];
    }
  } catch (_) {}
  return b;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, kb: BINDS.kb, pad: BINDS.pad })); } catch (_) {}
  reindex();
}
function reindex() {
  byCode = {};
  for (const a of BIND_ACTIONS) for (const c of BINDS.kb[a]) if (c) byCode[c] = a;
}
/** ação ligada a uma tecla (ou undefined) */
export const kbAction = (code: string): BindAction | undefined => byCode[code];
export const kbIs = (code: string, a: BindAction) => byCode[code] === a;
/** a ação está apertada neste controle? */
export function padDown(gp: Gamepad, a: BindAction) {
  return BINDS.pad[a].some(i => i !== null && !!(gp.buttons[i] && gp.buttons[i].pressed));
}
/** bordas de subida das ações no primeiro controle (cada leitor guarda o seu prev) */
export function padActionEdges(prev: Partial<Record<BindAction, boolean>>, list: BindAction[]): BindAction[] {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [], out: BindAction[] = [];
  for (const gp of pads) {
    if (!gp) continue;
    for (const a of list) { const d = padDown(gp, a); if (d && !prev[a]) out.push(a); prev[a] = d; }
    break;
  }
  return out;
}
/** grava uma tecla ou botão num espaço; se já estava em outro lugar do mesmo aparelho, os dois trocam */
export function setBind(dev: 'kb' | 'pad', a: BindAction, slot: 0 | 1, v: string | number) {
  const tab = BINDS[dev] as Record<BindAction, Slots<string | number>>, old = tab[a][slot];
  for (const b of BIND_ACTIONS) for (const s of [0, 1] as const) if (tab[b][s] === v && !(b === a && s === slot)) tab[b][s] = old;
  tab[a][slot] = v;
  save();
}
export function clearBind(dev: 'kb' | 'pad', a: BindAction, slot: 0 | 1) {
  (BINDS[dev] as Record<BindAction, Slots<string | number>>)[a][slot] = null;
  save();
}
export function resetBinds() {
  BINDS = defaults();
  save();
}
// ---------- nomes na tela (a fonte do jogo só tem A–Z, 0–9 e alguns sinais; sem acentos nem parênteses) ----------
let layout: Map<string, string> | null = null;
/** nomes das teclas no teclado do jogador (Chrome/Edge/Electron): no AZERTY, KeyW aparece como Z */
export function loadKeyboardLayout() {
  const kb = (navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard;
  if (kb && kb.getLayoutMap) kb.getLayoutMap().then(m => { layout = m; }).catch(() => {});
}
const SAFE = /^[A-Z0-9]$/;
export function keyName(code: string | null): string {
  if (!code) return '-';
  const l = layout && layout.get(code);
  if (l && SAFE.test(l.toUpperCase())) return l.toUpperCase();
  let m = /^Key([A-Z])$/.exec(code) || /^Digit(\d)$/.exec(code);
  if (m) return m[1];
  if ((m = /^Numpad(\d)$/.exec(code))) return t('k_num', m[1]);
  if ((m = /^F(\d+)$/.exec(code))) return 'F' + m[1];
  const named: Record<string, string> = {
    ArrowUp: 'k_up', ArrowDown: 'k_down', ArrowLeft: 'k_left', ArrowRight: 'k_right', Space: 'k_space', Enter: 'k_enter',
    Backspace: 'k_bksp', ShiftLeft: 'k_lshift', ShiftRight: 'k_rshift', ControlLeft: 'k_lctrl', ControlRight: 'k_rctrl',
    AltLeft: 'k_lalt', AltRight: 'k_ralt', NumpadEnter: 'k_npenter'
  };
  if (named[code]) return t(named[code]);
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9);
}
const PADN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'BACK', 'START', 'L3', 'R3'];
export function padName(i: number | null): string {
  if (i === null) return '-';
  if (i < PADN.length) return PADN[i];
  if (i >= 12 && i <= 15) return t(['k_dUp', 'k_dDown', 'k_dLeft', 'k_dRight'][i - 12]);
  return t('k_btn', i);
}
/** nome do primeiro comando de uma ação no teclado (para as dicas na tela) */
export const firstKey = (a: BindAction) => keyName(BINDS.kb[a][0] || BINDS.kb[a][1]);
