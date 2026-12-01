// Peças comuns das telas desenhadas no canvas (menu principal, corrida única, time attack, pausa, resultados):
// painéis com o canto chanfrado, fundo listrado, listas de opções, campo de texto escondido, legenda de botões e
// leitura do controle. Tudo no estilo do menu principal (P119–P126).
import { ST } from "../core/state";
import { text, textW } from "../render/font";
import { P, mixHex } from "../render/palette";
import { smallText, smallW } from "../render/fontSmall";
import { cleanName } from "./profile";

export type G = CanvasRenderingContext2D;
export const R = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
/** painel com o canto de cima à esquerda chanfrado */
export function panel(g: G, x: number, y: number, w: number, h: number, col: string, ch = 6, edge?: string) {
  for (let r = 0; r < h; r++) { const cut = Math.max(0, ch - r); R(g, col, x + cut, y + r, w - cut, 1); }
  if (edge) { for (let r = 0; r < ch; r++) R(g, edge, x + ch - r - 1, y + r, 1, 1); R(g, edge, x + ch, y, w - ch, 1); R(g, edge, x, y + ch, 1, h - ch); R(g, edge, x, y + h - 1, w, 1); R(g, edge, x + w - 1, y, 1, h); }
}
/** xadrez de 50% (escurecer o jogo atrás de uma janela, sombras) */
export function dither(g: G, x: number, y: number, w: number, h: number, c: string, ph = 0) {
  // P134: o xadrez sai de uma imagem pronta (uma chamada de desenho no lugar de um retângulo por pixel)
  // antes: pixel aceso em (x+i, y+j) com i+j+ph par; a imagem tem pixel aceso onde u+v é par, então sai em x ou x-1
  const ox = x - (ph & 1);
  const img = ditherImg(c, w + 1, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.drawImage(img, ox, y);
  g.restore();
}
// imagem de xadrez por cor (pixel aceso onde x+y é par); refeita só quando a cor ou o tamanho aumentam
const DIT = new Map<string, HTMLCanvasElement>();
function ditherImg(c: string, w: number, h: number) {
  let k = DIT.get(c);
  if (!k || k.width < w || k.height < h) {
    const W = Math.max(w, k ? k.width : 0), H = Math.max(h, k ? k.height : 0);
    k = document.createElement('canvas');
    k.width = W;
    k.height = H;
    const kg = k.getContext('2d')!;
    kg.fillStyle = c;
    for (let j = 0; j < H; j++) for (let i = j & 1; i < W; i += 2) kg.fillRect(i, j, 1, 1);
    if (DIT.size > 16) DIT.clear();
    DIT.set(c, k);
  }
  return k;
}
// tons do menu: fundo mais escuro que os cartões; o escolhido um tom acima
let BGk = '', BGc = '', CONc = '';
function tones() { if (BGk !== P.dark) { BGk = P.dark; BGc = mixHex(P.dark, P.black, 0.55); CONc = mixHex(P.dark, P.rockD, 0.4); } }
export const BG = () => (tones(), BGc), CARD_ON = () => (tones(), CONc);
/** fundo: cor sólida com listras diagonais bem sutis andando devagar */
export function background(g: G, t: number) {
  R(g, BG(), 0, 0, ST.W, ST.H);
  const c = mixHex(P.dark, P.black, 0.42), o = Math.floor(t * 6) % 16;
  // P134: listras numa imagem pronta, deslocada de o px (antes, ~6.500 retângulos por quadro)
  if (stripeK !== c || stripes.width !== ST.W + 16 || stripes.height !== ST.H) {
    stripeK = c;
    stripes.width = ST.W + 16;
    stripes.height = ST.H;
    const sg = stripes.getContext('2d')!;
    sg.fillStyle = c;
    for (let y = 0; y < ST.H; y++) for (let x = y % 16; x < ST.W + 16; x += 16) sg.fillRect(x, y, 5, 1);
  }
  g.drawImage(stripes, o - 16, 0);
}
const stripes = document.createElement('canvas');
let stripeK = '';
/**
 * o jogo atrás de uma janela (pausa, resultados): escurecido em xadrez.
 * P134: na pausa o jogo está parado, então o fundo escurecido é guardado no 1º quadro e reaproveitado; o laço deixa
 * de desenhar a pista enquanto a pausa estiver aberta (`pauseBackdropReady`).
 */
const back = document.createElement('canvas');
let backFrame = -9;
export function dimGame(g: G, freeze = false) {
  if (freeze && !ST.settingsOpen && pauseBackdropReady()) {
    g.drawImage(back, 0, 0);
    backFrame = ST.frameN;
    return;
  }
  dither(g, 0, 0, ST.W, ST.H, mixHex(P.dark, P.black, 0.6));
  if (!freeze || ST.settingsOpen) { backFrame = -9; return; }
  if (back.width !== ST.W || back.height !== ST.H) { back.width = ST.W; back.height = ST.H; }
  back.getContext('2d')!.drawImage(g.canvas, 0, 0);
  backFrame = ST.frameN;
}
/** o fundo da pausa do quadro anterior ainda vale (mesmo tamanho de tela): o jogo não precisa ser desenhado */
export function pauseBackdropReady() {
  return backFrame === ST.frameN - 1 && back.width === ST.W && back.height === ST.H;
}
/** margens e espaços proporcionais à largura (a tela respira igual em 320 e em 426) */
export const margin = () => Math.round(ST.W * 0.045);
export const gapW = () => Math.round(ST.W * 0.028);
/** texto em até duas linhas dentro da largura w (quebra no espaço) */
export function wrap(s: string, w: number): string[] {
  if (textW(s) <= w || s.indexOf(' ') < 0) return [s];
  const p = s.split(' ');
  let a = p[0], i = 1;
  while (i < p.length && textW(a + ' ' + p[i]) <= w) a += ' ' + p[i++];
  return [a, p.slice(i).join(' ')];
}
/** texto de um controle HTML na fonte do jogo (sem acentos e sem símbolos que ela não tem) */
export const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/×/g, 'X').replace(/·/g, '/').toUpperCase().replace(/[^A-Z0-9 .,:\-\/!?%+()<>]/g, '').trim();
export const LANG_SHOW: Record<string, string> = { pt: 'PORTUGUES', en: 'ENGLISH', ja: 'にほんご' };
export function btnIcon(g: G, x: number, y: number, label: string) {
  for (let r = 0; r < 7; r++) { const hw = [2, 3, 3, 3, 3, 3, 2][r]; R(g, P.rock, x + 3 - hw, y + r, hw * 2 + 1, 1); }
  smallText(g, label, x + 2, y + 1, P.dark, null);
}
/** legenda de botões no canto de baixo à direita (e a versão à esquerda, se pedida) */
export function prompts(g: G, items: [string, string][], version = false) {
  const M = margin();
  let x = ST.W - M;
  const y = ST.H - 11;
  for (let i = items.length - 1; i >= 0; i--) {
    const [k, l] = items[i], w = 10 + smallW(l);
    x -= w;
    btnIcon(g, x, y, k);
    smallText(g, l, x + 10, y + 1, P.rock, null);
    x -= 8;
  }
  if (version) smallText(g, 'V' + __VERSION__, M, y + 1, P.rockD, null);
}
/** faixa de dica correndo (fonte pequena) */
export function ticker(g: G, tip: string, t: number) {
  const M = margin(), x = M, y = ST.H - 25, w = ST.W - 2 * M, h = 9;
  panel(g, x, y, w, h, P.dark, 3);
  R(g, P.pur, x + 3, y, 7, h);
  smallText(g, 'I', x + 5, y + 2, P.white, null);
  const s = tip + '     ', tw = smallW(s) + 6, tx = x + 14 - ((t * 24) % tw);
  g.save();
  g.beginPath();
  g.rect(x + 12, y, w - 14, h);
  g.clip();
  smallText(g, s, tx, y + 2, P.white, null);
  smallText(g, s, tx + tw, y + 2, P.white, null);
  g.restore();
}
/** título de uma tela com o caminho em fonte pequena (ex.: JOGAR / CORRIDA UNICA); devolve a área clicável */
export function header(g: G, path: string, title: string, y: number): [number, number, number, number] {
  const M = margin(), head = path + ' /', hw = smallW(head);
  smallText(g, head, M, y + 3, P.rock, null);
  text(g, title, M + hw + 4, y + 1, P.gold, 1, P.black);
  R(g, P.pur, M, y + 11, ST.W - 2 * M, 1);
  return [M - 2, y - 2, hw + 8 + textW(title), 14];
}

// ---------- campo de texto escondido (teclado físico e teclado do celular) ----------
const ED = { on: false, max: 12, get: () => '', set: (_v: string) => {}, end: () => {} };
let inp: HTMLInputElement | null = null;
function ensureInput() {
  if (inp) return inp;
  inp = document.createElement('input');
  inp.type = 'text';
  inp.autocomplete = 'off';
  inp.setAttribute('aria-label', 'texto');
  Object.assign(inp.style, { position: 'fixed', left: '-1000px', top: '0', opacity: '0', width: '10px' });
  document.body.appendChild(inp);
  inp.addEventListener('input', () => { if (ED.on && inp) ED.set(cleanName(inp.value, ED.max)); });
  inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'Tab') { e.preventDefault(); endTextEdit(); }
  });
  inp.addEventListener('keyup', e => e.stopPropagation());
  inp.addEventListener('blur', () => { if (ED.on) { ED.on = false; ED.end(); } });
  return inp;
}
/** começa a editar um texto (nomes): get/set leem e gravam o valor; end é chamado ao terminar */
export function startTextEdit(get: () => string, set: (v: string) => void, max: number, end: () => void = () => {}) {
  const i = ensureInput();
  Object.assign(ED, { on: true, max, get, set, end });
  i.value = get();
  i.maxLength = max;
  i.focus();
  i.setSelectionRange(i.value.length, i.value.length);
}
export function endTextEdit() {
  if (!ED.on) return;
  ED.on = false;
  if (inp) inp.blur();
  ED.end();
}
export const textEditing = () => ED.on;
/** valor em edição com o cursor piscando */
export const editShown = (t: number) => cleanName(inp ? inp.value : '', ED.max) + (Math.floor(t * 3) % 2 ? '_' : ' ');

// ---------- listas de opções ----------
/**
 * Linha de uma lista. value = texto à direita; step(d) muda o valor (esquerda/direita); act = Enter (botões e
 * campos de texto; sem act, Enter avança o valor); frac = barra (volumes); editing = está sendo editada agora.
 */
export type Row = {
  label: () => string;
  value?: () => string;
  step?: (d: number) => void;
  act?: () => void;
  frac?: () => number;
  editing?: () => boolean;
  /** linha de destaque (botão principal: LARGAR, COMECAR) */
  main?: boolean;
  /** só leitura (não recebe a seleção) */
  info?: boolean;
  /** valor logo depois do rótulo, alinhado à esquerda (listas de nomes) */
  inline?: boolean;
  /** dica própria na faixa de baixo quando a linha está escolhida */
  desc?: () => string;
};
export const ROW_H = 16, ROW_IN = 12;
/** quantas linhas cabem na altura h */
export const visRows = (h: number) => Math.max(2, Math.floor((h + (ROW_H - ROW_IN)) / ROW_H));
/** desenha a lista (com rolagem) em [x, x+w] a partir de y; devolve as áreas clicáveis de cada linha */
export function drawList(g: G, rows: Row[], sel: number, scroll: number, x: number, y: number, w: number, h: number, t: number): { i: number; r: [number, number, number, number] }[] {
  const v = visRows(h), hits: { i: number; r: [number, number, number, number] }[] = [], lx = x + 10;
  for (let k = 0; k < v && scroll + k < rows.length; k++) {
    const i = scroll + k, o = rows[i], ry = y + k * ROW_H, on = sel === i,
      intro = Math.max(0, 1 - (t - 0.04 * k) * 5), ox = Math.round(intro * intro * 40);
    const fill = o.main ? (on ? P.pur : P.purD) : on ? CARD_ON() : P.dark;
    panel(g, x + ox, ry, w, ROW_IN, fill, 4, on ? (Math.floor(t * 4) % 2 ? P.gold : P.goldD) : undefined);
    if (o.main) {
      const s = o.label();
      text(g, s, x + ox + Math.round((w - textW(s)) / 2), ry + 2, on ? P.white : P.rock, 1, P.black);
    } else {
      const editing = !!(o.editing && o.editing()),
        val0 = editing ? editShown(t) : o.value ? o.value() : o.act ? '>' : '',
        arrows = on && !!o.step && !editing,
        val = arrows ? '< ' + val0 + ' >' : val0,
        vx = o.inline ? lx + ox + textW(o.label()) + 8 : x + w - 10 + ox - textW(val);
      // rótulo cortado se for encostar no valor
      let lb = o.label();
      const maxW = (o.inline ? w : vx - lx - ox - 6);
      while (lb.length > 1 && textW(lb) > maxW) lb = lb.slice(0, -1);
      text(g, lb, lx + ox, ry + 2, o.info ? P.rock : on ? P.white : P.rock, 1, P.black);
      text(g, val, vx, ry + 2, editing ? P.gold : o.info ? P.gold : on ? P.white : P.rock, 1, P.black);
      if (o.frac) {
        const f = o.frac(), bx = lx + textW(o.label()) + 12 + ox, bw = x + w - 10 - textW(val) - 12 - bx;
        if (bw > 24) { R(g, mixHex(P.dark, P.black, 0.4), bx, ry + 4, bw, 3); R(g, on ? P.gold : P.rock, bx, ry + 4, Math.round(bw * f), 3); }
      }
    }
    hits.push({ i, r: [x, ry, w, ROW_IN] });
  }
  if (rows.length > v) {
    const sx = x + w + 3, hh = v * ROW_H - (ROW_H - ROW_IN), bh = Math.max(6, hh * v / rows.length), by = y + (hh - bh) * scroll / (rows.length - v);
    R(g, mixHex(P.dark, P.black, 0.4), sx, y, 2, hh);
    R(g, P.rock, sx, by, 2, bh);
  }
  return hits;
}
/** próxima linha selecionável na direção d (pula as de só leitura) */
export function nextRow(rows: Row[], sel: number, d: number) {
  let i = sel + d;
  while (i >= 0 && i < rows.length && rows[i].info) i += d;
  return i >= 0 && i < rows.length ? i : sel;
}
/** rolagem para manter a linha escolhida à vista */
export function keepVisible(sel: number, scroll: number, v: number) {
  if (sel < scroll) return sel;
  if (sel >= scroll + v) return sel - v + 1;
  return scroll;
}
/** Enter numa linha: act, ou avança o valor */
export function rowActivate(o: Row) {
  if (o.act) o.act();
  else if (o.step) o.step(1);
}
/** clique numa linha: botões e textos ativam; valores mudam para o lado clicado */
export function rowClick(o: Row, px: number, x: number, w: number) {
  if (o.act || !o.step) { rowActivate(o); return; }
  o.step(px < x + w * 0.62 ? -1 : 1);
}

// ---------- controle ----------
export type PadKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'a' | 'back' | 'start' | 'lb' | 'rb' | 'y';
/** bordas de subida dos botões do primeiro controle (cada tela guarda o seu prev) */
export function padEdges(prev: Record<string, boolean>): PadKey[] {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [], out: PadKey[] = [];
  for (const gp of pads) {
    if (!gp) continue;
    const b = (i: number) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const now: Record<PadKey, boolean> = {
      ArrowLeft: b(14) || gp.axes[0] < -0.5, ArrowRight: b(15) || gp.axes[0] > 0.5,
      ArrowUp: b(12) || gp.axes[1] < -0.5, ArrowDown: b(13) || gp.axes[1] > 0.5,
      a: b(0), back: b(1), start: b(9), lb: b(4), rb: b(5), y: b(3)
    };
    for (const k in now) { const kk = k as PadKey; if (now[kk] && !prev[kk]) out.push(kk); prev[kk] = now[kk]; }
    break;
  }
  return out;
}
/** posição do ponteiro em pixels da tela do jogo */
export function canvasPos(e: PointerEvent): [number, number] {
  const r = ST.canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * ST.W, (e.clientY - r.top) / r.height * ST.H];
}
export const inRect = (px: number, py: number, r: [number, number, number, number]) => px >= r[0] && px < r[0] + r[2] && py >= r[1] && py < r[1] + r[3];
