// Regras da corrida única: dificuldade, elástico, combustível e pneus.
import type { PracticeConfig, RaceConfig } from "../core/types";
import { ST } from "../core/state";
import { SEG } from "../core/config";

// ================= Corrida única: circuito, oponentes e posições =================
// rc = configuração escolhida pelo jogador no menu; gp = estado da corrida em andamento.
/** Dificuldade dos oponentes.
 *  lo–hi: ritmo em reta, em fração da velocidade máxima do jogador (nunca acima de 1: para passar disso, só com nitro ou vácuo).
 *  ckLo–ckHi: habilidade nas curvas sobre o limite calculado (vEnv), que é conservador; ~1,17 equivale a um jogador muito bom (voltas de ~33 s no Nuuvem).
 *  nitro: vontade de usar nitro (1 = usa em toda reta assim que tiver carga). */
export const DIFF: Record<string, { lo: number; hi: number; ckLo: number; ckHi: number; nitro: number }> = {
  facil: {
    lo: 0.86,
    hi: 0.92,
    ckLo: 0.96,
    ckHi: 1.04,
    nitro: 0.35
  },
  medio: {
    lo: 0.91,
    hi: 0.96,
    ckLo: 1.04,
    ckHi: 1.12,
    nitro: 0.65
  },
  dificil: {
    lo: 0.95,
    hi: 1,
    ckLo: 1.1,
    ckHi: 1.17,
    nitro: 1
  }
};
export const CAR_CW = 0.36;
// tamanho do carro para colisões (comprimento no mundo, largura em unidades da pista)
export const ELAS: Record<string, number> = {
  off: 0,
  leve: 0.15,
  medio: 0.35,
  forte: 0.7
};
export const rc: RaceConfig = {
  laps: 3,
  opp: 11,
  diff: 'medio',
  elastic: 'medio',
  fuelOn: true,
  fuelMul: 1,
  tireOn: true,
  tireMul: 1,
  track: 'nuuvem',
  tod: 'day'
};
/** Opções do treino livre (menu próprio). */
export const pc: PracticeConfig = {
  start: 0,
  ghost: true,
  fuelOn: false,
  tireOn: false,
  nitroLap: false
};
export const RIVALS = ['ALVES', 'BRUNO', 'COSTA', 'DUARTE', 'ESTEVES', 'FARIAS', 'GOMES', 'HORTA', 'IKEDA', 'JARDIM', 'KLEIN', 'LIMA', 'MOURA', 'NUNES', 'OTTO', 'PRADO', 'QUEIROZ', 'RIBAS', 'SALLES'];
export function fuelActive() {
  return ST.mode === 'test' ? ST.cfg.fuelOn : ST.mode === 'gp' ? ST.gp && ST.gp.practice ? pc.fuelOn : rc.fuelOn : false;
}
export function tireActive() {
  return ST.mode === 'test' ? ST.cfg.fuelOn && ST.cfg.tireOn : ST.mode === 'gp' ? ST.gp && ST.gp.practice ? pc.tireOn : rc.tireOn : false;
}
export function fuelDurNow() {
  return ST.mode === 'gp' && !(ST.gp && ST.gp.practice) ? ST.phys.fuelDur / rc.fuelMul : ST.phys.fuelDur;
}
export function tireDurNow() {
  return ST.mode === 'gp' && !(ST.gp && ST.gp.practice) ? ST.phys.tireDur / rc.tireMul : ST.phys.tireDur;
}
export function gripOf(t: number) {
  const w = 1 - t;
  return 1 - ST.phys.tireLoss * (0.55 * w + 0.45 * w * w * w);
}

// ---------- circuito desenhado a partir de uma planta ----------
// A pista é um polígono fechado visto de cima. Cada vértice [x, y, raio, altura] vira uma curva circular (raio em segmentos)
// que concorda as duas retas; a curvatura de cada segmento sai do quanto a direção muda nele. Como o polígono é fechado,
// a pista sempre fecha e o mapa corresponde exatamente ao que se dirige. y cresce "para baixo" no mapa; virar à direita = curva positiva.
export function init() {
  ST.CAR_LEN = SEG * 1.0;
  ST.gp = null;
  ST.vEnv = [];
  ST.gpLine = [];
  ST.vStr = [];
}
