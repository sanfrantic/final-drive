// Funções utilitárias de matemática, tempo e números aleatórios.
import { ST } from "./state";

// ================= Utilidades =================
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const easeIn = (a: number, b: number, t: number) => a + (b - a) * t * t;
export const easeInOut = (a: number, b: number, t: number) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export const pctRem = (n: number, total: number) => n % total / total;
export const accelerate = (v: number, a: number, dt: number) => v + a * dt;
export function overlap(x1: number, w1: number, x2: number, w2: number, pct = 1) {
  const h = pct / 2;
  return !(x1 + w1 * h < x2 - w2 * h || x1 - w1 * h > x2 + w2 * h);
}
export const expFog = (d: number, den: number) => 1 / Math.pow(Math.E, d * d * den);
export function rng(seed: number) {
  return function () {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function fmt(t: number) {
  t = Math.max(0, t);
  const m = Math.floor(t / 60),
    s = Math.floor(t % 60),
    c = Math.floor(t * 100 % 100);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
}

// ================= Paleta provisória =================
