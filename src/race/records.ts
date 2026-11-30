// Recordes guardados no navegador, por circuito:
// - lap: melhor volta do Time Attack;
// - qLap: melhor volta lançada da qualificação (corrida única);
// - gpLap: melhor volta em corrida (corrida única; a volta da qualificação não conta aqui);
// - gpTotal: menor tempo total de corrida, por circuito e número de voltas (chave "circuito:voltas").
// O recorde do Infinito continua na chave própria do modo (finaldrive.endless.best).
// Até o P128 a volta da qualificação entrava em gpLap; o que já estava salvo lá fica como está.
const KEY = 'finaldrive.records';
export type RecordKind = 'lap' | 'qLap' | 'gpLap' | 'gpTotal';
export type Records = Record<RecordKind, Record<string, number>>;
const KINDS: RecordKind[] = ['lap', 'qLap', 'gpLap', 'gpTotal'];
function load(): Records {
  const r: Records = { lap: {}, qLap: {}, gpLap: {}, gpTotal: {} };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k of KINDS) if (s[k] && typeof s[k] === 'object') r[k] = s[k];
  } catch (_) {}
  return r;
}
export function records() { return load(); }
/** chave do tempo total: o tempo só é comparável com o mesmo número de voltas */
export function totalKey(track: string, laps: number) { return track + ':' + laps; }
/** registra um tempo; devolve true se for recorde */
export function recordLap(kind: RecordKind, key: string, time: number) {
  if (!(time > 0)) return false;
  const r = load();
  if (r[kind][key] && r[kind][key] <= time) return false;
  r[kind][key] = time;
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (_) {}
  return true;
}
export function endlessBest() {
  try { return parseFloat(localStorage.getItem('finaldrive.endless.best') || '0') || 0; } catch (_) { return 0; }
}
