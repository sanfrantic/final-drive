// Sprites em paleta indexada, como nos consoles 16-bit.
// Os sprites são desenhados UMA vez com "cores-chave" no lugar das cores da paleta (P). Cada pixel vira o número
// de uma entrada (slot) e fica guardado. Trocar de horário passa a ser só recalcular a tabela de cores e reescrever
// os pixels pela tabela — nada é redesenhado. Cada slot sabe calcular a sua cor atual a partir de P (cor da paleta,
// mistura de duas cores, ou cor fixa).
import { ST } from "../core/state";
import { CAP, P, mixHex, setPalette } from "./palette";
import { IMG, SHEET, SHEET_GLOW, SHEET_OBJ, finishSprites, sheetRaw, sheetShade, spriteStages, crowdMips } from "./sprites";

type Slot = () => string;
interface Entry { c: HTMLCanvasElement; idx: Uint16Array; img: ImageData }
const slots: Slot[] = [() => ''];      // 0 = transparente
const keyOf = new Map<number, number>(); // RGB da cor-chave -> slot
const entries: Entry[] = [];
const rawSlot = new Map<number, number>();
export const IDX = { ready: false, slots: 0, entries: 0, pixels: 0, loose: 0, gen: 0 };
/** cor-chave de cada cor da paleta e das misturas, da captura atual (reaproveitadas por indexLate) */
const pKeys: Record<string, string> = {};
const mixCache = new Map<string, string>();

const keyHex = (n: number) => '#' + (n & 255).toString(16).padStart(2, '0') + (0xa0 | n >> 8).toString(16).padStart(2, '0') + '03';
function newKey(f: Slot): string {
  const n = slots.length;
  slots.push(f);
  keyOf.set((n & 255) << 16 | (0xa0 | n >> 8) << 8 | 3, n);
  return keyHex(n);
}
const recipe = (c: string): Slot => {
  const n = parseInt(c.slice(1), 16), s = keyOf.get(n);
  return s !== undefined ? slots[s] : () => c;
};

function capMix(a: string, b: string, t: number) {
  const ck = a + b + t;
  let k = mixCache.get(ck);
  if (!k) { const fa = recipe(a), fb = recipe(b); k = newKey(() => mixHex(fa(), fb(), t)); mixCache.set(ck, k); }
  return k;
}
/**
 * Imagem montada depois da captura (P124: camadas do horizonte): desenhada uma vez em cores-chave e posta na paleta
 * indexada, então a troca de horário só a recolore (antes o horizonte era redesenhado a cada passo: ~40 ms).
 * Sem a paleta indexada pronta, desenha direto.
 */
export function indexLate<T>(build: () => T, canvases: (r: T) => HTMLCanvasElement[]): T {
  if (!IDX.ready) return build();
  const keep = Object.assign({}, P);
  Object.assign(P, pKeys);
  CAP.mix = capMix;
  let r: T;
  try { r = build(); } finally { CAP.mix = null; Object.assign(P, keep); }
  const n0 = entries.length;
  for (const c of canvases(r)) index(c);
  buildLut();
  for (let i = n0; i < entries.length; i++) writeEntry(entries[i]);
  IDX.slots = slots.length;
  IDX.entries = entries.length;
  return r;
}
/** tira da paleta indexada imagens que não são mais usadas (horizonte trocado) */
export function unindex(cs: HTMLCanvasElement[]) {
  const set = new Set(cs);
  for (let i = entries.length - 1; i >= 0; i--) if (set.has(entries[i].c)) entries.splice(i, 1);
  IDX.entries = entries.length;
}
function writeEntry(e: Entry) {
  const d = new Uint32Array(e.img.data.buffer), idx = e.idx;
  for (let i = 0; i < d.length; i++) d[i] = lut[idx[i]];
  e.c.getContext('2d')!.putImageData(e.img, 0, 0);
}
/** Esquece a captura (para refazer os sprites, por exemplo ao trocar o idioma dos pórticos). */
export function resetIndex() {
  slots.length = 1;
  keyOf.clear();
  rawSlot.clear();
  entries.length = 0;
  sheetDone = false;
  mixCache.clear();
  for (const k in pKeys) delete pKeys[k];
  Object.assign(IDX, { ready: false, slots: 0, entries: 0, pixels: 0, loose: 0, gen: IDX.gen + 1 });
}
/** Desenha todos os sprites com cores-chave e guarda cada um como lista de slots. Roda no início e ao trocar o idioma. */
export function captureSprites() {
  const keep = Object.assign({}, P), sheet = SHEET.obj;
  SHEET.obj = null; // a arte da folha entra à parte (captureSheet)
  for (const k in P) { const kk = k; P[k] = pKeys[k] = newKey(() => P[kk]); }
  CAP.mix = capMix; // a mesma mistura vira o mesmo slot
  CAP.dyn = f => newKey(f);
  try {
    const gen = spriteStages(IMG);
    while (!gen.next().done);
  } finally {
    CAP.mix = null;
    CAP.dyn = null;
    Object.assign(P, keep);
    SHEET.obj = sheet;
  }
  finishSprites();
  entries.length = 0;
  const seen = new Set<HTMLCanvasElement>();
  const skip = new Set<HTMLCanvasElement>();
  for (const fr of IMG.crowdMip) for (const col of fr) for (const c of col) skip.add(c);
  for (const c of IMG.crowdTex) skip.delete(c);
  const walk = (o: unknown) => {
    if (o instanceof HTMLCanvasElement) {
      if (seen.has(o) || skip.has(o)) return;
      seen.add(o);
      index(o);
    } else if (Array.isArray(o)) o.forEach(walk);
  };
  for (const k in IMG) walk((IMG as unknown as Record<string, unknown>)[k]);
  IDX.ready = true;
  if (sheet) captureSheet();
  IDX.slots = slots.length;
  IDX.entries = entries.length;
}
/** Arte editada da folha: cada cor distinta vira um slot que sabe se escurecer conforme o horário. */
let sheetDone = false;
export function captureSheet() {
  if (!IDX.ready || sheetDone || !SHEET.obj) return;
  sheetDone = true;
  const toHex2 = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  for (const [, key, x, y, w, h] of SHEET_OBJ) {
    const c = sheetRaw(SHEET.obj, x, y, w, h);
    (IMG as unknown as Record<string, HTMLCanvasElement>)[key] = c;
    index(c, (r, g, b) => () => { const k = sheetShade(r, g, b, SHEET_GLOW); return '#' + toHex2(k[0]) + toHex2(k[1]) + toHex2(k[2]); });
  }
  finishSprites();
  IDX.slots = slots.length;
  IDX.entries = entries.length;
}
type RawFn = (r: number, g: number, b: number) => Slot;
function index(c: HTMLCanvasElement, rawFn?: RawFn) {
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, c.width, c.height), d = new Uint32Array(img.data.buffer), idx = new Uint16Array(d.length);
  for (let i = 0; i < d.length; i++) {
    const v = d[i], a = v >>> 24;
    if (!a) continue;
    const rgb = (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16 & 255;
    let s = keyOf.get(rgb);
    if (s === undefined || a !== 255) {
      // cor fixa (não vem da paleta): continua igual em qualquer horário
      if (a !== 255) IDX.loose++;
      const kk = rawFn ? (v >>> 0) + 2 ** 32 : v >>> 0; // cores da folha têm slots próprios
      s = rawSlot.get(kk);
      if (s === undefined) {
        s = slots.length;
        const hex = '#' + rgb.toString(16).padStart(6, '0'), alpha = a;
        const f: Slot = rawFn ? rawFn(rgb >> 16, rgb >> 8 & 255, rgb & 255) : () => hex;
        slots.push(alpha === 255 ? f : () => f() + alpha.toString(16).padStart(2, '0'));
        rawSlot.set(kk, s);
      }
    }
    idx[i] = s;
  }
  IDX.pixels += d.length;
  entries.push({ c, idx, img });
}

let lut = new Uint32Array(256);
function buildLut() {
  if (lut.length < slots.length) lut = new Uint32Array(slots.length * 2);
  lut[0] = 0;
  for (let s = 1; s < slots.length; s++) {
    const h = slots[s](), n = parseInt(h.slice(1, 7), 16), a = h.length > 7 ? parseInt(h.slice(7, 9), 16) : 255;
    lut[s] = (a << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0;
  }
}
/** Reescreve os sprites com a paleta atual. Sem desenhar nada: só tabela de cores. */
export function recolorSprites() {
  if (!IDX.ready) return;
  buildLut();
  for (const e of entries) writeEntry(e);
  // níveis reduzidos da torcida saem da textura já recolorida
  IMG.crowdMip = crowdMips(IMG.crowdTex);
}
export const idxStats = () => ({ ...IDX, dark: ST.dark });
/** Refaz todos os sprites e a captura (troca de idioma, desenho dos carros) e aplica a paleta atual. */
export function rebuildSprites() {
  resetIndex();
  captureSprites();
  recolorSprites();
  if (ST.P_DAY) setPalette(Object.assign({}, P), ST.dark, ST.warm);
}
