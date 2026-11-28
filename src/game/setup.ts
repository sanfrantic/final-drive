// Acerto do carro (setup): downforce, mapa de combustível e nitro (força × duração).
// Cada ajuste vai de -2 a +2 (0 = padrão). Os efeitos são multiplicadores aplicados só à física do jogador;
// o ritmo dos oponentes continua medido pela velocidade máxima padrão.
import { t } from "../core/i18n";
import type { CarSetup } from "../core/types";
import { ST } from "../core/state";
import { KMH_BASE } from "../core/config";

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
  const d = s.down, f = s.fuel, n = s.nitro;
  return {
    // downforce: +1 = 8% menos centrífuga e 3% mais volante, ao custo de 2% de velocidade final
    top: (1 - 0.02 * d) * (1 + 0.015 * f),
    acc: 1 + 0.06 * f,
    out: 1 - 0.08 * d,
    auth: 1 + 0.03 * d,
    // mapa de combustível: +1 = 6% mais aceleração, 1,5% mais velocidade final e 20% mais consumo
    burn: f >= 0 ? 1 + 0.2 * f : 1 + 0.17 * f,
    // nitro: +1 = jato 15% mais forte e 12% mais curto
    nBoost: 1 + 0.15 * n,
    nAcc: 1 + 0.15 * n,
    nDur: 1 - 0.12 * n
  };
}
const NEUTRAL = setupK(SETUP_DEF);
/** Multiplicadores em uso agora: o acerto vale na corrida única e no treino; o infinito usa o carro padrão
 *  (recordes comparáveis). */
export function curK(): SetupK {
  return ST.mode === 'gp' && ST.profile && ST.profile.setup ? setupK(ST.profile.setup) : NEUTRAL;
}

/** Atributos para as barras da tela (0 a 1) e valores concretos. */
export interface SetupStats {
  bars: { key: string; label: string; v: number; v0: number; info: string }[];
}
export function setupStats(s: CarSetup): SetupStats {
  const k = setupK(s), k0 = NEUTRAL;
  const kmh = (kk: SetupK) => KMH_BASE * ST.speedScale * kk.top;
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
      bar('top', t('b_top'), kk => kk.top, Math.round(kmh(k)) + 'KM/H'),
      bar('acc', t('b_acc'), kk => kk.acc, signPct(k.acc)),
      bar('grip', t('b_grip'), grip, signPct(grip(k))),
      bar('nf', t('b_nf'), kk => kk.nBoost * kk.nAcc, Math.round(nKmh(k)) + 'KM/H'),
      bar('nd', t('b_nd'), kk => kk.nDur, t('sec', (ST.phys.nDur * k.nDur).toFixed(1))),
      bar('eco', t('b_eco'), kk => 1 / kk.burn, t('sec', Math.round(ST.phys.fuelDur / k.burn))) // duração do tanque acelerando
    ]
  };
}
const signPct = (v: number) => { const p = Math.round((v - 1) * 100); return p === 0 ? t('stock') : (p > 0 ? '+' : '') + p + '%'; };
export function cleanSetup(v: unknown): CarSetup {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const c = (x: unknown) => Math.max(SETUP_MIN, Math.min(SETUP_MAX, Math.round(Number(x) || 0)));
  return { down: c(o.down), fuel: c(o.fuel), nitro: c(o.nitro) };
}
