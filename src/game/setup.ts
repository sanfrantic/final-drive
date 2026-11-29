// Acerto do carro (setup): downforce, mapa de combustível e nitro (força × duração).
// Cada ajuste vai de -2 a +2 (0 = padrão). Os efeitos são multiplicadores aplicados só à física do jogador;
// o ritmo dos oponentes continua medido pela velocidade máxima padrão.
import { t } from "../core/i18n";
import type { CarSetup } from "../core/types";
import { ST } from "../core/state";
import { KMH_BASE } from "../core/config";
import { T } from "../core/tuning";
import { powerAt, weightK } from "./power";
import { U, accelTargetKmh, fmtSpeedC } from "../core/units";

export const SETUP_MIN = -2;
export const SETUP_MAX = 2;
export const SETUP_DEF: CarSetup = { down: 0, fuel: 0, nitro: 0 };

/** Multiplicadores da física para um acerto. */
export interface SetupK {
  top: number;   // velocidade máxima
  acc: number;   // aceleração
  out: number;   // força centrífuga (menor = segura mais na curva)
  auth: number;  // força do volante
  burn: number;  // consumo de combustível
  nBoost: number; // quanto o nitro passa da velocidade máxima
  nAcc: number;  // empurrão do nitro
  nDur: number;  // duração do tanque de nitro
}
export function setupK(s: CarSetup): SetupK {
  const d = s.down, f = s.fuel, n = s.nitro, A = T.acerto;
  return {
    // downforce: +1 = menos centrífuga e mais volante, ao custo de velocidade final (valores em tuning.json > acerto)
    top: (1 - A.downVelocidade * d) * (1 + A.combVelocidade * f),
    acc: 1 + A.combAceleracao * f,
    out: 1 - A.downCentrifuga * d,
    auth: 1 + A.downVolante * d,
    // mapa de combustível: mais aceleração e velocidade final, mais consumo
    burn: f >= 0 ? 1 + A.combConsumoMais * f : 1 + A.combConsumoMenos * f,
    // nitro: jato mais forte e mais curto
    nBoost: 1 + A.nitroForca * n,
    nAcc: 1 + A.nitroForca * n,
    nDur: 1 - A.nitroDuracao * n
  };
}

/** Multiplicadores em uso agora: o acerto vale na corrida única e no treino; o infinito usa o carro padrão
 *  (recordes comparáveis). */
export function curK(): SetupK {
  return ST.mode === 'gp' && ST.profile && ST.profile.setup ? setupK(ST.profile.setup) : setupK(SETUP_DEF);
}

/** Atributos para as barras da tela (0 a 1) e valores concretos. */
export interface SetupStats {
  bars: { key: string; label: string; v: number; v0: number; info: string }[];
}
export function setupStats(s: CarSetup): SetupStats {
  const k = setupK(s), k0 = setupK(SETUP_DEF);
  const kmh = (kk: SetupK) => KMH_BASE * ST.speedScale * kk.top;
  const t0 = accelTime(k);
  const nKmh = (kk: SetupK) => KMH_BASE * (ST.speedScale + (ST.phys.nTop - ST.speedScale) * kk.nBoost);
  // cada barra mapeia a faixa possível do atributo para 0.15..1
  const map = (v: number, lo: number, hi: number) => 0.15 + 0.85 * Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  const ext = (fn: (kk: SetupK) => number) => {
    const vals: number[] = [];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) vals.push(fn(setupK({ down: a, fuel: b, nitro: c })));
    return [Math.min(...vals), Math.max(...vals)] as const;
  };
  const bar = (key: string, label: string, fn: (kk: SetupK) => number, info: string) => {
    const [lo, hi] = ext(fn);
    return { key, label, v: map(fn(k), lo, hi), v0: map(fn(k0), lo, hi), info };
  };
  const grip = (kk: SetupK) => kk.auth / kk.out;
  return {
    bars: [
      bar('top', t('b_top'), kk => kk.top, fmtSpeedC(kmh(k))),
      bar('acc', t(U.speed === 'mph' ? 'b_060' : 'b_0100'), kk => kk.acc, t('sec', (Math.round(t0 * 100) / 100).toFixed(2))),
      bar('grip', t('b_grip'), grip, signPct(grip(k))),
      bar('nf', t('b_nf'), kk => kk.nBoost * kk.nAcc, fmtSpeedC(nKmh(k))),
      bar('nd', t('b_nd'), kk => kk.nDur, t('sec', (ST.phys.nDur * k.nDur).toFixed(1))),
      bar('eco', t('b_eco'), kk => 1 / kk.burn, t('sec', Math.round(ST.phys.fuelDur / k.burn))) // duração do tanque acelerando
    ]
  };
}
/** Tempo de 0 a 100 km/h (ou 0 a 60 mph), simulando a aceleração do jogador com o acerto (mesma conta da física). */
export function accelTime(k: SetupK) {
  const target = accelTargetKmh() / KMH_BASE * ST.BASE_SPEED, cap = ST.MAX_SPEED * k.top, dt = 1 / 240;
  let v = 0, tt = 0;
  while (v < target && tt < 60) {
    v = Math.min(cap, v + ST.ACCEL_NEW * k.acc * weightK().acc * powerAt(v / ST.MAX_SPEED) * dt);
    tt += dt;
  }
  return tt;
}
const signPct = (v: number) => { const p = Math.round((v - 1) * 100); return p === 0 ? t('stock') : (p > 0 ? '+' : '') + p + '%'; };
export function cleanSetup(v: unknown): CarSetup {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const c = (x: unknown) => Math.max(SETUP_MIN, Math.min(SETUP_MAX, Math.round(Number(x) || 0)));
  return { down: c(o.down), fuel: c(o.fuel), nitro: c(o.nitro) };
}
