// Calibração: os valores ajustáveis do jogo ficam em src/data/tuning.json (o padrão, versionado no Git).
// Em Ajustes > Calibração dá para copiar os valores em uso e colar outros para testar; os colados ficam salvos
// no navegador até "Voltar ao arquivo". Quem lê T sempre vê o valor atual (colado ou do arquivo).
import DEF from "../data/tuning.json";
import { ST } from "./state";

export type Tuning = typeof DEF;
const KEY = 'finaldrive.tuning';
const clone = <X,>(o: X): X => JSON.parse(JSON.stringify(o));
/** Valores em uso. */
export const T: Tuning = clone(DEF);
/** Valores do arquivo (padrão). */
export const TUNING_FILE: Tuning = clone(DEF);

/** Copia de 'src' para 'dst' só as chaves que existem no padrão e com o mesmo tipo (ignora o resto). */
function merge(dst: Record<string, unknown>, src: unknown, def: Record<string, unknown>, bad: string[], path = '') {
  if (!src || typeof src !== 'object') return;
  for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
    if (k.startsWith('_')) continue;
    const d = def[k], p = path + k;
    if (d === undefined) { bad.push(p); continue; }
    if (typeof d === 'number') {
      if (typeof v === 'number' && isFinite(v)) dst[k] = v; else bad.push(p);
    } else if (Array.isArray(d)) {
      // listas de pontos [x, y] (ex.: curva de potência): troca a lista inteira, se for válida
      const ok = Array.isArray(v) && v.length >= 2 && v.every(q => Array.isArray(q) && q.length === 2 && q.every(n => typeof n === 'number' && isFinite(n)));
      if (ok) dst[k] = (v as number[][]).map(q => q.slice()).sort((x, y) => x[0] - y[0]); else bad.push(p);
    } else if (d && typeof d === 'object') merge(dst[k] as Record<string, unknown>, v, d as Record<string, unknown>, bad, p + '.');
  }
}
/** Aplica valores (objeto ou texto JSON). Devolve as chaves ignoradas (desconhecidas ou com tipo errado). */
export function applyTuning(src: unknown, save = true): string[] {
  const obj = typeof src === 'string' ? JSON.parse(src) : src;
  const bad: string[] = [];
  merge(T as unknown as Record<string, unknown>, obj, DEF as unknown as Record<string, unknown>, bad);
  if (ST.phys) Object.assign(ST.phys, T.fisica);
  if (save) try { localStorage.setItem(KEY, JSON.stringify(diffFromFile())); } catch (_) {}
  return bad;
}
/** Só o que difere do arquivo (o que fica salvo no navegador). */
function diffFromFile() {
  const out: Record<string, unknown> = {};
  const walk = (a: Record<string, unknown>, b: Record<string, unknown>, o: Record<string, unknown>) => {
    for (const k in a) {
      if (k.startsWith('_')) continue;
      const x = a[k], y = b[k];
      if (Array.isArray(x)) {
        if (JSON.stringify(x) !== JSON.stringify(y)) o[k] = x;
      } else if (x && typeof x === 'object') {
        const sub: Record<string, unknown> = {};
        walk(x as Record<string, unknown>, y as Record<string, unknown>, sub);
        if (Object.keys(sub).length) o[k] = sub;
      } else if (x !== y) o[k] = x;
    }
  };
  walk(T as unknown as Record<string, unknown>, TUNING_FILE as unknown as Record<string, unknown>, out);
  return out;
}
/** Há valores colados diferentes do arquivo? */
export const tuningChanged = () => Object.keys(diffFromFile()).length > 0;
/** Valores em uso como texto JSON, no mesmo formato do arquivo (a física sai dos controles de Ajustes). */
export function tuningText() {
  const o = clone(T) as Record<string, unknown>;
  if (ST.phys) o.fisica = Object.fromEntries(Object.keys(T.fisica).map(k => [k, Number((ST.phys as Record<string, number>)[k].toFixed(4))]));
  o._ajuda = DEF._ajuda;
  o._leia = DEF._leia;
  return JSON.stringify({ _leia: o._leia, _ajuda: o._ajuda, ...Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_'))) }, null, 2);
}
/** Volta aos valores do arquivo e apaga os colados. */
export function resetTuning() {
  const fresh = clone(DEF);
  Object.assign(T, fresh);
  if (ST.phys) Object.assign(ST.phys, T.fisica);
  try { localStorage.removeItem(KEY); } catch (_) {}
}
/** No início: aplica os valores colados guardados no navegador, se houver. */
export function initTuning() {
  try {
    const s = localStorage.getItem(KEY);
    if (s) applyTuning(s, false);
  } catch (_) {}
}
