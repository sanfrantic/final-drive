// Paleta SNES, cores da pista e horários (dia, entardecer, noite e ciclo).
import type { Biome, Palette, SegColor, TimeOfDay } from "../core/types";
import { rc } from "../race/rules";
import { CP_LEN, TOD_CPS } from "../modes/endless";
import { SEG } from "../core/config";
import { ST } from "../core/state";
import { clamp } from "../core/util";
import { buildBG } from "./background";
import { IMG } from "./sprites";
import { recolorSprites } from "./indexed";

// ================= Paleta provisória =================
export const P: Palette = {
  // céu quase liso (guia de estilo): o tom de cima domina; só perto do horizonte clareia e perde saturação
  sky0: '#4f80cc',
  sky1: '#5688d0',
  sky2: '#6494d4',
  sky3: '#7aa6da',
  sky4: '#96badf',
  cloud: '#f2f4f8',
  cloudS: '#9eb4d6',
  mtn: '#5a6cb0',
  mtnL: '#7a8cc8',
  snow: '#e8f0ff',
  hill: '#2c7c3a',
  hillL: '#3c9a48',
  grassL: '#4fb446',
  grassD: '#45a23e',
  roadL: '#6c6c78',
  roadD: '#62626e',
  rumW: '#f0f0f0',
  rumR: '#d83838',
  // zebras da pista (P132): separadas de rumW/rumR, que também colorem a interface; cada ambiente pode trocar
  curbW: '#f0f0f0',
  curbR: '#d83838',
  lane: '#f0f0f0',
  trunk: '#7a4a2a',
  trunkD: '#55331c',
  leaf0: '#1f6a2c',
  leaf1: '#2f8a38',
  leaf2: '#4caa44',
  leaf3: '#7ccc58',
  rock: '#8c8c96',
  rockD: '#5c5c68',
  rockL: '#b4b4bc',
  black: '#101018',
  dark: '#26263a',
  white: '#f0f0f0',
  red: '#e03030',
  redD: '#9c1c28',
  yel: '#f8c030',
  yelD: '#b88018',
  blu: '#3058d0',
  bluD: '#1c3490',
  grn: '#30b070',
  grnD: '#1c7448',
  pur: '#7a3cc8',
  purL: '#a46cf0',
  purD: '#4c2084',
  carC: '#7a3cc8',
  carCL: '#a46cf0',
  carCD: '#4c2084',
  carS: '#34344a',
  carSD: '#16161f',
  water: '#2c78d0',
  waterD: '#2466bc',
  foam: '#d8f0ff',
  gravel: '#c8b48c',
  gravelD: '#b4a078',
  glass: '#86d4f4',
  glassD: '#4c9cc8',
  tail: '#ff5a3c',
  tailL: '#ffc8b4',
  gold: '#f8d838',
  goldD: '#c08c18',
  fog: '#acd2fc',
  orange: '#f87818',
  lamp: '#c8c8bc'
};
/** Chão de areia (praia, deserto) e de terra (cânion): mesmas cores de pista, outro chão. Acompanham o horário. */
export const BCOL: Record<Biome, Record<'LIGHT' | 'DARK', SegColor>> = {
  sand: { LIGHT: {} as SegColor, DARK: {} as SegColor },
  dirt: { LIGHT: {} as SegColor, DARK: {} as SegColor }
};
/** sombra (viaduto, galeria, túnel de árvores) sobre areia e terra: o chão continua do bioma, só mais escuro */
export const SHBCOL: Record<Biome, Record<'LIGHT' | 'DARK', SegColor>> = {
  sand: { LIGHT: {} as SegColor, DARK: {} as SegColor },
  dirt: { LIGHT: {} as SegColor, DARK: {} as SegColor }
};
export const SHCOL: Record<'LIGHT' | 'DARK', SegColor> = {
  LIGHT: {} as SegColor,
  DARK: {} as SegColor
};
export const SKY: Record<string, Palette> = {
  night: {
    sky0: '#0a0e2c',
    sky1: '#0c1030',
    sky2: '#0f1436',
    sky3: '#141a40',
    sky4: '#1c234c',
    cloud: '#283050',
    cloudS: '#141a38',
    mtn: '#121830',
    mtnL: '#1a2240',
    snow: '#38405e',
    fog: '#090b1c'
  },
  dusk: {
    sky0: '#46487e',
    sky1: '#4e4c84',
    sky2: '#6a5688',
    sky3: '#b0707a',
    sky4: '#de946c',
    cloud: '#f4b48c',
    cloudS: '#6c5a86',
    mtn: '#4a3664',
    mtnL: '#6a4676',
    snow: '#f0c4b4',
    fog: '#e8a070'
  }
};
// cores que brilham ou refletem à noite (lanternas, itens, placas, balizas, faixas)
export const GLOW: Record<string, Record<string, number>> = {
  night: {
    tail: 1,
    tailL: 1,
    lamp: 1,
    gold: 0.95,
    goldD: 0.85,
    yel: 0.8,
    yelD: 0.7,
    white: 0.62,
    lane: 0.55,
    rumW: 0.45,
    curbW: 0.45,
    orange: 0.7
  },
  dusk: {
    tail: 1,
    tailL: 1,
    lamp: 1,
    gold: 1
  }
};
export const NIGHT_LAMP = '#fff2b8';
export function hx(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [n >> 16, n >> 8 & 255, n & 255];
}
// cores geradas já saem na grade de 15 bits do SNES (5 bits por canal): dispensa converter a tela inteira a cada quadro
export function toHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map(v => {
    v = Math.max(0, Math.min(255, Math.round(v)));
    if (ST.cfg.color !== 'free') v = v & 0xF8 | v >> 5;
    return v.toString(16).padStart(2, '0');
  }).join('');
}
export const snapHex = <T,>(c: T): T | string => typeof c === 'string' && c[0] === '#' && c.length === 7 ? toHex(...hx(c)) : c;
export function shade(c: string, mode: string, k: string) {
  const [r, g, b] = hx(c);
  if (mode === 'night') {
    const f = GLOW.night[k];
    if (f !== undefined) return toHex(r * f + (1 - f) * r * 0.3, g * f + (1 - f) * g * 0.32, b * f + (1 - f) * (b * 0.45 + 20));
    return toHex(r * 0.26 + 6, g * 0.3 + 8, b * 0.42 + 22);
  }
  if (mode === 'dusk') {
    if (GLOW.dusk[k] !== undefined) return c;
    return toHex(r * 0.9 + 18, g * 0.7 + 6, b * 0.62 + 14);
  }
  return c;
}
// pontos de luz dos postes: 3 níveis de intensidade (gradiente em faixas), calculados a partir da paleta atual
export const COL_LIT: Record<number, Record<'LIGHT' | 'DARK', SegColor>> = {
  1: {
    LIGHT: {} as SegColor,
    DARK: {} as SegColor
  },
  2: {
    LIGHT: {} as SegColor,
    DARK: {} as SegColor
  },
  3: {
    LIGHT: {} as SegColor,
    DARK: {} as SegColor
  }
};
/** Captura dos sprites em paleta indexada (render/indexed.ts): enquanto ligada, misturas de cores viram slots. */
export const CAP: { mix: ((a: string, b: string, t: number) => string) | null; dyn: ((f: () => string) => string) | null } = { mix: null, dyn: null };
export function mixHex(a: string, b: string, t: number) {
  if (CAP.mix) return CAP.mix(a, b, t);
  const A = hx(a),
    B = hx(b);
  return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function litCols() {
  for (const lv of [1, 2, 3]) {
    const f = 0.16 * lv,
      L = (cur: string, day: string) => {
        const [r, g, b] = hx(mixHex(cur, day, f));
        return toHex(r + 5 * lv, g + 4 * lv, b);
      };
    Object.assign(COL_LIT[lv].LIGHT, {
      road: L(P.roadL, ST.P_DAY.roadL),
      grass: L(P.grassL, ST.P_DAY.grassL),
      rumble: L(P.curbW, ST.P_DAY.curbW),
      lane: L(P.lane, ST.P_DAY.lane)
    });
    Object.assign(COL_LIT[lv].DARK, {
      road: L(P.roadD, ST.P_DAY.roadD),
      grass: L(P.grassD, ST.P_DAY.grassD),
      rumble: L(P.curbR, ST.P_DAY.curbR),
      lane: null
    });
  }
}
/** ajustes de entardecer e noite do ambiente da pista em uso (render/ambient.ts); substituem SKY e a fórmula */
export const AMB_OV: { dusk: Palette; night: Palette } = { dusk: {}, night: {} };
export function palFor(mode: string): Palette {
  const o: Palette = {}, ov = (AMB_OV as Record<string, Palette>)[mode] || {};
  for (const k in ST.P_DAY) o[k] = ov[k] || SKY[mode] && SKY[mode][k] || shade(ST.P_DAY[k], mode, k);
  if (mode === 'night') o.lamp = NIGHT_LAMP;
  return o;
}
/** conta as trocas de paleta (withUI não devolve a paleta antiga se o jogo trocou de paleta no meio do desenho) */
export const PALGEN = { n: 0 };
function applyColors(pal: Palette, d: number, w: number) {
  PALGEN.n++;
  ST.dark = d;
  ST.warm = w;
  for (const k in pal) P[k] = snapHex(pal[k]);
  {
    const sh = (c: string) => mixHex(c, '#000000', 0.38);
    Object.assign(SHCOL.LIGHT, {
      road: sh(P.roadL),
      grass: sh(P.grassL),
      rumble: sh(P.curbW),
      lane: sh(P.lane)
    });
    Object.assign(SHCOL.DARK, {
      road: sh(P.roadD),
      grass: sh(P.grassD),
      rumble: sh(P.curbR),
      lane: null
    });
  }
  Object.assign(ST.COL.LIGHT, {
    road: P.roadL,
    grass: P.grassL,
    rumble: P.curbW,
    lane: P.lane
  });
  Object.assign(ST.COL.DARK, {
    road: P.roadD,
    grass: P.grassD,
    rumble: P.curbR
  });
  Object.assign(ST.COL.CHECK, {
    grass: P.grassL,
    rumble: P.curbW
  });
  for (const [b, g1, g2] of [['sand', P.gravel, P.gravelD], ['dirt', mixHex(P.rockD, P.gravelD, 0.5), mixHex(P.rockD, P.gravelD, 0.25)]] as [Biome, string, string][]) {
    Object.assign(BCOL[b].LIGHT, { road: P.roadL, grass: g1, rumble: P.curbW, lane: P.lane });
    Object.assign(BCOL[b].DARK, { road: P.roadD, grass: g2, rumble: P.curbR, lane: null });
    const sh = (c: string) => mixHex(c, '#000000', 0.38);
    Object.assign(SHBCOL[b].LIGHT, { road: sh(P.roadL), grass: sh(g1), rumble: sh(P.curbW), lane: sh(P.lane) });
    Object.assign(SHBCOL[b].DARK, { road: sh(P.roadD), grass: sh(g2), rumble: sh(P.curbR), lane: null });
  }
  litCols();
}
function afterSprites() {
  if (typeof buildBG === 'function' && ST.W) buildBG();
  const ci = [IMG.carR, IMG.carY, IMG.carB, IMG.carG];
  for (const c of ST.cars) c.img = ci[c.ci || 0];
}
/** Troca de paleta. Com os sprites em paleta indexada, é só refazer a tabela de cores (poucos ms, sem redesenhar). */
export function setPalette(pal: Palette, d: number, w: number) {
  applyColors(pal, d, w);
  recolorSprites();
  afterSprites();
}
/** Mantido para compatibilidade: a troca em etapas não é mais necessária. */
export const setPaletteStaged = setPalette;
export function paletteStep() {}
export const TOD_PATHS: Partial<Record<TimeOfDay, ('day' | 'dusk' | 'night')[]>> = {
  cycle: ['day', 'dusk', 'night'],
  day2dusk: ['day', 'dusk'],
  dusk2night: ['dusk', 'night'],
  night2day: ['night', 'dusk', 'day'],
  // modo infinito: dia → entardecer → noite → amanhecer → dia a cada TOD_CPS checkpoints, e recomeça
  endless: ['day', 'day', 'dusk', 'night', 'dusk', 'day']
};
// escurecimento (d) e tom quente (w) de cada paleta
const TOD_DW = { day: [0, 0], dusk: [0.3, 1], night: [1, 0] };
export function applyTOD(mode: TimeOfDay) {
  ST.tod = mode;
  ST.todStep = -1;
  ST.cycDist = 0;
  if (TOD_PATHS[mode]) {
    updateCycle(true);
    return;
  }
  setPalette(ST.PAL[mode], mode === 'night' ? 1 : mode === 'dusk' ? 0.3 : 0, mode === 'dusk' ? 1 : 0);
}
// horário que muda ao longo do percurso, em 24 passos de paleta por trecho (como nos jogos 16-bit).
// Na corrida única o percurso é a corrida inteira (todas as voltas); nos outros modos, uma volta ou o trecho A→B.
export const CYCLE_STEPS = 24;
/** No infinito cada trecho do caminho de cores dura vários checkpoints: passos menores deixam a mudança contínua. */
export const ENDLESS_STEPS = 48;
export function updateCycle(force?: boolean) {
  const path = TOD_PATHS[ST.tod];
  if (!path) return;
  const L = ST.trackLength,
    prog = ST.mode === 'endless' ? Math.max(0, ST.pos) / (CP_LEN * SEG * TOD_CPS) % 1 : ST.mode === 'gp' && ST.gp && !ST.gp.practice ? clamp(ST.gp.prog / (rc.laps * L), 0, 1) : ST.loop ? clamp(ST.cycDist / L, 0, 1) : clamp((ST.pos + ST.PLAYER_Z) / ST.finishZ, 0, 1),
    t = ST.mode === 'endless' ? prog : clamp((prog - 0.08) / 0.84, 0, 1),
    n = path.length - 1,
    steps = ST.mode === 'endless' ? ENDLESS_STEPS : CYCLE_STEPS,
    step = Math.round(t * steps * n);
  if (step === ST.todStep && !force) return;
  ST.todStep = step;
  const x = step / steps,
    i = Math.min(n - 1, Math.floor(x)),
    u = x - i,
    a = path[i],
    b = path[i + 1],
    pal: Palette = {};
  for (const k in ST.P_DAY) pal[k] = mixHex(ST.PAL[a][k], ST.PAL[b][k], u);
  (force ? setPalette : setPaletteStaged)(pal, TOD_DW[a][0] + (TOD_DW[b][0] - TOD_DW[a][0]) * u, TOD_DW[a][1] + (TOD_DW[b][1] - TOD_DW[a][1]) * u);
}

// ================= Fonte bitmap 5x7 =================
export function init() {
  ST.COL = {
    LIGHT: {
      road: P.roadL,
      grass: P.grassL,
      rumble: P.curbW,
      lane: P.lane
    },
    DARK: {
      road: P.roadD,
      grass: P.grassD,
      rumble: P.curbR,
      lane: null
    },
    CHECK: {
      road: null,
      grass: P.grassL,
      rumble: P.curbW,
      lane: null,
      check: true
    }
  };
  // sombra sob viadutos
  // ---------- Horário: dia / entardecer / noite (troca de paleta, como nos jogos 16-bit) ----------
  ST.P_DAY = Object.assign({}, P);
  ST.tod = 'day';
  ST.dark = 0;
  ST.warm = 0;
  ST.todStep = -1;
  ST.cycDist = 0;
  ST.PAL = {
    day: Object.assign({}, ST.P_DAY),
    dusk: palFor('dusk'),
    night: palFor('night')
  };
}
