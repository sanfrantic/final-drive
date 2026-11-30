// Regras da corrida única: dificuldade, elástico, combustível e pneus.
import type { PracticeConfig, RaceConfig } from "../core/types";
import { ST } from "../core/state";
import { SEG } from "../core/config";
import { T } from "../core/tuning";

// ================= Corrida única: circuito, oponentes e posições =================
// rc = configuração escolhida pelo jogador no menu; gp = estado da corrida em andamento.
/** Dificuldade dos oponentes (valores em src/data/tuning.json > dificuldade).
 *  lo–hi: ritmo em reta, em fração da velocidade máxima do jogador (nunca acima de 1: para passar disso, só com nitro ou vácuo).
 *  ckLo–ckHi: habilidade nas curvas sobre o limite calculado (vEnv), que é conservador; ~1,17 equivale a um jogador muito bom.
 *  nitro: vontade de usar nitro (1 = usa em toda reta assim que tiver carga). */
export function diffOf(k: string): { lo: number; hi: number; ckLo: number; ckHi: number; nitro: number } {
  const d = (T.dificuldade as Record<string, { ritmoMin: number; ritmoMax: number; curvaMin: number; curvaMax: number; nitro: number }>)[k] || T.dificuldade.medio;
  return { lo: d.ritmoMin, hi: d.ritmoMax, ckLo: d.curvaMin, ckHi: d.curvaMax, nitro: d.nitro };
}
export const CAR_CW = 0.36;
// tamanho do carro para colisões (comprimento no mundo, largura em unidades da pista)
/** força do elástico de cada opção do menu (tuning.json > elastico.niveis) */
export const elasOf = (k: string) => k === 'off' ? 0 : (T.elastico.niveis as Record<string, number>)[k] || 0;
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
  tod: 'day',
  quali: true
};
/** Opções do treino livre (menu próprio). */
export const pc: PracticeConfig = {
  start: 0,
  ghost: true,
  fuelOn: false,
  tireOn: false,
  nitroLap: false
};
/** Nomes padrão dos adversários (nome e sobrenome). */
export const RIVALS = ['MARCOS ALVES', 'LUCAS BRUNO', 'RENATA COSTA', 'PAULO DUARTE', 'HELENA ESTEVES', 'DIEGO FARIAS', 'CARLA GOMES', 'TIAGO HORTA', 'KENJI IKEDA', 'JULIA JARDIM', 'ERIK KLEIN', 'SOFIA LIMA', 'ANDRE MOURA', 'LARA NUNES', 'HANS OTTO', 'FELIPE PRADO', 'BEATRIZ QUEIROZ', 'RUI RIBAS', 'NINA SALLES'];
/** Nomes padrão antigos (só sobrenome, até o P98): perfis salvos com eles passam para os nomes completos. */
export const RIVALS_OLD = ['ALVES', 'BRUNO', 'COSTA', 'DUARTE', 'ESTEVES', 'FARIAS', 'GOMES', 'HORTA', 'IKEDA', 'JARDIM', 'KLEIN', 'LIMA', 'MOURA', 'NUNES', 'OTTO', 'PRADO', 'QUEIROZ', 'RIBAS', 'SALLES'];
export function fuelActive() {
  return ST.mode === 'test' ? ST.cfg.fuelOn : ST.mode === 'gp' ? ST.gp && ST.gp.practice ? !ST.gp.quali && pc.fuelOn : rc.fuelOn : false;
}
export function tireActive() {
  return ST.mode === 'test' ? ST.cfg.fuelOn && ST.cfg.tireOn : ST.mode === 'gp' ? ST.gp && ST.gp.practice ? !ST.gp.quali && pc.tireOn : rc.tireOn : false;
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
