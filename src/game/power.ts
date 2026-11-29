// Motor, gravidade e peso (valores em src/data/tuning.json > potencia, gravidade, peso).
// Usado pelo jogador (game/physics.ts), pelos oponentes (race/ai.ts) e pela conta do 0–100 da tela de acerto.
import type { Segment } from "../core/types";
import { KMH_BASE, SEG } from "../core/config";
import { ST } from "../core/state";
import { T } from "../core/tuning";

/** Força do motor na velocidade 'sp' (0 = parado, 1 = máxima), pela curva de pontos [velocidade, força]. */
export function powerAt(sp: number) {
  const pts = T.potencia.pontos;
  if (sp <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (sp <= pts[i][0]) {
      const [a, fa] = pts[i - 1], [b, fb] = pts[i];
      return fa + (fb - fa) * (sp - a) / Math.max(1e-6, b - a);
    }
  }
  return pts[pts.length - 1][1];
}
/** Efeitos do peso (multiplicadores; 1 = sem efeito). Todos os carros pesam o mesmo por enquanto. */
export function weightK(kg = T.peso.carro) {
  const d = (kg - T.peso.referencia) / 100, W = T.peso;
  return {
    acc: Math.max(0.2, 1 - W.aceleracao * d),
    auth: Math.max(0.2, 1 - W.volante * d),
    out: Math.max(0.2, 1 + W.centrifuga * d),
    /** excesso de velocidade permitido na descida (fração da máxima) */
    down: Math.max(0, T.gravidade.descidaExtra + W.descida * d),
    /** rapidez com que o excesso some (menor = some mais devagar) */
    decay: 1 / Math.max(0.2, 1 + W.retorno * d)
  };
}
/** Inclinação do segmento em %: positiva subindo, negativa descendo. */
export const slopePct = (s: Segment) => (s.p2.world.y - s.p1.world.y) / SEG * 100;
/** Inclinação "sentida" que se aproxima da real em ~'resposta' segundos (perda e ganho graduais). */
export function easeSlope(cur: number, target: number, dt: number) {
  const r = T.gravidade.resposta;
  return r > 0 ? cur + (target - cur) * Math.min(1, dt / r) : target;
}
/**
 * Gravidade efetiva numa subida em baixa velocidade: o carro nunca fica preso. Abaixo de 20% da máxima ele mantém
 * pelo menos 'arrancada' da aceleração que teria no plano; entre 20% e 40% a gravidade volta aos poucos ao total.
 * g: gravidade (negativa subindo); eng: aceleração do motor agora (0 sem acelerador); sp: velocidade / máxima.
 */
export function climbG(g: number, eng: number, sp: number) {
  if (g >= 0 || eng <= 0) return g;
  const lim = -(1 - T.gravidade.arrancada) * eng;
  if (g >= lim) return g;
  const w = Math.min(1, Math.max(0, (sp - 0.2) / 0.2));
  return lim + (g - lim) * w * w * (3 - 2 * w);
}
/** inclinação sentida pelo carro do jogador */
export const PSLOPE = { v: 0 };
/** Aceleração da gravidade (unidades do jogo por s²) numa inclinação: negativa subindo, positiva descendo. */
export const gravAcc = (pct: number) => -pct * T.gravidade.kmhPorPorcento / KMH_BASE * ST.BASE_SPEED;
