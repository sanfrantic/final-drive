// Ambientes por pista (P131, pedido do Victor): cada circuito tem a sua paleta de dia (céu, nuvens, névoa, montanhas,
// morros, vegetação, chão), ajustes opcionais de entardecer e noite, o tipo de céu (nuvens) e o horário padrão.
// Entardecer e noite continuam saindo da paleta de dia pela fórmula de render/palette.ts (shade + SKY); o que estiver
// em `dusk` / `night` aqui substitui o resultado da fórmula. O jogador pode correr em qualquer horário em qualquer pista;
// o horário padrão vem marcado ao trocar de circuito (e será o da campanha).
// Ficam de fora: cores do carro do jogador (perfil) e da interface (HUD, menus).
import type { Palette, TimeOfDay } from "../core/types";
import { ST } from "../core/state";
import { AMB_OV, palFor, applyTOD } from "./palette";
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
}
/** chaves que o ambiente pode mudar (mundo); carro do jogador e interface ficam de fora */
const WORLD_KEYS = new Set(['sky0', 'sky1', 'sky2', 'sky3', 'sky4', 'fog', 'cloud', 'cloudS', 'mtn', 'mtnL', 'snow', 'hill', 'hillL',
  'grassL', 'grassD', 'roadL', 'roadD', 'rumW', 'rumR', 'lane', 'gravel', 'gravelD', 'water', 'waterD', 'foam',
  'trunk', 'trunkD', 'leaf0', 'leaf1', 'leaf2', 'leaf3', 'rock', 'rockD', 'rockL', 'lamp']);
const CLOUDS_STD: CloudCfg = { big: 3, small: 4, cirrus: 2, bigW: [24, 16], bigH: [8, 4] };

export const AMBIENTS: Record<string, Ambient> = {
  // pista de testes, infinito e menus: a paleta base de sempre
  neutral: { defaultTod: 'day', horizon: 'alpes', day: {}, clouds: CLOUDS_STD },
  // Victory Bay (baía tropical): céu saturado que clareia num branco-turquesa sobre o mar, cúmulos altos e numerosos,
  // verdes quentes, areia clara e água turquesa. Entardecer rosado e alaranjado sobre a água; noite azul-marinho com o
  // horizonte um pouco mais quente (luz da cidade).
  nuuvem: {
    defaultTod: 'day',
    horizon: 'baia',
    day: {
      sky0: '#3c86d8', sky1: '#4890da', sky2: '#5aa0de', sky3: '#7ab8e2', sky4: '#a6d2e6',
      fog: '#b4dcf0', cloud: '#f8f8f4', cloudS: '#a8bed8',
      mtn: '#5a7cb4', mtnL: '#7a9cc8',
      hill: '#2a8040', hillL: '#3aa04c',
      grassL: '#58bc48', grassD: '#4eaa40',
      leaf0: '#1c7030', leaf1: '#2c903a', leaf2: '#4cb048', leaf3: '#80d05c',
      water: '#2888d0', waterD: '#1f74bc', foam: '#e0f6ff',
      gravel: '#d8c498', gravelD: '#c4b084'
    },
    dusk: {
      sky0: '#3e4a8a', sky1: '#5a5090', sky2: '#8a5c90', sky3: '#d0748a', sky4: '#f4a070',
      cloud: '#ffc09a', cloudS: '#7a5a8e', fog: '#f0a880', mtn: '#4c3a6c', mtnL: '#6e4a7c'
    },
    night: {
      sky0: '#0a1232', sky1: '#0c1638', sky2: '#101c40', sky3: '#18244a', sky4: '#283052',
      cloud: '#2c3454', cloudS: '#141a38', fog: '#0c1024', mtn: '#121a32', mtnL: '#1a2442'
    },
    clouds: { big: 4, small: 6, cirrus: 0, bigW: [28, 18], bigH: [10, 6] }
  },
  // Oito (montanha, Alpes): ar seco e limpo, céu azul fundo que clareia pouco, quase sem cúmulos e com cirros, verdes
  // mais frios e escuros, pedra azulada. Horário padrão: entardecer, com o céu lilás e o horizonte laranja atrás das
  // montanhas; noite fria e escura, com a neve um pouco mais visível.
  oito: {
    defaultTod: 'dusk',
    horizon: 'alpes',
    day: {
      sky0: '#2f62b4', sky1: '#3a6ec0', sky2: '#4a80c8', sky3: '#6898d0', sky4: '#a8c0dc',
      fog: '#b8cce4', cloud: '#eef2f8', cloudS: '#9aaccc',
      mtn: '#4e5ea0', mtnL: '#7484bc', snow: '#f0f6ff',
      hill: '#26703a', hillL: '#348a44',
      grassL: '#48a646', grassD: '#3f963e',
      leaf0: '#1a5c2c', leaf1: '#287a36', leaf2: '#3e9a44', leaf3: '#6cbc58',
      rock: '#888c9c', rockD: '#585c6c', rockL: '#b0b4c4'
    },
    dusk: {
      sky0: '#3a3c78', sky1: '#4a4282', sky2: '#704e8a', sky3: '#b06a86', sky4: '#e89a78',
      cloud: '#f8b896', cloudS: '#5e4c82', fog: '#d8a08c', mtn: '#3e3060', mtnL: '#5e4272', snow: '#f4c8c0'
    },
    night: {
      sky0: '#060a24', sky1: '#080e2a', sky2: '#0b1230', sky3: '#101838', sky4: '#162046',
      snow: '#4a5274', fog: '#070a1a'
    },
    clouds: { big: 1, small: 2, cirrus: 5, bigW: [20, 10], bigH: [6, 3] }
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
