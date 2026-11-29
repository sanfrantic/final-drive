// Recordes guardados no navegador: melhor volta do Time Attack (treino livre) por circuito e melhor corrida única.
// O recorde do Infinito continua na chave própria do modo (finaldrive.endless.best).
const KEY = 'finaldrive.records';
export interface Records { lap: Record<string, number>; gpLap: Record<string, number> }
function load(): Records {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { lap: r.lap || {}, gpLap: r.gpLap || {} };
  } catch (_) {
    return { lap: {}, gpLap: {} };
  }
}
export function records() { return load(); }
/** registra uma volta; devolve true se for recorde */
export function recordLap(kind: 'lap' | 'gpLap', track: string, time: number) {
  if (!(time > 0)) return false;
  const r = load();
  if (r[kind][track] && r[kind][track] <= time) return false;
  r[kind][track] = time;
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (_) {}
  return true;
}
export function endlessBest() {
  try { return parseFloat(localStorage.getItem('finaldrive.endless.best') || '0') || 0; } catch (_) { return 0; }
}
