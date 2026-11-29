// Perfil do jogador: nome, cor do carro e nomes dos adversários.
import { t } from "../core/i18n";
import { ST } from "../core/state";
import { RIVALS, RIVALS_OLD } from "../race/rules";
import { applyTOD, palFor } from "../render/palette";
import { cleanSetup } from "../game/setup";

// ---------- perfil do jogador: nome, cor do carro e nomes dos adversários (guardados neste navegador) ----------
/** mistura simples (sem ajuste a 15 bits: a paleta ajusta ao aplicar) — roda na carga do módulo */
const mixHex = (a: string, b: string, t: number) => '#' + [0, 2, 4].map(i => { const x = parseInt(a.substr(1 + i, 2), 16), y = parseInt(b.substr(1 + i, 2), 16); return Math.round(x + (y - x) * t).toString(16).padStart(2, '0'); }).join('');
/** 32 cores no estilo 16-bit: [nome, cor, sombra, brilho]. As 10 primeiras são as do perfil antigo (mesmos índices). */
const C = (name: string, c: string, d?: string, l?: string): [string, string, string, string] => [name, c, d || mixHex(c, '#000000', 0.4), l || mixHex(c, '#ffffff', 0.38)];
export const CAR_COLORS: [string, string, string, string][] = [
  C('ROXO', '#7a3cc8', '#4c2084', '#a46cf0'), C('VERMELHO', '#e03030', '#9c1c28', '#ff7a6a'), C('AZUL', '#3058d0', '#1c3490', '#6c94f8'),
  C('VERDE', '#30b070', '#1c7448', '#70e0a0'), C('AMARELO', '#f8c030', '#b88018', '#fff08a'), C('LARANJA', '#f87818', '#a84808', '#ffb060'),
  C('BRANCO', '#e8e8f0', '#9c9cac', '#ffffff'), C('PRETO', '#34344a', '#16161f', '#5e5e78'), C('ROSA', '#f060b0', '#a02870', '#ffa0d8'),
  C('CIANO', '#30c8d8', '#18808c', '#90f0f8'),
  C('VINHO', '#902038'), C('CORAL', '#f86858'), C('SALMAO', '#f8a088'), C('MARROM', '#885028'), C('BRONZE', '#c08040'), C('AREIA', '#d8c088'),
  C('OURO', '#e0b020', '#987010', '#fff0a0'), C('LIMAO', '#b8e030'), C('OLIVA', '#788830'), C('MUSGO', '#406838'), C('ESMERALDA', '#20a050'), C('MENTA', '#80e8b8'),
  C('PETROLEO', '#186878'), C('TURQUESA', '#20b0a8'), C('CELESTE', '#78b8f8'), C('MARINHO', '#203070'), C('ANIL', '#4838b0'), C('LAVANDA', '#a890e8'),
  C('MAGENTA', '#c020a0'), C('PRATA', '#a8a8b8', '#686878', '#e0e0e8'), C('GRAFITE', '#585868', '#303040', '#8888a0'), C('CREME', '#f0e0b8', '#b0a078', '#fff8e0')
];
export function saveProfile() {
  try {
    localStorage.setItem('finaldrive.profile', JSON.stringify(ST.profile));
  } catch (_) {}
}
// a fonte do jogo só tem letras sem acento, números e alguns símbolos
export function cleanName(v: unknown, max = 10) {
  return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 .!\-+]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
/** Tamanho máximo do nome e do sobrenome do jogador; nome completo dos adversários. */
export const NAME_MAX = 12, FULL_MAX = 25;
/** Nome completo do jogador ("VICTOR SOUZA"); sem nome, "JOGADOR". */
export function playerName() {
  const f = cleanName(ST.profile.name, NAME_MAX), l = cleanName(ST.profile.surname, NAME_MAX);
  return (f + ' ' + l).trim() || t('player');
}
/** Forma curta para onde falta espaço: inicial e sobrenome ("V. SOUZA"). Nome de uma palavra fica como está. */
export function shortName(full: string) {
  const p = full.trim().split(/\s+/);
  return p.length < 2 ? full.trim() : p[0][0] + '. ' + p[p.length - 1];
}
export function applyCarColor() {
  const c = CAR_COLORS[ST.profile.color] || CAR_COLORS[0],
    c2 = CAR_COLORS[ST.profile.color2] || CAR_COLORS[7];
  Object.assign(ST.P_DAY, {
    carC: c[1],
    carCD: c[2],
    carCL: c[3],
    carS: c2[1],
    carSD: c2[2]
  });
  ST.PAL.day = Object.assign({}, ST.P_DAY);
  ST.PAL.dusk = palFor('dusk');
  ST.PAL.night = palFor('night');
  applyTOD(ST.tod);
}
// ---------- câmera da chegada: fica parada na linha e o carro (e os oponentes) seguem pela pista, como no Top Gear ----------
export function init() {
  ST.profile = {
    name: '',
    surname: '',
    color: 0,
    color2: 7,
    rivals: RIVALS.slice(),
    setup: cleanSetup(null)
  };
  try {
    const sv = JSON.parse(localStorage.getItem('finaldrive.profile') || 'null');
    if (sv) {
      ST.profile.name = sv.name || '';
      ST.profile.surname = sv.surname || '';
      ST.profile.color = sv.color | 0;
      if (sv.color2 !== undefined) ST.profile.color2 = sv.color2 | 0;
      ST.profile.setup = cleanSetup(sv.setup);
      // nomes antigos padrão (só sobrenome) viram os nomes completos novos; nomes editados ficam como estão
      if (Array.isArray(sv.rivals)) sv.rivals.forEach((n: unknown, i: number) => {
        if (i < 19 && n && String(n) !== RIVALS_OLD[i]) ST.profile.rivals[i] = String(n);
      });
    }
  } catch (_) {}
}
