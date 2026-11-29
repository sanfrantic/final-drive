// Sprites gerados por código, carros em camadas e arte editada (planilha de objetos).
import { t } from "../core/i18n";
import type { SpriteDef } from "../core/types";
import { ST } from "../core/state";
import { clamp, rng } from "../core/util";
import { drawStr, text, textW } from "./font";
import { CAP, P, mixHex, setPalette } from "./palette";
import { captureSheet, captureSprites, recolorSprites } from "./indexed";
import { curModel, modelBrake, modelShadow, modelSlices, modelWheels } from "./carModels";

// ================= Sprites provisórios (desenhados por código) =================
export const hashN = (a: number, b: number) => ((Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0) % 1000 / 1000;
export const SKINS = ['#f0c8a0', '#c89068', '#8c5c3c', '#e0a878'];
export const ST_HB = 650;
export const ST_HT = 2300;
export const ST_HR = 2900;
export const ST_DEPTH = 1.7;
export const ST_ROWS = 7;
export function mk(w: number, h: number, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  fn(g, w, h);
  return c;
}
export function R(g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function disc(g: CanvasRenderingContext2D, c: string, cx: number, cy: number, r: number) {
  g.fillStyle = c;
  for (let y = -r; y <= r; y++) {
    const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y + r * 0.6)));
    g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
  }
}

// carroceria e rodas em camadas separadas: a carroceria se move sobre a suspensão
export function carWheels() {
  return mk(64, 32, g => {
    R(g, P.black, 2, 29, 60, 3);
    R(g, P.black, 4, 20, 12, 10);
    R(g, P.black, 48, 20, 12, 10);
    R(g, P.dark, 6, 22, 3, 7);
    R(g, P.dark, 55, 22, 3, 7);
  });
}
export function carImg(c1: string, c2: string, lean: number, spoiler: boolean) {
  const wh = carWheels(),
    bd = carBody(c1, c2, lean, spoiler);
  return mk(64, 32, g => {
    g.drawImage(wh, 0, 0);
    g.drawImage(bd, 0, 0);
  });
}
/** w1/w2: cores do aerofólio (cor secundária do jogador). */
export function carBody(c1: string, c2: string, lean: number, spoiler: boolean, w1 = c1, w2 = c2) {
  return mk(64, 32, g => {
    R(g, c2, 1, 15, 62, 8);
    R(g, c1, 4, 11, 56, 4);
    R(g, c1, 2, 13, 60, 2);
    R(g, c2, 14 + lean, 4, 36, 7);
    R(g, P.glassD, 16 + lean, 6, 32, 5);
    R(g, P.glass, 18 + lean, 7, 9, 2);
    if (spoiler) {
      R(g, P.dark, 14 + lean, 2, 2, 3);
      R(g, P.dark, 48 + lean, 2, 2, 3);
      R(g, w2, 2 + lean, 0, 60, 3);
      R(g, w1, 2 + lean, 0, 60, 1);
    }
    R(g, P.tail, 4, 16, 12, 4);
    R(g, P.tail, 48, 16, 12, 4);
    R(g, P.tailL, 5, 17, 3, 1);
    R(g, P.tailL, 49, 17, 3, 1);
    R(g, P.white, 25, 17, 14, 4);
    R(g, P.dark, 27, 18, 10, 2);
    R(g, P.black, 6, 23, 52, 2);
    R(g, P.dark, 40, 24, 4, 2);
  });
}
// arquibancada vista de frente: degraus com torcida, cobertura sobre colunas. 'f' alterna braços levantados (animação)
export function standImg(f: number) {
  const r = rng(31);
  return mk(160, 72, g => {
    R(g, P.dark, 6, 10, 2, 62);
    R(g, P.dark, 152, 10, 2, 62);
    R(g, P.dark, 79, 10, 2, 14); // colunas
    R(g, P.purD, 0, 4, 160, 6);
    R(g, P.pur, 0, 4, 160, 2);
    R(g, P.black, 0, 10, 160, 1); // cobertura
    const shirts = [P.red, P.yel, P.blu, P.grn, P.white, P.orange, P.purL, P.glass, P.gold, P.rumR];
    const skins = ['#f0c8a0', '#c89068', '#8c5c3c', '#e0a878'];
    for (let row = 0; row < 7; row++) {
      const y = 22 + row * 7;
      R(g, P.rock, 2, y, 156, 7);
      R(g, P.rockD, 2, y + 6, 156, 1);
      R(g, P.rockL, 2, y, 156, 1);
      for (let x = 4; x < 156; x += 3) {
        if (r() < 0.18) continue;
        const sh = shirts[Math.floor(r() * shirts.length)],
          sk = skins[Math.floor(r() * skins.length)],
          up = r() < 0.3;
        R(g, sh, x, y + 3, 2, 3);
        R(g, sk, x, y + 1, 2, 2);
        if (up && f) {
          R(g, sk, x - 1, y - 1, 1, 2);
          R(g, sk, x + 2, y - 1, 1, 2);
        } else if (up) R(g, sk, x + 2, y + 2, 1, 1);
      }
    }
    R(g, P.rockD, 0, 71, 160, 1);
    R(g, P.rock, 0, 12, 160, 10);
    for (let x = 6; x < 156; x += 30) {
      R(g, P.white, x, 14, 20, 5);
      R(g, P.purL, x + 2, 15, 16, 3);
    } // faixa de patrocínio
  });
}
export function itemImg(on: boolean) {
  return mk(16, 16, g => {
    if (on) {
      disc(g, P.goldD, 8, 8, 7);
      disc(g, P.gold, 7, 7, 6);
      drawStr(g, 'N', 5, 4, P.purD, 1);
      R(g, P.white, 4, 3, 2, 2);
    } else {
      disc(g, P.dark, 8, 8, 7);
      disc(g, P.black, 7, 7, 5);
    }
  });
}
/** Carro do jogador montado em camadas (carroceria + rodas). */
export interface CarParts { w: number; body: HTMLCanvasElement; wheels: HTMLCanvasElement }
type Canvas = HTMLCanvasElement;
/** Banco de imagens geradas. As de objetos do cenário têm o mesmo nome da entrada em T. */
export interface ImageBank {
  player: CarParts; playerL: CarParts; playerR: CarParts; playerLL: CarParts; playerRR: CarParts;
  driftL: CarParts; driftR: CarParts;
  /** fatias do carro do jogador (de trás para a frente) */
  slices: Canvas[];
  wheelSlice: Canvas;
  /** pneus do carro antigo (tráfego civil) */
  wheelClassic: Canvas;
  /** sombra em xadrez do carro em fatias (null no carro clássico) */
  carShadow: Canvas | null;
  /** lanternas acesas do carro em fatias */
  brakeLit: Canvas | null;
  /** [cor][fatia] */
  trafficSlices: Canvas[][];
  rivalSlices: Canvas[][];
  /** [cor][para a direita, para a esquerda] */
  sideCars: Canvas[][];
  /** [quadro] */
  crowdTex: Canvas[];
  /** [quadro][nível u][nível v] */
  crowdMip: Canvas[][][];
  banners: Canvas[];
  carR: Canvas; carY: Canvas; carB: Canvas; carG: Canvas; carTop: Canvas;
  item: Canvas; itemOff: Canvas; stand0: Canvas; stand1: Canvas;
  // objetos do cenário (mesmo nome da entrada em T)
  tree: Canvas; pine: Canvas; bush: Canvas; rock: Canvas; palm: Canvas; cactus: Canvas;
  sign: Canvas; signOfertas: Canvas; signGames: Canvas; signTurbo: Canvas;
  chevR: Canvas; chevL: Canvas; archNuuvem: Canvas; archDrive: Canvas; archS: Canvas; archF: Canvas; archCP: Canvas;
  pylon: Canvas; cone: Canvas; post: Canvas; lampL: Canvas; lampR: Canvas; barrier: Canvas; stand: Canvas;
}
/** Imagem de objeto do cenário pelo nome (as mesmas chaves de T). */
export const spriteImg = (k: string): HTMLCanvasElement | undefined => (IMG as unknown as Record<string, HTMLCanvasElement>)[k];
export const IMG = {} as ImageBank;
// portais: mesma estrutura (dois pilares + faixa), muda a arte. style: 'xadrez' (largada/chegada), 'luzes', 'treliça'
export function archImg(label: string, bg?: string, fg?: string, trim?: string, style = 'xadrez', art?: (g: CanvasRenderingContext2D) => void) {
  bg = bg || P.pur;
  fg = fg || P.white;
  trim = trim || P.purD;
  return mk(160, 60, g => {
    if (style === 'trelica') {
      for (const x of [0, 150]) {
        R(g, P.rockD, x, 0, 10, 60);
        for (let y = 2; y < 60; y += 6) {
          R(g, P.rockL, x + 1, y, 8, 1);
          R(g, P.rockL, x + 1 + (y / 6 % 2 ? 6 : 0), y, 2, 6);
        }
      }
    } else {
      R(g, P.dark, 0, 0, 8, 60);
      R(g, P.rockL, 2, 0, 3, 60);
      R(g, P.dark, 152, 0, 8, 60);
      R(g, P.rockL, 155, 0, 3, 60);
    }
    R(g, P.black, 0, 4, 160, 22);
    if (style === 'xadrez') for (let k = 0; k < 40; k++) {
      R(g, k % 2 ? P.white : P.black, k * 4, 4, 4, 2);
      R(g, k % 2 ? P.black : P.white, k * 4, 24, 4, 2);
    }
    if (style === 'luzes') for (let k = 0; k < 20; k++) {
      R(g, k % 2 ? P.gold : P.tailL, 4 + k * 8, 5, 3, 2);
      R(g, k % 2 ? P.tailL : P.gold, 4 + k * 8, 23, 3, 2);
    }
    if (style === 'trelica') {
      R(g, trim, 0, 4, 160, 3);
      R(g, trim, 0, 23, 160, 3);
    }
    R(g, bg, 8, 7, 144, 16);
    if (label) text(g, label, 80 - Math.floor(textW(label) / 2), 11, fg, 1, trim);
    if (art) art(g);
  });
}
// placas (outdoors): mesma estrutura e colisão, artes diferentes
export function boardImg(draw: (g: CanvasRenderingContext2D) => void) {
  return mk(56, 40, g => {
    R(g, P.dark, 10, 24, 3, 16);
    R(g, P.dark, 43, 24, 3, 16);
    draw(g);
  });
}
// ---------- logos genéricos (sem marcas reais) para placas, faixas e portal ----------
/** larguras das barras do 'código de barras' (estilo das pinturas de F1 dos anos 90) */
const BARS = [3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 1, 1, 3, 1, 2, 1];
/** código de barras entre x0 e x1, de y a y+h */
export function barcode(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number, c: string) {
  let x = x0, k = 0;
  while (x < x1) {
    const w = BARS[k % BARS.length];
    if (k % 2 === 0) R(g, c, x, y, Math.min(w, x1 - x), h);
    x += w;
    k++;
  }
}
/** setas em sequência (>>>) entre x0 e x1 */
export function chevrons(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number, c: string, step = 6) {
  const half = Math.floor(h / 2);
  for (let x = x0; x + half + 2 <= x1; x += step) for (let r = 0; r < h; r++) R(g, c, x + (r <= half ? r : h - 1 - r), y + r, 2, 1);
}
// placas de curva: setas brancas sobre fundo vermelho (dir = 1 direita, -1 esquerda)
export function chevronImg(dir: number) {
  return mk(16, 24, g => {
    R(g, P.dark, 7, 14, 2, 10);
    R(g, P.black, 0, 0, 16, 15);
    R(g, P.rumR, 1, 1, 14, 13);
    for (let r = 0; r < 11; r++) {
      const o = r < 6 ? r : 10 - r;
      const x = dir > 0 ? 4 + o : 11 - o;
      R(g, P.white, x, 2 + r, 2, 1);
    }
  });
}
export function signImg(label: string) {
  const w = Math.max(40, textW(label) + 12);
  return mk(w, 34, g => {
    R(g, P.dark, 6, 20, 3, 14);
    R(g, P.dark, w - 9, 20, 3, 14);
    R(g, P.black, 0, 0, w, 22);
    R(g, P.yel, 1, 1, w - 2, 20);
    text(g, label, Math.floor((w - textW(label)) / 2), 8, P.black, 1, null);
  });
}
// ---------- Carro em camadas (sprite stacking em profundidade) ----------
// O carro é uma pilha de 10 fatias vistas de trás: a 0 é a traseira (o sprite que já existia) e as seguintes são cortes
// cada vez mais à frente (cabine, capô, bico). Desenhadas de trás para a frente com pequenos deslocamentos, as bordas
// das fatias formam a lateral e o teto do carro quando ele gira (guinada) ou inclina.
export const SLICES = 10;
/** carro antigo: fatias com os pneus traseiros/dianteiros logo atrás (os modelos trazem os seus) */
export const WHEEL_R = 1;
export const WHEEL_F = 7;
export const RIVAL_N = 10;
export function carSlices(c1: string, c2: string, hl: string, spoiler = true, w1 = c1, w2 = c2) {
  // carros de corrida (com aerofólio) usam o modelo escolhido em Ajustes; o tráfego civil continua com o desenho antigo
  const m = curModel();
  if (spoiler && m) return modelSlices(m, c1, c2, hl, w1, w2);
  const out = [carBody(c1, c2, 0, spoiler, w1, w2)];
  for (let i = 1; i < SLICES; i++) out.push(mk(64, 32, g => {
    const taper = i >= 8 ? (i - 7) * 2 : 0,
      hood = i >= 6,
      top = hood ? 12 + Math.min(2, i - 6) : 11,
      L = 1 + taper,
      Wd = 62 - 2 * taper;
    R(g, c2, L, 15, Wd, 8); // parte baixa da lateral
    R(g, c1, L + 1, top, Wd - 2, 16 - top); // tampa/capô
    R(g, hl, L + 2, top, Wd - 4, 1); // reflexo do topo
    R(g, c2, L, top + 1, 2, 8);
    R(g, c2, L + Wd - 2, top + 1, 2, 8); // laterais mais escuras
    R(g, P.black, L + 5, 23, Wd - 10, 2); // assoalho
    if (i >= 1 && i <= 5) {
      const end = i === 1 || i === 5,
        roof = end ? 6 : 4,
        ins = end ? 16 : 14,
        cw = 64 - 2 * ins;
      R(g, c2, ins, roof, cw, top - roof);
      R(g, hl, ins + 1, roof, cw - 2, 1);
      R(g, P.glassD, ins, roof + 2, 2, Math.max(1, top - roof - 3));
      R(g, P.glassD, ins + cw - 2, roof + 2, 2, Math.max(1, top - roof - 3));
      if (end) R(g, P.glassD, ins + 2, roof, cw - 4, 2);
    }
    if (i === 1 && spoiler) {
      R(g, w2, 2, 0, 60, 3);
      R(g, w1, 2, 0, 60, 1);
    } // aerofólio visto de cima
    if (i === SLICES - 1) {
      R(g, P.white, L + 3, top + 2, 6, 2);
      R(g, P.white, L + Wd - 9, top + 2, 6, 2);
    } // faróis dianteiros na ponta do bico
  }));
  return out;
}
/** Pneus do carro em fatias: os do modelo escolhido, ou os antigos (classic = sempre os antigos, para o tráfego). */
export function wheelSlice(classic = false) {
  const m = classic ? null : curModel();
  if (m) return modelWheels(m);
  return mk(64, 32, g => {
    for (const x of [3, 49]) {
      R(g, P.black, x, 20, 12, 10);
      R(g, P.dark, x + 2, 22, 2, 7);
      R(g, P.dark, x + 8, 22, 2, 7);
    }
  });
}
export function playerParts(lean: number): CarParts {
  const W0 = 64;
  return {
    w: W0,
    body: carBody(P.carC, P.carCD, lean, true, P.carS, P.carSD),
    wheels: carWheels()
  };
}
export function driftParts(dir: number): CarParts {
  const bd = carBody(P.carC, P.carCD, 3 * dir, true, P.carS, P.carSD),
    wh = carWheels();
  return {
    w: 70,
    body: mk(70, 32, g => {
      g.drawImage(bd, 3 + dir, 0);
      if (dir > 0) {
        R(g, P.carCD, 0, 13, 5, 10);
        R(g, P.carC, 1, 11, 4, 3);
      } else {
        R(g, P.carCD, 65, 13, 5, 10);
        R(g, P.carC, 65, 11, 4, 3);
      }
    }),
    wheels: mk(70, 32, g => {
      g.drawImage(wh, 3 + dir, 0);
      if (dir > 0) {
        R(g, P.black, 0, 20, 7, 10);
        R(g, P.dark, 1, 22, 2, 7);
      } else {
        R(g, P.black, 63, 20, 7, 10);
        R(g, P.dark, 67, 22, 2, 7);
      }
    })
  };
}
export const BOARDS = ['sign', 'signOfertas', 'signGames', 'signTurbo'];
export const T: Record<string, SpriteDef> = {
  tree: {
    w: 1500,
    col: 0.3
  },
  pine: {
    w: 1300,
    col: 0.3
  },
  palm: {
    w: 1500,
    col: 0.2
  },
  cactus: {
    w: 650,
    col: 0.45
  },
  bush: {
    w: 750,
    col: 0.7
  },
  rock: {
    w: 650,
    col: 0.85
  },
  sign: {
    w: 2000,
    col: 0.9
  },
  signOfertas: {
    w: 2000,
    col: 0.9
  },
  signGames: {
    w: 2000,
    col: 0.9
  },
  signTurbo: {
    w: 2000,
    col: 0.9
  },
  chevR: {
    w: 560,
    col: 0.6,
    impact: 'medium'
  },
  chevL: {
    w: 560,
    col: 0.6,
    impact: 'medium'
  },
  archNuuvem: {
    w: 3000,
    noCol: true
  },
  archDrive: {
    w: 3000,
    noCol: true
  },
  archS: {
    w: 3000,
    noCol: true
  },
  archF: {
    w: 3000,
    noCol: true
  },
  archCP: {
    w: 3000,
    noCol: true
  },
  pylon: {
    w: 3900,
    noCol: true
  },
  item: {
    w: 300
  },
  cone: {
    w: 260,
    col: 1
  },
  post: {
    w: 110,
    col: 1,
    post: true,
    impact: 'medium'
  },
  lampL: {
    w: 600,
    col: 0.2
  },
  lampR: {
    w: 600,
    col: 0.2
  },
  barrier: {
    w: 330,
    noCol: true
  },
  stand: {
    w: 4200,
    col: 0.95
  }
};
// sprites são gerados a partir da paleta atual; ao trocar dia/entardecer/noite, são refeitos
export function lampImg(side: number) {
  return mk(24, 80, g => {
    const px = side < 0 ? 3 : 19,
      dir = side < 0 ? 1 : -1;
    R(g, P.dark, px - 1, 8, 3, 72);
    R(g, P.black, px - 2, 76, 5, 4);
    for (let i = 0; i < 14; i++) R(g, P.dark, px + dir * i, 8 - Math.floor(i / 6), 1, 2);
    const hx = side < 0 ? 14 : 2;
    R(g, P.dark, hx, 5, 8, 3);
    R(g, P.lamp, hx + 1, 8, 6, 2);
  });
}
// ---------- Arte editada (spritesheet) ----------
// sprites/objetos.png é a folha editada; só os sprites listados aqui substituem os gerados por código.
// À noite/entardecer, a arte da folha é escurecida pixel a pixel (placas e portais iluminados mantêm parte do brilho).
/** Folha de arte editada com placas de marcas reais: desligada até as marcas serem liberadas. */
export const USE_BRAND_SHEET = false;
export const SHEET: { obj: HTMLImageElement | null } = {
  obj: null
};
/** [nome na folha, chave em T, x, y, largura, altura] */
export const SHEET_OBJ: [string, string, number, number, number, number][] = [['placa_nuuvem', 'sign', 4, 56, 56, 40], ['placa_ofertas', 'signOfertas', 64, 56, 56, 40], ['placa_games', 'signGames', 124, 56, 56, 40], ['placa_turbo', 'signTurbo', 184, 56, 56, 40], ['portal_nuuvem', 'archNuuvem', 4, 248, 160, 60], ['portal_final_drive', 'archDrive', 168, 248, 160, 60]];
/** Cor da arte da folha no horário atual: escurecida pixel a pixel (placas e portais iluminados mantêm parte do brilho). */
export function sheetShade(r: number, gg: number, b: number, glow: number): [number, number, number] {
  if (ST.dark <= 0 && ST.warm <= 0) return [r, gg, b];
  const n = clamp((ST.dark - 0.3) / 0.7, 0, 1);
  const R1 = r + (r * 0.9 + 18 - r) * ST.warm,
    G1 = gg + (gg * 0.7 + 6 - gg) * ST.warm,
    B1 = b + (b * 0.62 + 14 - b) * ST.warm;
  const Rn = r * glow + (1 - glow) * (r * 0.26 + 6),
    Gn = gg * glow + (1 - glow) * (gg * 0.3 + 8),
    Bn = b * glow + (1 - glow) * (b * 0.42 + 22);
  return [R1 + (Rn - R1) * n, G1 + (Gn - G1) * n, B1 + (Bn - B1) * n];
}
export const SHEET_GLOW = 0.55;
/** Recorte da folha sem escurecer (a cor de cada horário sai da paleta indexada). */
export function sheetRaw(img: CanvasImageSource, x: number, y: number, w: number, h: number) {
  return mk(w, h, g => g.drawImage(img, x, y, w, h, 0, 0, w, h));
}
export function sheetSprite(img: CanvasImageSource, x: number, y: number, w: number, h: number, glow: number) {
  return mk(w, h, g => {
    g.drawImage(img, x, y, w, h, 0, 0, w, h);
    if (ST.dark <= 0 && ST.warm <= 0) return;
    const id = g.getImageData(0, 0, w, h),
      d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const c = sheetShade(d[i], d[i + 1], d[i + 2], glow);
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
    }
    g.putImageData(id, 0, 0);
  });
}
/** Monta as imagens com a paleta atual (P) dentro de 'out', em etapas: cada yield é um ponto em que dá para parar e
 *  continuar no quadro seguinte (troca de horário sem engasgo). */
export function* spriteStages(out: ImageBank): Generator<void, void, void> {
  Object.assign(out, {
    carR: carImg(P.red, P.redD, 0, false),
    carY: carImg(P.yel, P.yelD, 0, false),
    carB: carImg(P.blu, P.bluD, 0, false),
    carG: carImg(P.grn, P.grnD, 0, false),
    item: itemImg(true),
    itemOff: itemImg(false),
    tree: mk(28, 44, g => {
      R(g, P.trunk, 12, 26, 5, 18);
      R(g, P.trunkD, 15, 26, 2, 18);
      disc(g, P.leaf0, 14, 17, 13);
      disc(g, P.leaf1, 13, 15, 11);
      disc(g, P.leaf2, 11, 12, 7);
      disc(g, P.leaf3, 9, 9, 3);
    }),
    // coqueiro: tronco curvo com anéis e folhas em leque
    palm: mk(32, 52, g => {
      for (let y = 14; y < 52; y++) {
        const x = Math.round(15 + Math.sin((52 - y) / 38 * 1.6) * 5);
        R(g, y % 4 === 0 ? P.trunkD : P.trunk, x, y, 3, 1);
      }
      const cx = 20,
        cy = 13;
      for (const [dx, dy, len] of [[-1, -0.25, 13], [-1, 0.35, 12], [1, -0.3, 12], [1, 0.4, 11], [-0.35, -1, 8], [0.4, -0.9, 8], [0, 0.7, 7]]) {
        for (let i = 0; i < len; i++) {
          const x = Math.round(cx + dx * i),
            y = Math.round(cy + dy * i + (i * i) / (len * 2.2));
          R(g, i % 2 ? P.leaf1 : P.leaf2, x, y, 2, 2);
          if (i > 2) R(g, P.leaf0, x, y + 2, 1, 1);
        }
      }
      R(g, P.trunkD, cx - 2, cy, 4, 3);
    }),
    // cacto (saguaro)
    cactus: mk(16, 28, g => {
      R(g, P.leaf1, 6, 2, 4, 26);
      R(g, P.leaf2, 7, 2, 1, 26);
      R(g, P.leaf1, 1, 9, 3, 8);
      R(g, P.leaf1, 1, 15, 6, 3);
      R(g, P.leaf1, 12, 6, 3, 9);
      R(g, P.leaf1, 9, 13, 6, 3);
      R(g, P.leaf0, 6, 2, 1, 26);
    }),
    pine: mk(24, 48, g => {
      R(g, P.trunkD, 10, 40, 4, 8);
      for (let i = 0; i < 3; i++) {
        const y0 = 2 + i * 12;
        for (let r = 0; r < 18; r++) {
          const hw = Math.round(1 + r * (0.5 + 0.06 * i));
          R(g, P.leaf1, 12 - hw, y0 + r, hw * 2, 1);
          R(g, P.leaf0, 12, y0 + r, hw, 1);
        }
      }
    }),
    bush: mk(24, 12, g => {
      disc(g, P.leaf1, 7, 8, 6);
      disc(g, P.leaf1, 16, 7, 7);
      disc(g, P.leaf2, 6, 6, 3);
      disc(g, P.leaf2, 15, 5, 3);
    }),
    rock: mk(20, 14, g => {
      disc(g, P.rockD, 10, 10, 9);
      disc(g, P.rock, 9, 9, 7);
      disc(g, P.rockL, 7, 6, 3);
    }),
    // placas com logos genéricos (as artes com marcas ficaram guardadas em art/marcas/, fora do jogo)
    sign: boardImg(g => {
      // código de barras sobre branco, com cunha vermelha (estilo das pinturas de F1 dos anos 90)
      R(g, P.black, 0, 0, 56, 26);
      R(g, P.white, 1, 1, 54, 24);
      for (let r = 0; r < 24; r++) R(g, P.red, 1, 1 + r, Math.max(0, 14 - Math.floor(r * 0.55)), 1);
      barcode(g, 18, 50, 5, 16, P.black);
    }),
    archS: archImg(t('archStart')),
    archF: archImg(t('archFinish')),
    archCP: archImg(t('checkpoint'), P.purD, P.gold, P.black),
    archNuuvem: archImg('', P.purD, P.gold, P.black, 'luzes', g => { barcode(g, 14, 70, 9, 12, P.gold); barcode(g, 90, 146, 9, 12, P.gold); }),
    archDrive: archImg('FINAL DRIVE', P.bluD, P.white, P.black, 'trelica'),
    signOfertas: boardImg(g => {
      // asa estilizada branca sobre vermelho, com faixas de velocidade
      R(g, P.redD, 0, 0, 56, 26);
      R(g, P.red, 2, 2, 52, 22);
      for (let r = 0; r < 10; r++) R(g, P.white, 14 + r * 2, 6 + r, 26 - r * 2, 1);
      R(g, P.redD, 22, 11, 12, 2);
      for (let k = 0; k < 3; k++) R(g, P.yel, 4, 8 + k * 4, 8 - k * 2, 1);
      R(g, P.white, 6, 19, 44, 1);
    }),
    signGames: boardImg(g => {
      // bandeira quadriculada tremulando e setas
      R(g, P.black, 0, 0, 56, 26);
      R(g, P.bluD, 2, 2, 52, 22);
      R(g, P.rockL, 6, 5, 1, 17);
      for (let cx = 0; cx < 5; cx++) for (let cy = 0; cy < 4; cy++) {
        const wave = cx === 1 || cx === 2 ? -1 : cx === 4 ? 1 : 0;
        R(g, (cx + cy) % 2 ? P.black : P.white, 7 + cx * 3, 6 + cy * 3 + wave, 3, 3);
      }
      chevrons(g, 28, 52, 9, 9, P.yel, 7);
    }),
    signTurbo: boardImg(g => {
      R(g, P.goldD, 0, 0, 56, 26);
      R(g, P.black, 2, 2, 52, 22);
      text(g, 'TURBO', 5, 9, P.gold, 1, null);
      for (let k = 0; k < 3; k++) for (let r = 0; r < 7; r++) {
        const o = r < 4 ? r : 6 - r;
        R(g, P.orange, 36 + k * 5 + o, 9 + r, 2, 1);
      }
    }),
    chevR: chevronImg(1),
    chevL: chevronImg(-1)
  });
  yield;
  out.player = playerParts(0);
  out.playerL = playerParts(-1);
  out.playerR = playerParts(1);
  out.playerLL = playerParts(-3);
  out.playerRR = playerParts(3);
  out.driftL = driftParts(-1);
  out.driftR = driftParts(1);
  out.slices = carSlices(P.carC, P.carCD, P.carCL, true, P.carS, P.carSD);
  out.wheelSlice = wheelSlice();
  out.wheelClassic = wheelSlice(true);
  {
    const m = curModel();
    out.carShadow = m ? modelShadow(m) : null;
    out.brakeLit = m ? modelBrake(m) : null;
  }
  yield;
  out.trafficSlices = [[P.red, P.redD], [P.yel, P.yelD], [P.blu, P.bluD], [P.grn, P.grnD]].map(([a, b]) => carSlices(a, b, mixHex(a, '#ffffff', 0.35), false));
  yield;
  // oponentes da corrida única: 10 pinturas, com aerofólio
  out.rivalSlices = [[P.red, P.redD], [P.yel, P.yelD], [P.blu, P.bluD], [P.grn, P.grnD], [P.orange, mixHex(P.orange, P.black, 0.4)], [P.white, P.rock], [P.rockD, P.dark], [mixHex(P.red, P.white, 0.45), P.red], [P.glass, P.glassD], [P.gold, P.goldD]].map(([a, b]) => carSlices(a, b, mixHex(a, '#ffffff', 0.35), true));
  yield;
  // carro visto de cima, frente para a esquerda (cena do box)
  out.carTop = mk(100, 50, g => {
    const c1 = ST.P_DAY.carC,
      c2 = ST.P_DAY.carCD,
      c3 = ST.P_DAY.carCL,
      bk = '#14121c';
    for (const [x, y] of [[16, 0], [70, 0], [16, 46], [70, 46]]) R(g, bk, x, y, 14, 4);
    R(g, c2, 6, 4, 88, 42);
    R(g, c2, 3, 8, 94, 34);
    R(g, c1, 8, 6, 84, 38);
    R(g, c1, 5, 9, 90, 32);
    R(g, c3, 10, 7, 80, 2);
    R(g, c3, 7, 10, 2, 30);
    R(g, c2, 14, 12, 16, 2);
    R(g, c2, 14, 36, 16, 2);
    R(g, c2, 12, 16, 2, 18);
    R(g, c2, 40, 1, 4, 4);
    R(g, c2, 40, 45, 4, 4);
    R(g, bk, 36, 10, 36, 30);
    R(g, ST.P_DAY.glassD, 36, 10, 8, 30);
    R(g, ST.P_DAY.glass, 38, 13, 2, 24);
    R(g, '#2a2a40', 46, 12, 18, 26);
    R(g, ST.P_DAY.glassD, 66, 12, 6, 26);
    for (let i = 0; i < 4; i++) R(g, bk, 76, 14 + i * 6, 12, 2);
    R(g, c2, 91, 4, 7, 42);
    R(g, c1, 92, 5, 5, 40);
    R(g, ST.P_DAY.tail, 96, 8, 2, 7);
    R(g, ST.P_DAY.tail, 96, 35, 2, 7);
    R(g, '#f0f0f0', 4, 10, 4, 5);
    R(g, '#f0f0f0', 4, 35, 4, 5);
    R(g, ST.P_DAY.goldD, 62, 6, 4, 3);
  });
  out.post = mk(4, 14, g => {
    R(g, P.white, 0, 0, 4, 14);
    R(g, P.rockL, 3, 0, 1, 14);
    R(g, P.rumR, 0, 2, 4, 3);
    R(g, P.black, 0, 13, 4, 1);
  });
  out.cone = mk(10, 12, g => {
    R(g, P.black, 0, 10, 10, 2);
    for (let r = 0; r < 10; r++) {
      const hw = Math.round(1 + r * 0.4);
      R(g, r > 3 && r < 6 ? P.white : P.orange, 5 - hw, r, hw * 2, 1);
    }
  });
  out.lampL = lampImg(-1);
  out.lampR = lampImg(1);
  out.barrier = mk(20, 12, g => {
    R(g, P.rockD, 0, 3, 20, 9);
    R(g, P.rock, 1, 2, 18, 8);
    R(g, P.rockL, 2, 2, 16, 2);
    R(g, P.rockD, 0, 10, 20, 2);
    R(g, P.orange, 8, 5, 4, 2);
  });
  // torre de ponte estaiada: dois pilares com travessas, por cima da pista
  out.pylon = mk(160, 170, g => {
    for (const x of [6, 140]) {
      R(g, P.rockD, x, 0, 14, 170);
      R(g, P.rockL, x + 2, 0, 4, 170);
      R(g, P.white, x, 0, 14, 3);
    }
    for (const y of [10, 60]) {
      R(g, P.rockD, 6, y, 148, 9);
      R(g, P.rockL, 6, y, 148, 2);
    }
    R(g, P.tail, 10, 0, 6, 4);
    R(g, P.tail, 144, 0, 6, 4);
  });
  // carros vistos de lado (passando por cima dos viadutos); [para a direita, para a esquerda]
  out.sideCars = [[P.red, P.redD], [P.yel, P.yelD], [P.blu, P.bluD], [P.grn, P.grnD], [P.white, P.rock], [P.orange, mixHex(P.orange, P.black, 0.4)]].map(([c1, c2]) => {
    const r = mk(28, 11, g => {
      R(g, c2, 1, 4, 26, 4);
      R(g, c1, 2, 3, 24, 4);
      R(g, c1, 8, 0, 11, 4);
      R(g, P.glassD, 9, 1, 4, 3);
      R(g, P.glassD, 14, 1, 4, 3);
      R(g, P.white, 25, 4, 2, 2);
      R(g, P.tail, 1, 4, 1, 2);
      for (const x of [6, 20]) {
        disc(g, P.black, x, 8, 2);
        R(g, P.rock, x, 8, 1, 1);
      }
    });
    const l = mk(28, 11, g => {
      g.translate(28, 0);
      g.scale(-1, 1);
      g.drawImage(r, 0, 0);
    });
    return [r, l];
  });
  yield;
  out.stand0 = standImg(0);
  out.stand1 = standImg(1);
  out.stand = out.stand0;
  // textura da torcida (8 segmentos x 5 pessoas, 7 degraus) para as arquibancadas vistas de perto; 2 quadros para os braços
  out.crowdTex = [0, 1].map(fr => mk(320, 56, g => {
    const shirts = [P.red, P.yel, P.blu, P.grn, P.white, P.orange, P.purL, P.glass, P.gold, P.rumR],
      skin = (c: string) => ST.dark > 0 ? mixHex(c, P.black, ST.dark * 0.55) : c,
      sk = SKINS.map(c => CAP.dyn ? CAP.dyn(() => skin(c)) : skin(c));
    for (let r = 0; r < ST_ROWS; r++) {
      const y = (ST_ROWS - 1 - r) * 8;
      R(g, P.rock, 0, y, 320, 8);
      R(g, P.rockD, 0, y + 7, 320, 1);
      for (let pi = 0; pi < 40; pi++) {
        if (hashN(pi, r) > 0.82) continue;
        const x = pi * 8,
          h = hashN(r, pi),
          skc = sk[Math.floor(h * 4)];
        R(g, shirts[Math.floor(hashN(pi + 7, r) * 10)], x + 2, y + 4, 4, 3);
        R(g, skc, x + 3, y + 2, 2, 2);
        if (h > 0.68 && fr ^ pi & 1) {
          R(g, skc, x + 1, y + 1, 1, 3);
          R(g, skc, x + 6, y + 1, 1, 3);
        }
      }
    }
  }));
  yield;
  out.crowdMip = crowdMips(out.crowdTex);
  yield;
  // faixas de patrocínio (muros das arquibancadas e do box)
  // texto ou logo genérico: '#' = código de barras, '>' = setas
  out.banners = [['#', P.white, P.black], ['FINAL DRIVE', P.black, P.gold], ['>', P.red, P.white], ['#', P.purD, P.gold], ['>', P.blu, P.yel], ['TURBO', P.yel, P.black]].map(([t, bg, fg]) => mk(t.length > 1 ? Math.max(60, textW(t) + 16) : 60, 11, g => {
    const w = g.canvas.width;
    R(g, bg, 0, 0, w, 11);
    R(g, fg, 0, 0, w, 1);
    R(g, fg, 0, 10, w, 1);
    if (t === '#') barcode(g, 6, w - 6, 2, 7, fg);
    else if (t === '>') chevrons(g, 6, w - 4, 2, 7, fg, 6);
    else drawStr(g, t, Math.round(w / 2 - textW(t) / 2), 2, fg, 1);
  }));
  if (SHEET.obj) for (const [, key, x, y, w, h] of SHEET_OBJ) (out as unknown as Record<string, HTMLCanvasElement>)[key] = sheetSprite(SHEET.obj, x, y, w, h, SHEET_GLOW);
}
/** Níveis reduzidos (mipmaps) da torcida, separados na horizontal e na vertical: longe, cada pixel da tela usa a
 *  média da textura e não pisca. */
const MIP_CACHE = new Map<string, HTMLCanvasElement>();
export function crowdMips(tex: HTMLCanvasElement[]): HTMLCanvasElement[][][] {
  // níveis reduzidos (mipmaps) separados na horizontal e na vertical: longe, cada pixel da tela usa a média da textura e não pisca
  // as telas dos níveis são reaproveitadas a cada troca de horário (sem lixo para o coletor)
  const half = (src: HTMLCanvasElement, w: number, h: number, key: string) => {
    let c = MIP_CACHE.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(1, w);
      c.height = Math.max(1, h);
      MIP_CACHE.set(key, c);
    }
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  return tex.map((t, fi) => {
    const lv: HTMLCanvasElement[][] = [];
    for (let u = 0; u < 6; u++) {
      lv[u] = [];
      for (let v = 0; v < 4; v++) lv[u][v] = u === 0 && v === 0 ? t : half(t, 320 >> u, 56 >> v, fi + '-' + u + '-' + v);
    }
    return lv;
  });
}
/** Liga as imagens novas às definições dos objetos (T). */
export function finishSprites() {
  for (const k in T) if (spriteImg(k)) T[k].img = spriteImg(k);
}
/** Monta tudo de uma vez, sem paleta indexada (usado só para conferir a versão indexada). */
export function buildSprites() {
  const g = spriteStages(IMG);
  while (!g.next().done);
  finishSprites();
}
export function init() {
  // [nome na folha, sprite no jogo, x, y, largura, altura]
  // folha de arte editada com marcas (Nuuvem, spawnd, Critical Leap...): guardada em art/marcas/objetos.png e desligada
  // por enquanto. Para voltar: copiar o arquivo para public/sprites/ e ligar USE_BRAND_SHEET.
  if (USE_BRAND_SHEET) {
    const im = new Image();
    im.onload = () => {
      SHEET.obj = im;
      captureSheet();
      setPalette(Object.assign({}, P), ST.dark, ST.warm);
    };
    im.src = 'sprites/objetos.png';
  }
  captureSprites();
  recolorSprites();

  // ================= Pista =================
}
