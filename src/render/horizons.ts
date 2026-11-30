// Horizontes (guia de estilo > Horizonte e profundidade): conjuntos de camadas de fundo, do mais longe ao mais perto.
// Cada camada é uma faixa de 2 telas de largura que se repete sem emenda; as cores saem da paleta do horário
// (P) misturadas com a cor do horizonte (sky4): quanto mais longe, mais enevoada, fria e com menos contraste.
import { ambientOf } from "./ambient";
import { ST } from "../core/state";
import { clamp, rng } from "../core/util";
import { P, mixHex } from "./palette";
import { R, mk } from "./sprites";
import { rc } from "../race/rules";
import { EN } from "../modes/endless";

export interface HLayer { img: HTMLCanvasElement; par: number }
export const HORIZONS = ['alpes', 'baia', 'metropole', 'canion'] as const;
export type HorizonId = typeof HORIZONS[number];
export const HORIZON_NAMES: Record<HorizonId, string> = { alpes: 'Montanhas (Alpes)', baia: 'Baía (Rio de Janeiro)', metropole: 'Metrópole (São Paulo)', canion: 'Cânion (Monument Valley)' };

const KEY = 'finaldrive.horizon';
let choice: HorizonId | 'auto' = 'auto';
try { const s = localStorage.getItem(KEY); if (s && (s === 'auto' || (HORIZONS as readonly string[]).includes(s))) choice = s as HorizonId | 'auto'; } catch (_) { /* sem armazenamento */ }
export const horizonChoice = () => choice;
export function setHorizonChoice(v: string) {
  choice = v === 'auto' || (HORIZONS as readonly string[]).includes(v) ? v as HorizonId | 'auto' : 'auto';
  try { localStorage.setItem(KEY, choice); } catch (_) { /* sem armazenamento */ }
}
/** Horizonte em uso: o escolhido em Ajustes ou, no automático, o da pista / paisagem do infinito. */
export function currentHorizon(): HorizonId {
  if (choice !== 'auto') return choice;
  if (ST.mode === 'endless') {
    const seg = Math.floor((ST.pos + ST.PLAYER_Z) / 200);
    const cp = EN.cps.find(c => c.idx > seg) || EN.cps[EN.cps.length - 1];
    const sc = cp ? cp.scene : EN.scene;
    return sc === 'praia' ? 'baia' : sc === 'canion' || sc === 'deserto' ? 'canion' : 'alpes';
  }
  if (ST.mode === 'test') return 'alpes';
  return ambientOf(rc.track).horizon; // horizonte do ambiente da pista (render/ambient.ts)
}

// ---------- utilidades ----------
const haze = (c: string, k: number) => mixHex(c, P.sky4, k);
/** ruído 1D suave e periódico (repete a cada w) */
function noise1(w: number, seed: number, oct = 3) {
  const r = rng(seed), ph = Array.from({ length: oct * 2 }, () => r() * Math.PI * 2);
  return (x: number) => {
    let v = 0, a = 1, s = 0;
    for (let o = 0; o < oct; o++) {
      const f = 2 * Math.PI * x / w * (3 + o * 5 + (o > 1 ? 7 : 0));
      v += a * (Math.sin(f + ph[o * 2]) * 0.6 + Math.sin(f * 1.7 + ph[o * 2 + 1]) * 0.4);
      s += a;
      a *= 0.5;
    }
    return v / s;
  };
}
const wrapDx = (x: number, px: number, w: number) => ((x - px) % w + w * 1.5) % w - w / 2;
const px = (g: CanvasRenderingContext2D, c: string, x: number, y: number) => R(g, c, x, y, 1, 1);

/**
 * Cordilheira: picos com aresta (crista) que desce do cume, face iluminada à esquerda e em sombra à direita,
 * ravinas, neve no alto com borda irregular, mata na base e névoa embaixo.
 */
function range(w: number, h: number, seed: number, o: { peaks: number; hk: number; snow: number; forest: number; fog: number; jag: number }) {
  const r = rng(seed);
  const peaks = Array.from({ length: o.peaks }, (_, i) => ({
    x: (i + 0.15 + r() * 0.7) * w / o.peaks,
    ph: h * (0.5 + r() * 0.5) * o.hk,
    hw: w / o.peaks * (0.55 + r() * 0.5),
    sk: (r() - 0.5) * 0.5,
    s2: r() * 100
  }));
  const jag = noise1(w, seed + 1, 3), rid = noise1(w, seed + 2, 2), snowN = noise1(w, seed + 3, 3);
  const rockL = haze(P.mtnL, o.fog * 0.8), rockM = haze(mixHex(P.mtnL, P.mtn, 0.5), o.fog * 0.85), rockS = haze(P.mtn, o.fog * 0.75),
    rockD = haze(mixHex(P.mtn, P.black, 0.25), o.fog * 0.8), snowL = haze(P.snow, o.fog * 0.6), snowS = haze(mixHex(P.snow, P.mtn, 0.4), o.fog * 0.7),
    forest = haze(P.leaf0, o.fog * 0.9 + 0.1), forestL = haze(P.hill, o.fog * 0.9 + 0.1), fogC = haze(P.mtn, Math.min(0.92, o.fog + 0.3));
  return mk(w, h, g => {
    for (let x = 0; x < w; x++) {
      // pico dominante nesta coluna e topo da silhueta
      let top = 0, pk = peaks[0], pdx = 0;
      for (const p of peaks) {
        const dx = wrapDx(x, p.x, w), v = p.ph * Math.pow(Math.max(0, 1 - Math.abs(dx) / p.hw), 1.15);
        if (v > top) { top = v; pk = p; pdx = dx; }
      }
      top = clamp(top + jag(x) * o.jag * (0.4 + top / h), 1, h);
      const y0 = Math.round(h - top);
      const fy = h - h * o.forest * (0.6 + 0.4 * (0.5 + 0.5 * rid(x * 1.3)));
      for (let y = y0; y < h; y++) {
        const d = y - (h - pk.ph); // profundidade abaixo do cume do pico dominante
        // crista: linha que desce do cume, levemente torta; à esquerda dela a face recebe a luz
        const ridge = d * pk.sk + rid(y * 3 + pk.s2) * 3;
        const lit = pdx < ridge;
        // ravinas: sulcos diagonais escuros nas duas faces
        const gully = Math.sin((pdx - ridge) * 0.45 + d * (lit ? 0.55 : -0.55) + pk.s2) > 0.82;
        let c = lit ? (gully ? rockM : (x + y) % 2 && d > pk.ph * 0.55 ? rockM : rockL) : (gully ? rockD : rockS);
        // neve no alto, com borda dentada
        if (d < pk.ph * o.snow + snowN(x * 2) * 3 + (lit ? 1 : -1)) c = lit ? snowL : (gully ? rockS : snowS);
        // mata na base (borda de cima em xadrez) e névoa no rodapé
        if (y > fy || y > fy - 1 && (x + y) % 2) c = (x + Math.floor(y / 2)) % 3 === 0 ? forestL : forest;
        if (y > h - 3 || y === h - 4 && x % 2) c = fogC;
        px(g, c, x, y);
      }
    }
  });
}

/** Morros com mata de pinheiros (plano mais perto): copas triangulares claras à esquerda, faixa de névoa na base. */
function forestHills(w: number, h: number, seed: number, fog: number) {
  const base = haze(P.hill, fog), lit = haze(P.hillL, fog * 0.7), dark = haze(P.leaf0, fog), fogC = haze(P.hill, fog + 0.25);
  const n = noise1(w, seed, 2), r = rng(seed + 9);
  return mk(w, h, g => {
    const v = (x: number) => Math.round(h * (0.42 + 0.22 * n(x)));
    for (let x = 0; x < w; x++) R(g, base, x, h - v(x), 1, v(x));
    for (let x = 1; x < w; x += 2 + Math.floor(r() * 3)) {
      const top = h - v(x) - Math.floor(r() * 3), th = 4 + Math.floor(r() * 4);
      for (let k = 0; k < th; k++) {
        const hw = Math.floor(k / 2);
        R(g, dark, x - hw, top + k, hw * 2 + 1, 1);
        R(g, lit, x - hw, top + k, Math.max(1, hw), 1);
      }
    }
    for (let x = 0; x < w; x++) { R(g, fogC, x, h - 2, 1, 2); if (x % 2) R(g, fogC, x, h - 3, 1, 1); }
  });
}

/** Prédios: blocos com face iluminada à esquerda, janelas em grade (acesas à noite) e detalhes no telhado. */
function city(w: number, h: number, seed: number, o: { n: number; minH: number; maxH: number; minW: number; maxW: number; fog: number; base: number }) {
  const r = rng(seed), night = ST.dark > 0.5;
  const tones = [P.rockL, P.white, mixHex(P.gravel, P.white, 0.4), mixHex(P.glass, P.rock, 0.5), P.rock];
  const win = night ? P.gold : haze(P.glassD, 0.2), winOff = night ? haze(P.dark, o.fog) : null;
  return mk(w, h, g => {
    const items: { x: number; bw: number; bh: number; t: string }[] = [];
    for (let i = 0; i < o.n; i++) items.push({ x: Math.floor(r() * w), bw: o.minW + Math.floor(r() * (o.maxW - o.minW)), bh: Math.floor(h * (o.minH + r() * r() * (o.maxH - o.minH))), t: tones[Math.floor(r() * tones.length)] });
    items.sort((a, b) => b.bh - a.bh);
    for (const it of items) {
      const lit = haze(it.t, o.fog), sh = haze(mixHex(it.t, P.mtn, 0.45), o.fog), top = h - it.bh - o.base;
      const side = Math.max(1, Math.round(it.bw * 0.3));
      for (let k = 0; k < it.bw; k++) {
        const x = (it.x + k) % w, c = k < it.bw - side ? lit : sh;
        R(g, c, x, top, 1, it.bh + o.base);
        // janelas: grade de 1 px a cada 2 colunas e 3 linhas (algumas apagadas)
        if (k > 0 && k < it.bw - 1 && k % 2 === 1) for (let y = top + 2; y < h - o.base - 1; y += 3) {
          const on = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1 + 1) % 1;
          if (night ? on < 0.55 : on < 0.85) px(g, night ? (on < 0.45 ? win : winOff!) : haze(k < it.bw - side ? win : mixHex(win, P.black, 0.3), o.fog), x, y);
        }
      }
      // telhado: borda clara e, às vezes, antena ou caixa d'água
      R(g, haze(P.white, o.fog + 0.1), it.x % w, top, Math.max(1, it.bw - side), 1);
      if (it.bh > h * 0.45 && r() < 0.5) R(g, sh, (it.x + Math.floor(it.bw / 2)) % w, top - 3, 1, 3);
      else if (r() < 0.3) R(g, sh, (it.x + 1) % w, top - 2, 3, 2);
    }
  });
}

/** Morros de granito em forma de pão (estilo Rio): paredões íngremes, topo arredondado, mata subindo pelas encostas. */
function domes(w: number, h: number, seed: number, fog: number) {
  const r = rng(seed), n = noise1(w, seed + 4, 2), veg = noise1(w, seed + 5, 3);
  const list = Array.from({ length: 6 }, (_, i) => ({ x: (i + r() * 0.6) * w / 6, hw: w / 6 * (0.12 + r() * 0.14), ph: h * (0.55 + r() * 0.45), as: 0.75 + r() * 0.5 }));
  const rockL = haze(mixHex(P.rockL, P.gravel, 0.25), fog), rockM = haze(mixHex(P.rock, P.gravel, 0.2), fog), rockS = haze(mixHex(P.rock, P.mtn, 0.45), fog),
    green = haze(P.leaf0, fog), greenL = haze(P.hill, fog), greenD = haze(mixHex(P.leaf0, P.black, 0.25), fog);
  return mk(w, h, g => {
    for (let x = 0; x < w; x++) {
      let top = 0, dx = 0, hw = 1, ph = 1;
      for (const d of list) {
        const ddx = wrapDx(x, d.x, w), u = Math.abs(ddx) / (d.hw * (ddx < 0 ? 1 : d.as));
        const v = u < 1 ? d.ph * Math.pow(1 - Math.pow(u, 1.8), 0.7) : 0;
        if (v > top) { top = v; dx = ddx; hw = d.hw; ph = d.ph; }
      }
      // morros baixos cobertos de mata entre os pães de açúcar
      const low = h * (0.18 + 0.08 * n(x));
      const isLow = top < low;
      top = Math.max(top, low);
      const vl = h - (isLow ? top : ph) * (0.32 + 0.12 * veg(x)); // até onde a mata sobe
      for (let y = Math.round(h - top); y < h; y++) {
        let c: string;
        if (isLow || y > vl || y > vl - 1 && (x + y) % 2) c = (x * 7 + y * 3) % 5 === 0 ? greenL : (x + y) % 4 === 0 ? greenD : green;
        else {
          const lit = dx < -hw * 0.1 + Math.sin(y * 0.4) * 1.5;
          c = lit ? ((x % 4 === 0 && y % 2) ? rockM : rockL) : (x % 3 === 0 ? rockS : rockM);
          if (!lit && dx > hw * 0.55) c = rockS;
          if (y < h - ph + 2 && (x + y) % 2) c = greenL; // tufo de mata no topo
        }
        px(g, c, x, y);
      }
    }
  });
}

/** Mesas e torres de pedra (estilo Monument Valley): topo reto, paredões com fendas, rampa de detritos larga na base. */
function mesas(w: number, h: number, seed: number, fog: number) {
  const r = rng(seed), jag = noise1(w, seed + 7, 3), strat = noise1(w, seed + 8, 2);
  const red = mixHex(P.orange, P.redD, 0.4);
  const list = Array.from({ length: 7 }, (_, i) => ({ x: (i + r() * 0.6) * w / 7, hw: w / 7 * (0.03 + r() * r() * 0.17), ph: h * (0.5 + r() * 0.5) }));
  const lit = haze(mixHex(red, P.gravel, 0.3), fog), litD = haze(mixHex(red, P.gravel, 0.1), fog), sh = haze(mixHex(red, P.mtn, 0.5), fog),
    crack = haze(mixHex(red, P.black, 0.35), fog), talus = haze(mixHex(P.gravelD, red, 0.45), fog), talusS = haze(mixHex(P.gravelD, P.mtn, 0.35), fog);
  return mk(w, h, g => {
    for (let x = 0; x < w; x++) {
      let top = 0, dx = 0, hw = 1, wall = false;
      for (const m of list) {
        const ddx = wrapDx(x, m.x, w), a = Math.abs(ddx), wallW = m.hw + (m.ph * 0.18), base = m.hw * 2 + m.ph * 1.1;
        let v = 0, isW = false;
        if (a < m.hw) { v = m.ph + jag(x * 3) * 1.2; isW = true; }
        else if (a < wallW) { v = m.ph * (1 - 0.5 * (a - m.hw) / (wallW - m.hw)); isW = true; }
        else if (a < base) v = m.ph * 0.55 * Math.pow(1 - (a - wallW) / (base - wallW), 1.4);
        if (v > top) { top = v; dx = ddx; hw = wallW; wall = isW; }
      }
      top = Math.max(top, 1);
      for (let y = Math.round(h - top); y < h; y++) {
        let c: string;
        if (wall) {
          const litSide = dx < hw * 0.3;
          c = litSide ? lit : sh;
          // estratos irregulares e fendas verticais
          if ((y + Math.round(strat(x) * 2)) % 6 === 0) c = litSide ? litD : crack;
          if (Math.sin(x * 2.3 + seed) > 0.93) c = litSide ? litD : crack;
          if (Math.abs(dx) > hw - 1.2) c = sh;
        } else c = dx < 0 ? talus : talusS;
        if (!wall && (x + y) % 2 && y < h - top + 2) c = talusS;
        px(g, c, x, y);
      }
    }
  });
}

/** Chão de deserto com arbustos (plano mais perto do cânion). */
function scrub(w: number, h: number, seed: number, fog: number) {
  const r = rng(seed), n = noise1(w, seed, 2), c1 = haze(P.gravel, fog), c2 = haze(P.gravelD, fog), bush = haze(mixHex(P.hill, P.gravelD, 0.5), fog);
  return mk(w, h, g => {
    for (let x = 0; x < w; x++) { const v = Math.round(h * (0.3 + 0.12 * n(x))); R(g, c1, x, h - v, 1, v); if (x % 2) px(g, c2, x, h - v); }
    for (let i = 0; i < w / 6; i++) { const x = Math.floor(r() * w), v = Math.round(h * (0.3 + 0.12 * n(x))); R(g, bush, x, h - v - 1, 2 + Math.floor(r() * 2), 2); }
  });
}

/** Faixa baixa de palmeiras e vegetação (plano mais perto da baía). */
function palms(w: number, h: number, seed: number, fog: number) {
  const r = rng(seed), n = noise1(w, seed, 2), base = haze(P.hill, fog), dark = haze(P.leaf0, fog), trunk = haze(P.trunk, fog), leafL = haze(P.hillL, fog * 0.7);
  return mk(w, h, g => {
    for (let x = 0; x < w; x++) { const v = Math.round(h * (0.25 + 0.1 * n(x))); R(g, base, x, h - v, 1, v); if ((x + v) % 3 === 0) px(g, dark, x, h - v); }
    for (let i = 0; i < w / 14; i++) {
      const x = Math.floor(r() * w), th = Math.round(h * (0.45 + r() * 0.35)), top = h - th;
      R(g, trunk, x, top, 1, th);
      for (const [dx, dy] of [[-3, 1], [-2, 0], [-1, -1], [1, -1], [2, 0], [3, 1], [-4, 2], [4, 2]]) px(g, dx < 0 ? leafL : dark, x + dx, top + dy);
      R(g, dark, x - 1, top, 3, 1);
    }
  });
}

/** Monta as camadas do horizonte (longe → perto). par = fração do deslocamento das curvas (0 = parado). */
export function buildHorizon(id: HorizonId): HLayer[] {
  const W2 = ST.W * 2, H = ST.H;
  switch (id) {
    case 'baia':
      return [
        { img: range(W2, Math.round(H * 0.16), 41, { peaks: 5, hk: 0.8, snow: 0, forest: 0.6, fog: 0.62, jag: 2 }), par: 0.45 },
        { img: domes(W2, Math.round(H * 0.24), 43, 0.3), par: 0.7 },
        { img: city(W2, Math.round(H * 0.1), 45, { n: 220, minH: 0.2, maxH: 0.8, minW: 3, maxW: 7, fog: 0.35, base: 0 }), par: 0.85 },
        { img: palms(W2, Math.round(H * 0.08), 47, 0.15), par: 1 }
      ];
    case 'metropole':
      return [
        { img: city(W2, Math.round(H * 0.26), 51, { n: 110, minH: 0.25, maxH: 1, minW: 4, maxW: 10, fog: 0.62, base: 0 }), par: 0.45 },
        { img: city(W2, Math.round(H * 0.2), 53, { n: 140, minH: 0.2, maxH: 1, minW: 5, maxW: 12, fog: 0.32, base: 0 }), par: 0.75 },
        { img: forestHills(W2, Math.round(H * 0.06), 55, 0.2), par: 1 }
      ];
    case 'canion':
      return [
        { img: mesas(W2, Math.round(H * 0.16), 61, 0.6), par: 0.45 },
        { img: mesas(W2, Math.round(H * 0.22), 63, 0.28), par: 0.75 },
        { img: scrub(W2, Math.round(H * 0.06), 65, 0.15), par: 1 }
      ];
    default:
      return [
        { img: range(W2, Math.round(H * 0.2), 31, { peaks: 9, hk: 0.85, snow: 0.3, forest: 0, fog: 0.6, jag: 2 }), par: 0.45 },
        { img: range(W2, Math.round(H * 0.24), 33, { peaks: 6, hk: 1, snow: 0.26, forest: 0.28, fog: 0.3, jag: 3 }), par: 0.7 },
        { img: forestHills(W2, Math.round(H * 0.1), 35, 0.25), par: 1 }
      ];
  }
}
