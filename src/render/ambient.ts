// Ambientes por pista (P131, pedido do Victor): cada circuito tem a sua paleta de dia (céu, nuvens, névoa, montanhas,
// morros, vegetação, chão), ajustes opcionais de entardecer e noite, o tipo de céu (nuvens) e o horário padrão.
// Entardecer e noite continuam saindo da paleta de dia pela fórmula de render/palette.ts (shade + SKY); o que estiver
// em `dusk` / `night` aqui substitui o resultado da fórmula. O jogador pode correr em qualquer horário em qualquer pista;
// o horário padrão vem marcado ao trocar de circuito (e será o da campanha).
// Ficam de fora: cores do carro do jogador (perfil) e da interface (HUD, menus).
import type { Palette, TimeOfDay } from "../core/types";
import { ST } from "../core/state";
import { AMB_OV, P, PALGEN, palFor, applyTOD, snapHex } from "./palette";
import type { HorizonId } from "./horizons";

export interface CloudCfg {
  /** nuvens grandes no alto, nuvens pequenas perto do horizonte, cirros */
  big: number; small: number; cirrus: number;
  /** largura (px) e altura das grandes: [mínimo, variação] */
  bigW: [number, number]; bigH: [number, number];
}
export interface Ambient {
  defaultTod: TimeOfDay;
  horizon: HorizonId;
  day: Palette;
  dusk?: Palette;
  night?: Palette;
  clouds: CloudCfg;
  /** névoa própria da pista (P132): multiplica a densidade e fica ligada mesmo com a opção NÉVOA desligada */
  haze?: number;
}
/** chaves que o ambiente pode mudar (mundo); carro do jogador e interface ficam de fora */
const WORLD_KEYS = new Set(['sky0', 'sky1', 'sky2', 'sky3', 'sky4', 'fog', 'cloud', 'cloudS', 'mtn', 'mtnL', 'snow', 'hill', 'hillL',
  'grassL', 'grassD', 'roadL', 'roadD', 'curbW', 'curbR', 'lane', 'gravel', 'gravelD', 'water', 'waterD', 'foam',
  'trunk', 'trunkD', 'leaf0', 'leaf1', 'leaf2', 'leaf3', 'rock', 'rockD', 'rockL', 'lamp']);
const CLOUDS_STD: CloudCfg = { big: 3, small: 4, cirrus: 2, bigW: [24, 16], bigH: [8, 4] };

export const AMBIENTS: Record<string, Ambient> = {
  // pista de testes, infinito e menus: a paleta base de sempre
  neutral: { defaultTod: 'day', horizon: 'alpes', day: {}, clouds: CLOUDS_STD },
  // Victory Bay (baía tropical, P132 mais carregado): céu azul forte que clareia num branco-turquesa sobre o mar,
  // cúmulos altos e numerosos, ar limpo (sem névoa), verdes quentes puxando ao amarelo, areia clara, água turquesa,
  // asfalto claro e quente (desbotado pelo sol) e zebras azuis e brancas. Entardecer rosado e alaranjado sobre a água;
  // noite azul-marinho com o horizonte um pouco mais quente (luz da cidade).
  nuuvem: {
    defaultTod: 'day',
    horizon: 'baia',
    day: {
      sky0: '#2a76d8', sky1: '#3684dc', sky2: '#4a98e0', sky3: '#72b6e6', sky4: '#aadcea',
      fog: '#bce6f0', cloud: '#fcfcf6', cloudS: '#a4bcd8',
      mtn: '#4e86b8', mtnL: '#74a6cc',
      hill: '#3c8c34', hillL: '#5aaa40',
      grassL: '#80c83c', grassD: '#70b634',
      leaf0: '#1e6a24', leaf1: '#3a8e30', leaf2: '#64b43c', leaf3: '#a4dc58',
      trunk: '#94683c', trunkD: '#644224',
      roadL: '#86828a', roadD: '#7a767e', curbW: '#f8f8f0', curbR: '#2a62d8', lane: '#f8f8f0',
      water: '#1ea2d4', waterD: '#168ac0', foam: '#e8faff',
      gravel: '#ecd8a2', gravelD: '#dac48c'
    },
    dusk: {
      sky0: '#3e4a8a', sky1: '#5a5090', sky2: '#8a5c90', sky3: '#d8748a', sky4: '#fca870',
      cloud: '#ffc49a', cloudS: '#7a5a8e', fog: '#f4ac80', mtn: '#4c3a6c', mtnL: '#6e4a7c',
      water: '#c07c8c', waterD: '#9c6484', foam: '#ffe0c0'
    },
    night: {
      sky0: '#0a1232', sky1: '#0c1638', sky2: '#101c40', sky3: '#1a2650', sky4: '#30345a',
      cloud: '#2c3454', cloudS: '#141a38', fog: '#0c1024', mtn: '#121a32', mtnL: '#1a2442'
    },
    clouds: { big: 5, small: 7, cirrus: 0, bigW: [30, 20], bigH: [10, 7] }
  },
  // Oito (montanha, Alpes, P132 mais carregado): ar frio com névoa azulada sempre presente, céu azul fundo que clareia
  // pouco, quase sem cúmulos e com cirros, verdes frios e escuros de pinheiro, pedra azulada, asfalto escuro e frio e
  // zebras pretas e brancas. Horário padrão: entardecer, com o céu lilás e o horizonte laranja atrás das montanhas;
  // noite fria e escura, com a neve um pouco mais visível.
  oito: {
    defaultTod: 'dusk',
    horizon: 'alpes',
    haze: 1.8,
    day: {
      sky0: '#2858aa', sky1: '#3264b4', sky2: '#4276c0', sky3: '#6490c8', sky4: '#a4b8d4',
      fog: '#a8bcd8', cloud: '#eef2f8', cloudS: '#94a6c6',
      mtn: '#4a5898', mtnL: '#7080b8', snow: '#f0f6ff',
      hill: '#1e5a40', hillL: '#2a704c',
      grassL: '#3a9058', grassD: '#32804e',
      leaf0: '#103a2c', leaf1: '#1a5436', leaf2: '#2c7046', leaf3: '#50945e',
      trunk: '#5c3c2c', trunkD: '#3a241a',
      roadL: '#5a5e6e', roadD: '#505464', curbW: '#eceef4', curbR: '#22222c', lane: '#e8ecf4',
      rock: '#7e8698', rockD: '#4e5668', rockL: '#a8b0c4',
      gravel: '#9a9ca4', gravelD: '#86888e'
    },
    dusk: {
      sky0: '#3a3c78', sky1: '#4a4282', sky2: '#704e8a', sky3: '#b06a86', sky4: '#e89a78',
      cloud: '#f8b896', cloudS: '#5e4c82', fog: '#c0909a', mtn: '#3e3060', mtnL: '#5e4272', snow: '#f4c8c0'
    },
    night: {
      sky0: '#060a24', sky1: '#080e2a', sky2: '#0b1230', sky3: '#101838', sky4: '#162046',
      snow: '#4a5274', fog: '#0a0e22'
    },
    clouds: { big: 1, small: 2, cirrus: 6, bigW: [20, 10], bigH: [6, 3] }
  }
};

let BASE: Palette | null = null;
let cur = 'neutral';
export const ambientId = () => cur;
export const ambient = (): Ambient => AMBIENTS[cur] || AMBIENTS.neutral;
/** ambiente de um circuito (circuitos sem ambiente próprio usam o neutro) */
export const ambientOf = (track: string): Ambient => AMBIENTS[track] || AMBIENTS.neutral;
export const defaultTodOf = (track: string): TimeOfDay => ambientOf(track).defaultTod;
const pick = (p: Palette | undefined) => {
  const o: Palette = {};
  for (const k in p || {}) if (WORLD_KEYS.has(k)) o[k] = p![k];
  return o;
};
/**
 * Troca o ambiente (paleta de dia, ajustes de entardecer e noite, nuvens). Não aplica o horário: chamar applyTOD
 * depois (ou passar `tod`). As cores do carro do jogador (perfil) são mantidas.
 */
export function applyAmbient(id: string, tod?: TimeOfDay) {
  if (!ST.P_DAY) return;
  if (!BASE) BASE = Object.assign({}, ST.P_DAY);
  const a = AMBIENTS[id] || AMBIENTS.neutral, day: Palette = Object.assign({}, BASE);
  for (const k in ST.P_DAY) if (!WORLD_KEYS.has(k)) day[k] = ST.P_DAY[k]; // carro do jogador e interface como estão
  Object.assign(day, pick(a.day));
  cur = AMBIENTS[id] ? id : 'neutral';
  ST.P_DAY = day;
  AMB_OV.dusk = pick(a.dusk);
  AMB_OV.night = pick(a.night);
  ST.PAL = { day: Object.assign({}, day), dusk: palFor('dusk'), night: palFor('night') };
  if (tod) applyTOD(tod);
}

/**
 * Paleta da interface (P133, pedido do Victor): HUD, pausa, resultados, menus e telas desenhadas por cima do jogo usam
 * sempre as cores de dia do ambiente neutro, sem o horário nem as cores da pista. Só as cores do carro do jogador
 * (perfil) acompanham o que está escolhido.
 */
export function uiPalette(): Palette {
  const day = ST.P_DAY, base = BASE || day, o: Palette = {};
  for (const k in day) o[k] = snapHex(WORLD_KEYS.has(k) ? base[k] : day[k]) as string;
  return o;
}
/** desenha `fn` com a paleta da interface no lugar de P e devolve a paleta do jogo no fim */
export function withUI(fn: () => void) {
  if (!ST.P_DAY) { fn(); return; }
  const keep = Object.assign({}, P), gen = PALGEN.n;
  Object.assign(P, uiPalette());
  // se o desenho trocou a paleta do jogo (ex.: a transição de persianas começa uma corrida), P já é a nova paleta
  try { fn(); } finally { if (PALGEN.n === gen) Object.assign(P, keep); }
}
