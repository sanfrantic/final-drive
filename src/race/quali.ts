// Qualificação da corrida única (P128; decisão do Victor): uma volta lançada, sozinho na pista, começando
// QUALI_RUNUP segmentos antes da linha e já andando. Os oponentes não andam: o tempo de cada um vem de uma simulação
// da volta dele (simFlyingLap, com as mesmas regras de velocidade da corrida) e uma pequena variação. O resultado
// monta o grid; quem pula a qualificação larga em último (com os mesmos oponentes).
import { ST } from "../core/state";
import { t } from "../core/i18n";
import { fmt } from "../core/util";
import { sfx } from "../audio/audio";
import { QH, type RosterEntry, makeRoster, simFlyingLap, startGp } from "./ai";
import { rc } from "./rules";
import { playerName } from "../ui/profile";

export interface QualiRow { name: string; time: number; me: boolean }
/** roster: oponentes sorteados (ordem de ritmo); times: tempo de cada um (mesmo índice); player: tempo do jogador */
export const QS = { roster: [] as RosterEntry[], times: [] as { time: number; splits: number[] }[], player: 0 };

/** começa a qualificação (sorteia os oponentes e calcula os tempos deles) */
export function startQuali() {
  QS.roster = makeRoster(rc.opp);
  QS.times = [];
  QS.player = 0;
  launch();
}
/** recomeça a volta lançada (mesmos oponentes e tempos) */
export function restartQuali() {
  QS.player = 0;
  launch();
}
function launch() {
  startGp(false, undefined, true);
  const gp = ST.gp!;
  if (!QS.times.length && QS.roster.length) {
    QS.times = QS.roster.map(e => {
      const r = simFlyingLap(e, gp.secB),
        // variação: ±0,3% e, às vezes, um errinho (1% a 2,5% mais lento)
        k = 1 + (Math.random() - 0.5) * 0.006 + (Math.random() < 0.12 ? 0.01 + Math.random() * 0.015 : 0);
      return { time: r.time * k, splits: r.splits.map(x => x * k) };
    });
  }
  const p = pole();
  QH.pole = p ? { time: p.time, splits: p.splits.slice(), name: p.name } : null;
  // referência na tela: as parciais da pole (o mesmo mecanismo das parciais do treino)
  gp.best = p ? p.time : 0;
  gp.bestSplits = p ? p.splits.slice() : null;
  QH.done = lap => {
    QS.player = lap;
    QH.done = null;
    ST.state = 'finished';
    ST.resultDelay = 2.2;
    ST.finCam = null;
    ST.finPend = false;
    const pos = qualiRows().findIndex(r => r.me) + 1;
    ST.flash = { txt: pos === 1 ? t('rs_polePos') : t('rs_gridPos', pos), t: 2.2 };
    sfx(pos <= 3 ? 'win' : 'item');
  };
}
function pole() {
  let b = -1;
  QS.times.forEach((x, i) => { if (b < 0 || x.time < QS.times[b].time) b = i; });
  return b < 0 ? null : { ...QS.times[b], name: QS.roster[b].name };
}
/** classificação: oponentes e jogador por tempo */
export function qualiRows(): QualiRow[] {
  const rows: QualiRow[] = QS.roster.map((e, i) => ({ name: e.name, time: QS.times[i] ? QS.times[i].time : 999, me: false }));
  rows.push({ name: playerName(), time: QS.player || 999, me: true });
  return rows.sort((a, b) => a.time - b.time);
}
/** larga com o grid da qualificação */
export function raceFromQuali() {
  const order = QS.roster.map((e, i) => ({ e, time: QS.times[i] ? QS.times[i].time : 999 })).sort((a, b) => a.time - b.time),
    slot = order.filter(o => o.time < QS.player).length;
  QH.done = null;
  startGp(false, { roster: order.map(o => o.e), playerSlot: slot });
}
/** pula a qualificação: os mesmos oponentes, o jogador em último */
export function skipQuali() {
  QH.done = null;
  startGp(false, { roster: QS.roster.slice(), playerSlot: QS.roster.length });
}
/** corrida única: com ou sem qualificação, conforme a opção do menu */
export function startSingleRace() {
  if (rc.quali) startQuali();
  else startGp();
}
/** diferença para a pole (vazio para a própria pole) */
export const fmtGap = (g: number) => (g <= 0.0005 ? '' : '+' + g.toFixed(3));
