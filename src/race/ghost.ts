// Fantasma do treino livre: grava a posição do jogador a cada passo e, nas voltas seguintes, mostra a melhor volta
// como um carro translúcido, sem colisão. A melhor volta fica guardada por circuito enquanto a página estiver aberta.
import { ST } from "../core/state";
import { SEG } from "../core/config";
import type { TrafficCar } from "../core/types";
import { findSeg } from "../game/world";

/** Volta gravada: distância desde a linha (mod volta) e posição lateral no mundo, uma amostra por passo de 1/60 s. */
interface GhostLap { z: Float32Array; x: Float32Array; n: number }
const best: Record<string, GhostLap> = {};
/** melhor volta do treino por circuito (tempo e parciais), para continuar valendo depois de recomeçar */
const bestLap: Record<string, { time: number; splits: number[] | null }> = {};
export const practiceBest = (trackKey: string) => bestLap[trackKey] || null;
let rec = { z: [] as number[], x: [] as number[] };
let track = '';
/** O carro do fantasma: entra só na lista do segmento (não em ST.cars), então nada colide com ele nem o segue. */
export const ghostCar: TrafficCar = { z: 0, offset: 0, speed: 0, ci: 0, pct: 0, ghost: true };
let shownIn: number[] | null = null;

function hide() {
  if (shownIn) {
    const s = ST.segs[shownIn[0]];
    if (s) {
      const i = s.cars.indexOf(ghostCar);
      if (i >= 0) s.cars.splice(i, 1);
    }
  }
  shownIn = null;
}
/** Começo de uma sessão de treino (ou recomeço): limpa a gravação; a melhor volta do circuito continua. */
export function ghostStart(trackKey: string) {
  track = trackKey;
  rec = { z: [], x: [] };
  shownIn = null;
}
/** Uma volta válida terminou com tempo 'lt': se for a melhor, vira o novo fantasma. Começa a gravar a próxima. */
export function ghostLapDone(isBest: boolean, time: number, splits: number[] | null) {
  if (isBest) bestLap[track] = { time, splits: splits ? splits.slice() : null };
  if (isBest && rec.z.length > 10) best[track] = { z: Float32Array.from(rec.z), x: Float32Array.from(rec.x), n: rec.z.length };
  rec = { z: [], x: [] };
}
/** Descarta a gravação em andamento (volta parcial, quando o treino começa no meio da pista). */
export const ghostDiscard = () => { rec = { z: [], x: [] }; };
/** A cada passo: grava o jogador e posiciona o fantasma no mesmo tempo de volta da melhor volta. */
export function ghostTick(lapT: number, visible: boolean) {
  const L = ST.trackLength;
  rec.z.push(((ST.pos + ST.PLAYER_Z) % L + L) % L);
  rec.x.push(ST.playerX);
  hide();
  const g = best[track];
  if (!visible || !g) return;
  const f = lapT * 60,
    i = Math.floor(f);
  if (i < 0 || i + 1 >= g.n) return;
  const u = f - i;
  let z1 = g.z[i + 1];
  if (z1 < g.z[i] - L / 2) z1 += L; // passou pela linha entre as duas amostras
  const z = ((g.z[i] + (z1 - g.z[i]) * u) % L + L) % L,
    s = findSeg(z);
  ghostCar.z = z;
  ghostCar.pct = (z % SEG) / SEG;
  ghostCar.offset = (g.x[i] + (g.x[i + 1] - g.x[i]) * u) / (s.p1.world.w || 1);
  s.cars.push(ghostCar);
  shownIn = [s.index];
}
/** Posição do fantasma para o minimapa (null se não estiver na pista). */
export const ghostPos = () => shownIn ? ghostCar.z : null;
export const hasGhost = () => !!best[track];
