// Unidades de medida, escolhidas uma a uma pelo jogador (sem relação com o idioma):
// velocidade (km/h ou mph), distância (km e m, ou mi e ft) e peso (kg ou lb). O padrão é o métrico.
// A física continua em km/h internamente; aqui só se converte para mostrar.
export interface UnitPrefs { speed: 'kmh' | 'mph'; dist: 'km' | 'mi'; weight: 'kg' | 'lb' }
export const U: UnitPrefs = { speed: 'kmh', dist: 'km', weight: 'kg' };
const KEY = 'finaldrive.units';
const MI = 1609.344, KMH_MPH = 0.621371;

export function initUnits() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') setUnits(s, false);
  } catch (_) {}
}
/** Muda uma ou mais unidades (valores inválidos são ignorados) e salva. */
export function setUnits(p: Partial<Record<keyof UnitPrefs, string>>, save = true) {
  if (p.speed === 'kmh' || p.speed === 'mph') U.speed = p.speed;
  if (p.dist === 'km' || p.dist === 'mi') U.dist = p.dist;
  if (p.weight === 'kg' || p.weight === 'lb') U.weight = p.weight;
  if (save) try { localStorage.setItem(KEY, JSON.stringify(U)); } catch (_) {}
}
/** velocidade: valor na unidade escolhida (a partir de km/h) */
export const speedVal = (kmh: number) => U.speed === 'mph' ? kmh * KMH_MPH : kmh;
export const speedUnit = () => U.speed === 'mph' ? 'MPH' : 'KM/H';
/** "334 KM/H" (pad: alinha o número à direita) */
export const fmtSpeed = (kmh: number, pad = 3) => String(Math.round(speedVal(kmh))).padStart(pad, ' ') + ' ' + speedUnit();
/** "334KM/H" (compacto, para tabelas) */
export const fmtSpeedC = (kmh: number) => Math.round(speedVal(kmh)) + speedUnit();
/** distância longa: "12.34 KM" ou "7.67 MI" (a fonte do jogo não tem vírgula) */
export const fmtDist = (m: number) => U.dist === 'mi' ? (m / MI).toFixed(2) + ' MI' : (m / 1000).toFixed(2) + ' KM';
/** distância curta, arredondada de 10 em 10: "250 M" ou "820 FT" (segue a unidade de distância) */
export const fmtShort = (m: number) => U.dist === 'mi' ? Math.round(m * 3.28084 / 10) * 10 + ' FT' : Math.round(m / 10) * 10 + ' M';
/** peso: "1250 KG" ou "2756 LB" */
export const fmtWeight = (kg: number) => U.weight === 'lb' ? Math.round(kg * 2.20462) + ' LB' : Math.round(kg) + ' KG';
/** alvo da medida de aceleração (segue a unidade de velocidade): 100 km/h ou 60 mph (em km/h) */
export const accelTargetKmh = () => U.speed === 'mph' ? 60 / KMH_MPH : 100;
