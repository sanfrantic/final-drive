// Carros desenhados em fatias (art/carros/<id>/fatias.png, convertidos por "npm run carros").
// Cada pixel é uma letra: as letras da carroceria e do detalhe viram as cores de cada carro; as outras são cores fixas.
import { P, mixHex } from "./palette";
import { BERNOULLIA_LM } from "../data/cars/bernoullia_lm";
import { BERNOULLIA_LM_HD } from "../data/cars/bernoullia_lm_hd";

export interface CarModel {
  id: string;
  name: string;
  w: number;
  h: number;
  /** índice da fatia que tem os pneus traseiros / dianteiros logo atrás */
  wheelR: number;
  wheelF: number;
  /** luzes de freio na fatia traseira: [x, y, largura, altura] */
  brake: number[][];
  /** bocas do escapamento na fatia traseira: [x, y] */
  exhaust: number[][];
  slices: string[][];
  wheels: string[];
  /** pinturas: máscara por fatia, linha a linha em corridas alternadas de vazio e marcado ("12,5,30"); marcado = a carroceria vai para a cor de detalhes, com os mesmos tons */
  liveries?: { id: string; name: string; masks: string[][] }[];
}

export const CAR_MODELS: Record<string, CarModel> = { bernoullia_lm: BERNOULLIA_LM, bernoullia_lm_hd: BERNOULLIA_LM_HD };
/** versão ampliada de cada carro, usada nas telas largas (426x240): mesma proporção na tela que a original em 320x180 */
const HD: Record<string, string> = { bernoullia_lm: 'bernoullia_lm_hd' };
/** a partir desta largura de tela o jogo usa a versão ampliada */
export const HD_MIN_W = 400;
let big = false;
/** Escolhe a versão do carro pela largura da tela; devolve true se mudou (é preciso refazer os sprites). */
export function setModelScale(w: number) {
  const b = w >= HD_MIN_W, ch = b !== big;
  big = b;
  return ch;
}
/** 'classico' = o carro desenhado por código (o antigo) */
export const CAR_CHOICES = ['bernoullia_lm', 'classico'];
const KEY = 'finaldrive.carModel';
let choice = 'bernoullia_lm';
try { const s = localStorage.getItem(KEY); if (s && CAR_CHOICES.includes(s)) choice = s; } catch (_) { /* sem armazenamento */ }
export const carChoice = () => choice;
export function setCarChoice(id: string) {
  choice = CAR_CHOICES.includes(id) ? id : 'bernoullia_lm';
  try { localStorage.setItem(KEY, choice); } catch (_) { /* sem armazenamento */ }
}
const LKEY = 'finaldrive.livery';
let livery = 'listra';
try { const s = localStorage.getItem(LKEY); if (s) livery = s; } catch (_) { /* sem armazenamento */ }
/** pintura do carro do jogador ('nenhuma' = só a cor principal) */
export const liveryChoice = () => livery;
export function setLiveryChoice(id: string) {
  livery = id;
  try { localStorage.setItem(LKEY, id); } catch (_) { /* sem armazenamento */ }
}
/** Modelo em uso (null = carro antigo). */
export const curModel = (): CarModel | null => CAR_MODELS[(big && HD[choice]) || choice] || null;

/** Cor de cada letra. c1/c2/hl: carroceria (meio, escura, clara; S = reflexo, O = sombra, misturas delas); w1/w2: detalhe (claro, escuro). */
function colorOf(ch: string, c1: string, c2: string, hl: string, w1: string, w2: string): string | null {
  switch (ch) {
    case 'S': return mixHex(hl, '#ffffff', 0.55);
    case 'A': return hl;
    case 'B': return c1;
    case 'C': return c2;
    case 'O': return mixHex(c2, P.black, 0.45);
    case 'L': return mixHex(c2, P.black, 0.62);
    case 'D': return w1;
    case 'E': return w2;
    case 'k': return P.black;
    case 'd': return P.dark;
    case 'g': return P.glassD;
    case 'G': return P.glass;
    case 'w': return P.white;
    case 'r': return P.rock;
    case 't': return P.tail;
    case 'T': return P.tailL;
    default: return null;
  }
}
function mk(w: number, h: number, fn: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  fn(g);
  return c;
}
const BODY_CH = 'SABCO';
/** "12,5,30" -> 12 '.', 5 'x', 30 '.' */
function unRle(r: string) {
  let out = '', ch = '.';
  for (const n of r.split(',')) { out += ch.repeat(+n); ch = ch === '.' ? 'x' : '.'; }
  return out;
}
function paint(rows: string[], w: number, h: number, c1: string, c2: string, hl: string, w1: string, w2: string, mask?: string[]) {
  // rampa da cor de detalhes para a pintura: os mesmos 5 tons da carroceria
  const dS = mask ? mixHex(w1, '#ffffff', 0.55) : '', dA = mask ? mixHex(w1, '#ffffff', 0.25) : '', dO = mask ? mixHex(w2, P.black, 0.45) : '';
  const liv = (ch: string) => ch === 'S' ? dS : ch === 'A' ? dA : ch === 'B' ? w1 : ch === 'C' ? w2 : dO;
  return mk(w, h, g => {
    rows.forEach((row, y) => {
      const mr = mask ? mask[y] : null;
      // junta pixels vizinhos da mesma cor num retângulo só
      let x = 0;
      while (x < row.length) {
        const ch = row[x], inL = !!mr && mr[x] === 'x' && BODY_CH.includes(ch);
        let e = x + 1;
        while (e < row.length && row[e] === ch && (!!mr && mr[e] === 'x' && BODY_CH.includes(row[e])) === inL) e++;
        const col = inL ? liv(ch) : colorOf(ch, c1, c2, hl, w1, w2);
        if (col) { g.fillStyle = col; g.fillRect(x, y, e - x, 1); }
        x = e;
      }
    });
  });
}
/** Fatias pintadas: c1/c2/hl = carroceria; w1/w2 = detalhes (aerofólio e pintura); liv = id da pintura ('nenhuma' ou vazio = sem). */
export function modelSlices(m: CarModel, c1: string, c2: string, hl: string, w1: string, w2: string, liv = '') {
  const L = liv && m.liveries ? m.liveries.find(l => l.id === liv) : undefined;
  return m.slices.map((s, i) => paint(s, m.w, m.h, c1, c2, hl, w1, w2, L ? L.masks[i].map(unRle) : undefined));
}
export const modelWheels = (m: CarModel) => paint(m.wheels, m.w, m.h, P.black, P.black, P.black, P.black, P.black);
/**
 * Deslocamento por fatia ao empilhar, em pixels do sprite: o carro de 64 px usa 0,55 px para cima e 1,7 px de lado
 * por unidade de guinada, em 10 fatias; tamanhos maiores e mais fatias mantêm a mesma profundidade total, em escala.
 */
export function sliceStep(m: CarModel) {
  const k = (m.w / 64) * 9 / Math.max(1, m.slices.length - 1);
  return { up: 0.55 * k, side: 1.7 * k, k };
}
/** Sombra no chão em xadrez (50%), uma elipse um pouco mais larga que o carro. */
export function modelShadow(m: CarModel) {
  const w = m.w + 4, h = Math.max(4, Math.round(m.h / 8));
  return mk(w, h, g => {
    g.fillStyle = P.black;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5 - w / 2) / (w / 2), v = (y + 0.5 - h / 2) / (h / 2);
      if ((x + y) % 2 === 0 && u * u + v * v < 1) g.fillRect(x, y, 1, 1);
    }
  });
}
/** Lanternas acesas (freio): só os pixels de lanterna da fatia traseira, em vermelho vivo com brilho na linha de cima. */
export function modelBrake(m: CarModel) {
  return mk(m.w, m.h, g => {
    const rows = m.slices[0];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== 't' && row[x] !== 'T') continue;
        const top = y === 0 || (rows[y - 1][x] !== 't' && rows[y - 1][x] !== 'T');
        g.fillStyle = top ? '#ffb4a0' : '#ff8466';
        g.fillRect(x, y, 1, 1);
      }
    });
  });
}
/** Pneus traseiros na tela neste quadro (centro do pneu esquerdo, do direito e a linha do chão): fumaça, grama e faíscas saem daqui. */
export const TIRE = { l: 0, r: 0, y: 0 };
/** Centro de cada pneu e linha de baixo, em pixels do sprite (a partir da fatia dos pneus). */
export function tireSpan(m: CarModel) {
  const cols: number[] = [];
  let bottom = 0;
  m.wheels.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== '.') { cols.push(x); bottom = Math.max(bottom, y); } });
  const left = cols.filter(x => x < m.w / 2), right = cols.filter(x => x >= m.w / 2);
  const mid = (a: number[], d: number) => a.length ? (Math.min(...a) + Math.max(...a)) / 2 : d;
  return { l: Math.round(mid(left, m.w * 0.15)), r: Math.round(mid(right, m.w * 0.85)), y: bottom };
}
