// Sombras e luzes locais sobre os carros (níveis 1 e 2; sem luz direcional, de propósito).
// O carro é desenhado num quadro à parte; depois, faixa por faixa da altura dele, recebe por cima (só nos pixels do
// carro, com 'source-atop') a sombra ou a luz do trecho de pista em que aquela parte do carro está:
//   topo do sprite = frente do carro, base = traseira. Assim a borda da sombra do viaduto "varre" o carro ao passar,
//   as colunas da galeria piscam sol e sombra, a copa das árvores salpica luz e, à noite, os postes e as luminárias
//   do túnel passam como faixas de luz sobre o carro.
// Sem nenhum efeito no trecho, o carro é desenhado direto (custo zero).
import { ST } from "../core/state";
import { SEG } from "../core/config";
import { findSeg } from "../game/world";
import { GAL_STEP } from "./road";

const off = document.createElement('canvas');
const og = off.getContext('2d')!;
let saved: CanvasRenderingContext2D | null = null,
  bx0 = 0, by0 = 0, bw = 0, bh = 0;

/** comprimento do carro em unidades do mundo (~4,5 m) e número de faixas em que ele é dividido */
export const CAR_LEN = 4.5 * SEG;
const BANDS = 8;

export interface CarLight { dark: number; tunnel: boolean; light: number }
/** sombra (0–1, mistura com preto) e luz (0–1, mistura com branco quente) num ponto da pista */
export function lightAt(z: number, x: number): CarLight {
  const s = findSeg(z),
    night = ST.dark,
    sun = 1 - Math.min(1, night * 1.25); // sombras de sol somem à noite
  let dark = 0, light = 0, tunnel = false;
  if (s.tunnel && !s.gallery) {
    tunnel = true;
    // ambiente fechado: sombra e luz mais fortes que nos trechos abertos (pedido do Victor, P114.1)
    dark = 0.55 * (1 - 0.6 * night); // o túnel é iluminado: à noite a paleta já escureceu o carro
    if (s.index % 8 === 0 || s.index % 8 === 1) light = 0.2; // luminárias do teto
  } else if (s.gallery) {
    // colunas: sombra cheia no segmento da coluna; entre elas, sol entrando pelo lado aberto
    const openSide = x * s.gallery > -0.3;
    dark = (s.index % GAL_STEP === 0 ? 0.45 : openSide ? 0.04 : 0.26) * sun + 0.12 * (1 - sun);
  } else if (s.canopy) {
    // copa: manchas de sol estáveis por segmento
    const h = (Math.imul(s.index, 2654435761) >>> 0) % 5;
    dark = (h === 0 ? 0 : h === 1 ? 0.22 : 0.42) * sun;
  } else if (s.shadow) dark = 0.38 * sun;
  // à noite, postes acesos iluminam o carro ao passar por baixo
  if (!tunnel && night > 0.45 && s.lit) light = Math.max(light, 0.05 * s.lit * Math.min(1, (night - 0.45) / 0.4));
  return { dark, tunnel, light };
}
/** faixas (de cima para baixo) para um carro com a traseira em z; null se nada se aplica */
export function carBands(z: number, x: number): CarLight[] | null {
  const out: CarLight[] = [];
  let any = false;
  for (let j = 0; j < BANDS; j++) {
    const L = lightAt(z + CAR_LEN * (1 - (j + 0.5) / BANDS), x);
    if (L.dark > 0.01 || L.light > 0.01) any = true;
    out.push(L);
  }
  return any ? out : null;
}
/** começa a desenhar o carro no quadro à parte (coordenadas de tela continuam valendo) */
export function fxBegin(x: number, y: number, w: number, h: number) {
  // P134: o quadro à parte fica limitado à tela. Um oponente colado na câmera chegava a pedir ~4000×600 px, e o
  // quadro nunca diminuía: cada carro com luz ou sombra copiava esse quadro gigante (~3 ms por carro à noite).
  bx0 = Math.max(0, Math.floor(x));
  by0 = Math.max(0, Math.floor(y));
  bw = Math.max(1, Math.min(ST.W, Math.ceil(x + w)) - bx0);
  bh = Math.max(1, Math.min(ST.H, Math.ceil(y + h)) - by0);
  if (off.width < ST.W || off.height < ST.H || off.width > ST.W || off.height > ST.H) {
    off.width = ST.W;
    off.height = ST.H;
  }
  og.setTransform(1, 0, 0, 1, 0, 0);
  og.globalCompositeOperation = 'source-over';
  og.globalAlpha = 1;
  og.clearRect(0, 0, bw, bh);
  og.imageSmoothingEnabled = false;
  og.setTransform(1, 0, 0, 1, -bx0, -by0);
  saved = ST.ctx;
  ST.ctx = og;
}
/** aplica as faixas entre carTop e carBot (tela) e copia o carro para a tela */
export function fxEnd(bands: CarLight[], carTop: number, carBot: number) {
  if (!saved) return;
  ST.ctx = saved;
  saved = null;
  og.setTransform(1, 0, 0, 1, 0, 0);
  og.globalCompositeOperation = 'source-atop';
  const H = Math.max(1, carBot - carTop);
  for (let j = 0; j < bands.length; j++) {
    const b = bands[j],
      // a primeira e a última faixa se estendem até a borda do quadro (teto e sombra no chão)
      ya = j === 0 ? 0 : Math.round(carTop + H * j / bands.length) - by0,
      yb = j === bands.length - 1 ? bh : Math.round(carTop + H * (j + 1) / bands.length) - by0;
    if (yb <= ya) continue;
    if (b.dark > 0.01) {
      og.fillStyle = b.tunnel ? `rgba(18,14,40,${b.dark})` : `rgba(0,0,0,${b.dark})`;
      og.fillRect(0, ya, bw, yb - ya);
    }
    if (b.light > 0.01) {
      og.fillStyle = `rgba(255,238,196,${b.light})`;
      og.fillRect(0, ya, bw, yb - ya);
    }
  }
  og.globalCompositeOperation = 'source-over';
  ST.ctx.drawImage(off, 0, 0, bw, bh, bx0, by0, bw, bh);
}
