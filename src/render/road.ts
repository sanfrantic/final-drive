// Projeção pseudo-3D e desenho da pista linha a linha.
import type { SegColor, SegPoint, Segment } from "../core/types";
import { ST } from "../core/state";
import { CAM_H, LANES, ROAD_W, SEG } from "../core/config";
import { clamp } from "../core/util";
import { BCOL, COL_LIT, P, SHBCOL, SHCOL, mixHex, toHex } from "./palette";
import { type Terrain, roadRow, rowZ, terrainRow } from "./groundTex";
import { CLIFF_OFF, GAR_BAY, GAR_OFF, galShoulder } from "./scenery";
import { SLICES } from "./sprites";
import { ambient } from "./ambient";
import { CROSS_H } from "../track/plan";

// ================= Projeção e desenho =================
// ---------- Túneis ----------
export const TUN_H = 1900;
export const WALL_GAP = 0.3;
/** galeria: uma coluna (e uma viga no teto) a cada GAL_STEP segmentos */
export const GAL_STEP = 4;
/** poço da cascata começa esta distância além da borda (a mureta fica em 0,24: a água começa bem atrás dela) */
export const POOL_IN = 0.42;
export const TCOL: Record<'LIGHT' | 'DARK', SegColor> = {
  LIGHT: {
    road: '#50505c',
    grass: '#5e5e6a',
    rumble: '#b8b8c0',
    lane: '#c8c8c8'
  },
  DARK: {
    road: '#4a4a56',
    grass: '#585864',
    rumble: '#a02c34',
    lane: null
  }
};
export const TW = {
  wallA: '#5a5466',
  wallB: '#4e495a',
  base: '#2c2a36',
  ceilA: '#2a2734',
  ceilB: '#221f2c',
  light: '#f8e8a0',
  fac: '#8c8c96',
  facD: '#6a6a76'
};
/** Na praia, onde começa o mar, em larguras de pista a partir da borda. */
export const SEA_OFF = 1.15;
export function project(p: SegPoint, camX: number, camY: number, camZ: number) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = p.world.y - camY;
  p.camera.z = p.world.z - camZ;
  p.screen.scale = ST.CAM_DEPTH / p.camera.z;
  p.screen.x = ST.W / 2 + p.screen.scale * p.camera.x * ST.W / 2;
  p.screen.y = ST.H / 2 - p.screen.scale * p.camera.y * ST.H / 2;
  p.screen.wb = p.screen.scale * ROAD_W * ST.W / 2;
  p.screen.w = p.screen.wb * (p.world.w || 1);
}
export const BEAM_SEGS = 22;
export const BEAM_LEN = 3200;
export function drawSeg(s: Segment, maxy: number, bn: number) {
  const x1 = s.p1.screen.x,
    y1 = s.p1.screen.y,
    w1 = s.p1.screen.w,
    x2 = s.p2.screen.x,
    y2 = s.p2.screen.y,
    w2 = s.p2.screen.w,
    b1 = s.p1.screen.wb,
    b2 = s.p2.screen.wb;
  const c0 = s.color,
    litOn = ST.dark > 0.55 && s.lit && !c0.check && !s.tunnel,
    par: 'LIGHT' | 'DARK' = Math.floor(s.index / ST.RUMBLE) % 2 ? 'DARK' : 'LIGHT'; // pelo índice: as cores de sombra também alternam
  const lit = s.lit || 0,
    hi = litOn ? COL_LIT[lit][par] : c0,
    lo = litOn && lit > 1 ? COL_LIT[lit - 1][par] : c0,
    c = hi,
    side = s.litSide || 1;
  let gL = side > 0 ? lo : hi,
    gR = side > 0 ? hi : lo; // lado do poste mais claro, o outro um nível abaixo
  // galeria: do lado aberto, o chão lá fora fica ao sol (a pista e a zebra seguem na sombra do teto)
  let sun: string | null = null;
  if (s.gallery) {
    const o = (s.biome ? BCOL[s.biome] : ST.COL)[par];
    if (s.gallery < 0) gL = Object.assign({}, gL, { grass: o.grass });
    else gR = Object.assign({}, gR, { grass: o.grass });
    // faixas de sol entre as colunas, perto da mureta; a sombra da coluna cai no segmento dela
    if (s.index % GAL_STEP !== 0 && ST.dark < 0.6) sun = o.road!;
  }
  const yA = Math.max(0, Math.ceil(y2)),
    yB = Math.min(Math.ceil(y1), Math.ceil(maxy), ST.H),
    dy = y1 - y2,
    lanes = s.lanes || LANES;
  // penumbra: linhas alternadas com as cores da sombra
  const gL0 = gL, gR0 = gR,
    shE = s.shadeEdge ? (s.biome ? SHBCOL[s.biome] : SHCOL)[par] : null;
  for (let y = yA; y < yB; y++) {
    if (shE) {
      const odd = (y & 1) === 1;
      gL = odd ? shE : gL0;
      gR = odd ? shE : gR0;
    }
    const t = (y - y2) / dy,
      x = x2 + (x1 - x2) * t,
      w = w2 + (w1 - w2) * t,
      wb = b2 + (b1 - b2) * t;
    const r = wb / 6,
      lw = wb / 32;
    const L = Math.round(x - w - r),
      Lr = Math.round(x - w),
      Rr = Math.round(x + w),
      RR = Math.round(x + w + r);
    const xc = Math.round(x);
    ST.ctx.fillStyle = gL.grass;
    ST.ctx.fillRect(0, y, Math.max(0, xc), 1);
    ST.ctx.fillStyle = gR.grass;
    ST.ctx.fillRect(xc, y, ST.W - xc, 1);
    if (s.gallery) {
      // calçada de concreto na sombra entre a pista e a parede/mureta
      const gw = w + WALL_GAP * wb;
      ST.ctx.fillStyle = galShoulder();
      ST.ctx.fillRect(Math.round(x - gw), y, Math.round(2 * gw), 1);
    }
    if (s.cross) {
      // chão lá embaixo com a outra passagem da pista cruzando (plano mais baixo, em perspectiva)
      const cr = s.cross,
        dyn = (y - ST.H / 2) / (ST.H / 2),
        D = CAM_H + CROSS_H * SEG,
        dk = Math.max(1, Math.round(r * 0.7));
      if (dyn > 0.002) {
        const Z = D * ST.CAM_DEPTH / dyn,
          L2 = ST.trackLength;
        let Zc = ((cr.under * 0 + cr.over) * SEG - ST.pos) % L2;
        if (Zc < 0) Zc += L2;
        if (Zc > L2 / 2) Zc -= L2;
        const band = Math.floor((Z + ST.pos) / 700) % 2;
        ST.ctx.fillStyle = band ? P.grassL : P.grassD;
        ST.ctx.fillRect(0, y, ST.W, 1);
        const camX = ST.playerX * ROAD_W,
          toS = (X: number) => ST.W / 2 + (X - camX) * ST.CAM_DEPTH / Z * ST.W / 2,
          hw = ROAD_W * 1.17,
          dz = Z - Zc;
        const span = (h: number) => {
          if (Math.abs(cr.dZ) < 1e-3) return Math.abs(cr.dX * dz) < h ? [0, ST.W] : null;
          const a = (cr.dX * dz - h) / cr.dZ,
            b = (cr.dX * dz + h) / cr.dZ;
          const xa = toS(Math.min(a, b)),
            xb = toS(Math.max(a, b));
          return [xa, xb];
        };
        const o = span(hw),
          i = span(ROAD_W);
        if (o) {
          ST.ctx.fillStyle = P.rumW;
          ST.ctx.fillRect(Math.round(Math.max(0, o[0])), y, Math.round(Math.min(ST.W, o[1]) - Math.max(0, o[0])), 1);
        }
        if (i) {
          ST.ctx.fillStyle = P.roadD;
          ST.ctx.fillRect(Math.round(Math.max(0, i[0])), y, Math.round(Math.min(ST.W, i[1]) - Math.max(0, i[0])), 1);
        }
      }
      ST.ctx.fillStyle = P.dark;
      ST.ctx.fillRect(Math.max(0, L - dk), y, dk, 1);
      ST.ctx.fillRect(RR, y, dk, 1);
    } else if (s.ground && s.deep) {
      // mar lá embaixo: ondas calculadas num plano mais baixo (parallax de profundidade) + espessura do tabuleiro
      const dyn = (y - ST.H / 2) / (ST.H / 2),
        zw = dyn > 0.002 ? (CAM_H + s.deep) * ST.CAM_DEPTH / dyn : 1e9,
        band = zw < 60000 ? Math.floor((zw + ST.pos) / 1100 + ST.tGlobal * 0.4) % 2 : 0,
        cw = band ? P.water : P.waterD,
        dk = Math.max(1, Math.round(r * 0.7));
      ST.ctx.fillStyle = cw;
      ST.ctx.fillRect(0, y, Math.max(0, L - dk), 1);
      ST.ctx.fillRect(RR + dk, y, ST.W - RR - dk, 1);
      ST.ctx.fillStyle = P.dark;
      ST.ctx.fillRect(Math.max(0, L - dk), y, dk, 1);
      ST.ctx.fillRect(RR, y, dk, 1);
    } else if (s.ground) {
      const g = s.ground,
        wave = (s.index + Math.floor(ST.tGlobal * 3) >> 1) % 2,
        gw = Math.round(wb * 1.3);
      // praia: areia (cor do chão) até um pouco depois da pista e o mar mais adiante, com espuma na beira
      if (g.L === 'sea' || g.R === 'sea') {
        const so = SEA_OFF * wb,
          wv = (s.index + Math.floor(ST.tGlobal * 2) >> 1) % 2,
          fw = Math.max(1, Math.round(r * 0.5));
        if (g.L === 'sea') {
          const xs = Math.round(x - w - so);
          if (xs > 0) {
            ST.ctx.fillStyle = wv ? P.water : P.waterD;
            ST.ctx.fillRect(0, y, xs, 1);
            ST.ctx.fillStyle = P.foam;
            ST.ctx.fillRect(Math.max(0, xs - fw), y, Math.min(fw, xs), 1);
          }
        }
        if (g.R === 'sea') {
          const xs = Math.round(x + w + so);
          if (xs < ST.W) {
            ST.ctx.fillStyle = wv ? P.water : P.waterD;
            ST.ctx.fillRect(xs, y, ST.W - xs, 1);
            ST.ctx.fillStyle = P.foam;
            ST.ctx.fillRect(xs, y, fw, 1);
          }
        }
      }
      if (g.L === 'water') {
        ST.ctx.fillStyle = wave ? P.water : P.waterD;
        ST.ctx.fillRect(0, y, Math.max(0, L), 1);
        ST.ctx.fillStyle = P.foam;
        ST.ctx.fillRect(Math.max(0, L - Math.max(1, Math.round(r * 0.3))), y, Math.max(1, Math.round(r * 0.3)), 1);
      } else if (g.L === 'gravel') {
        ST.ctx.fillStyle = (s.index >> 1) % 2 ? P.gravel : P.gravelD;
        ST.ctx.fillRect(Math.max(0, L - gw), y, Math.min(gw, L), 1);
      }
      if (g.R === 'water') {
        ST.ctx.fillStyle = wave ? P.water : P.waterD;
        ST.ctx.fillRect(RR, y, ST.W - RR, 1);
        ST.ctx.fillStyle = P.foam;
        ST.ctx.fillRect(RR, y, Math.max(1, Math.round(r * 0.3)), 1);
      } else if (g.R === 'gravel') {
        ST.ctx.fillStyle = (s.index >> 1) % 2 ? P.gravel : P.gravelD;
        ST.ctx.fillRect(RR, y, gw, 1);
      }
    }
    // textura leve do chão (presa ao mundo; só perto da câmera): grama, areia, terra e brita
    if (ST.cfg.groundTex && !s.cross && !s.deep && !(s.tunnel && !s.gallery)) {
      const zr = rowZ(s, s.p2.screen.scale + (s.p1.screen.scale - s.p2.screen.scale) * t),
        tb: Terrain = s.biome === 'sand' ? 'sand' : s.biome === 'dirt' ? 'dirt' : 'grass',
        gg = s.ground,
        gwB = Math.round(wb * 1.3);
      for (const [k, sd] of [['L', -1], ['R', 1]] as const) {
        const gk = gg ? gg[k] : undefined,
          base = sd < 0 ? gL.grass : gR.grass,
          ea = sd < 0 ? 0 : RR, eb = sd < 0 ? L : ST.W; // faixa fora da pista (até a zebra)
        if (gk === 'water') continue;
        if (gk === 'sea') {
          const xs = Math.round(x + sd * (w + SEA_OFF * wb));
          terrainRow('sand', y, x, wb, sd < 0 ? Math.max(0, xs) : eb === ST.W ? RR : RR, sd < 0 ? L : Math.min(ST.W, xs), zr, base);
          continue;
        }
        if (gk === 'gravel') {
          const ga = sd < 0 ? Math.max(0, L - gwB) : RR, gb = sd < 0 ? L : Math.min(ST.W, RR + gwB);
          terrainRow('gravel', y, x, wb, ga, gb, zr, (s.index >> 1) % 2 ? P.gravel : P.gravelD);
          terrainRow(tb, y, x, wb, sd < 0 ? ea : gb, sd < 0 ? ga : eb, zr, base);
          continue;
        }
        terrainRow(tb, y, x, wb, ea, eb, zr, base);
      }
    }
    // poço da cascata: água só entre a mureta (com folga, escondida atrás dela) e a encosta; a faixa entre a pista e a
    // mureta continua sendo chão, então quem encosta na mureta não passa por água
    if (s.cliff && !s.ground) {
      const wv = (s.index + Math.floor(ST.tGlobal * 3) >> 1) % 2;
      for (const [k, sd] of [['L', -1], ['R', 1]] as const) {
        if (s.cliff[k] !== 'rock') continue;
        const a = x + sd * (w + POOL_IN * wb), b = x + sd * (w + CLIFF_OFF * wb),
          A = Math.round(Math.max(0, Math.min(a, b))), B = Math.round(Math.min(ST.W, Math.max(a, b)));
        if (B > A) {
          ST.ctx.fillStyle = wv ? P.water : P.waterD;
          ST.ctx.fillRect(A, y, B - A, 1);
          ST.ctx.fillStyle = P.foam;
          ST.ctx.fillRect(sd < 0 ? B - 1 : A, y, 1, 1);
        }
      }
    }
    ST.ctx.fillStyle = gL.rumble;
    ST.ctx.fillRect(L, y, Lr - L, 1);
    ST.ctx.fillStyle = gR.rumble;
    ST.ctx.fillRect(Rr, y, RR - Rr, 1);
    if (c.check) {
      const n = 10,
        bw = (Rr - Lr) / n;
      for (let k = 0; k < n; k++) {
        const a = Math.round(Lr + k * bw),
          b = Math.round(Lr + (k + 1) * bw);
        ST.ctx.fillStyle = (k + s.index) % 2 ? P.white : P.black;
        ST.ctx.fillRect(a, y, b - a, 1);
      }
    } else {
      ST.ctx.fillStyle = gL.road!;
      ST.ctx.fillRect(Lr, y, xc - Lr, 1);
      ST.ctx.fillStyle = gR.road!;
      ST.ctx.fillRect(xc, y, Rr - xc, 1);
      if (s.canopy && ST.dark < 0.6) {
        // manchas de sol entre as folhas: algumas por segmento, em posições estáveis
        const h0 = (s.index * 2654435761) >>> 0,
          o = ((par === 'LIGHT' ? ST.COL.LIGHT : ST.COL.DARK)).road!;
        ST.ctx.fillStyle = o;
        for (let k = 0; k < 2; k++) {
          const h = (h0 >>> (k * 9)) & 511;
          if (h % 3) continue;
          const cu = (h / 511) * 1.7 - 0.85,
            hw = 0.07 + ((h >> 4) & 7) * 0.025,
            ea = Math.round(x + (cu - hw) * w),
            eb = Math.round(x + (cu + hw) * w);
          if (eb > ea) ST.ctx.fillRect(ea, y, eb - ea, 1);
        }
      }
      if (sun) {
        ST.ctx.fillStyle = sun;
        if (s.gallery! > 0) {
          const a = Math.round(x + w * 0.5);
          ST.ctx.fillRect(a, y, Rr - a, 1);
        } else {
          const b = Math.round(x - w * 0.5);
          ST.ctx.fillRect(Lr, y, b - Lr, 1);
        }
      }
      if (ST.cfg.groundTex && !c.check) roadRow(s, y, x, w, wb, rowZ(s, s.p2.screen.scale + (s.p1.screen.scale - s.p2.screen.scale) * t), gL.road!, gR.road!);
      // faixas contínuas: as duas linhas centrais acompanham o afunilamento; ao alargar, novas linhas nascem onde ficava a borda
      // ao afunilar abaixo de 100%, as duas linhas centrais convergem e viram uma só no centro (3 -> 2 faixas, completo em 70%)
      if (c.lane) {
        ST.ctx.fillStyle = c.lane;
        const wa = w / wb,
          f = clamp((wa - 0.7) / 0.3, 0, 1),
          inner = Math.min(1, wa) / 3 * f;
        if (inner * wb < lw) laneLine(x, 0, wa, wb, lw, y);else {
          laneLine(x, -inner, wa, wb, lw, y);
          laneLine(x, inner, wa, wb, lw, y);
        }
        if (wa > 1) {
          laneLine(x, -1, wa, wb, lw, y);
          laneLine(x, 1, wa, wb, lw, y);
        }
      }
    }
    if (s.pit) {
      const pa = Math.round(x + s.pit.a * wb),
        pb = Math.round(x + s.pit.b * wb),
        l1 = Math.max(1, Math.round(lw));
      if (!s.pit.walled) {
        // trecho conectado: asfalto contínuo da borda da pista até a faixa do box, zebra só por fora
        ST.ctx.fillStyle = gR.road!;
        ST.ctx.fillRect(Rr, y, pb - Rr, 1);
        ST.ctx.fillStyle = gR.rumble;
        ST.ctx.fillRect(pb, y, Math.round(r), 1);
        ST.ctx.fillStyle = P.lane;
        ST.ctx.fillRect(Rr, y, l1, 1);
      } else {
        ST.ctx.fillStyle = gR.road!;
        ST.ctx.fillRect(pa, y, pb - pa, 1);
        // área das baias entre a faixa do box e as garagens: asfalto mais escuro, divisória branca entre baias e marca amarela de parada
        if (s.garage !== undefined) {
          const pg = Math.round(x + (s.pit.b + GAR_OFF) * wb),
            k = s.garage % GAR_BAY;
          ST.ctx.fillStyle = mixHex(gR.road!, P.black, 0.14);
          ST.ctx.fillRect(pb, y, pg - pb, 1);
          if (k < 1) {
            ST.ctx.fillStyle = P.lane;
            ST.ctx.fillRect(pb, y, pg - pb, 1);
          } else if (k === 7) {
            ST.ctx.fillStyle = P.yel;
            ST.ctx.fillRect(Math.round(pb + (pg - pb) * 0.3), y, Math.max(1, Math.round((pg - pb) * 0.4)), 1);
          }
        }
        ST.ctx.fillStyle = P.lane;
        ST.ctx.fillRect(pa, y, l1, 1);
        ST.ctx.fillRect(pb - l1, y, l1, 1);
      }
    }
    // facho dos faróis sobre o asfalto: segue curvas e relevo porque é desenhado linha a linha na própria pista
    // facho reto, na direção do carro (centro da tela), mas desenhado nas linhas do asfalto: acompanha o relevo e some atrás das cristas.
    // só aparece à frente do carro (acima do capô na tela)
    // faixas de intensidade presas à distância real até o carro (não ao segmento): ficam estáveis na tela, sem tremular,
    // e o facho parece projetado no chão; perto do fim ele vai sumindo aos poucos
    if (ST.dark > 0.5 && y < ST.beamMaxY) {
      const cz = s.p2.camera.z + (s.p1.camera.z - s.p2.camera.z) * t,
        dist = cz - ST.PLAYER_Z;
      if (dist > -60 && dist < BEAM_LEN) {
        const k = clamp((ST.dark - 0.5) / 0.5, 0, 1),
          d = Math.max(0, dist) / BEAM_LEN,
          band = d < 0.18 ? 4 : d < 0.36 ? 3 : d < 0.56 ? 2 : d < 0.78 ? 1 : 0;
        const base = [[7, 6, 4], [14, 12, 8], [24, 21, 13], [36, 32, 19], [48, 42, 25]][band],
          sc = wb / (ROAD_W * ST.W / 2),
          hwB = sc * (150 + Math.max(0, dist) * 0.7) * ST.W / 2,
          cxB = ST.W / 2 + (ST.cfg.stack ? ST.yawV * 1.7 * (SLICES - 1) + sc * ST.yawV * 0.28 * Math.max(0, dist) * ST.W / 2 : 0);
        ST.ctx.globalCompositeOperation = 'lighter';
        for (const [f, m] of [[1, 0.35], [0.7, 0.35], [0.4, 0.4]]) {
          ST.ctx.fillStyle = toHex(base[0] * k * m * 1.6, base[1] * k * m * 1.6, base[2] * k * m * 1.6);
          ST.ctx.fillRect(Math.round(cxB - hwB * f), y, Math.round(hwB * f * 2), 1);
        }
        ST.ctx.globalCompositeOperation = 'source-over';
      }
    }
    if ((ST.cfg.fog || ST.dark > 0.02 || ST.warm > 0.02 || ambient().haze) && s.fog < 1 && (!s.tunnel || s.gallery)) {
      ST.ctx.globalAlpha = 1 - s.fog;
      ST.ctx.fillStyle = P.fog;
      ST.ctx.fillRect(0, y, ST.W, 1);
      ST.ctx.globalAlpha = 1;
    }
  }
}
export function laneLine(x: number, p: number, wa: number, wb: number, lw: number, y: number) {
  if (Math.abs(p) < wa - 0.06) ST.ctx.fillRect(Math.round(x + p * wb - lw / 2), y, Math.max(1, Math.round(lw)), 1);
}
export function rectC(x: number, y: number, w: number, h: number, c: string) {
  const X = Math.max(0, Math.round(x)),
    Y = Math.max(0, Math.round(y)),
    X2 = Math.min(ST.W, Math.round(x + w)),
    Y2 = Math.min(ST.H, Math.round(y + h));
  if (X2 > X && Y2 > Y) {
    ST.ctx.fillStyle = c;
    ST.ctx.fillRect(X, Y, X2 - X, Y2 - Y);
  }
}
/** Bordas do túnel na tela para uma ponta de segmento. */
export interface TunnelEdge { xl: number; xr: number; yf: number; top: number }
export function tGeom(p: SegPoint): TunnelEdge {
  const half = p.screen.w + WALL_GAP * p.screen.wb;
  return {
    xl: p.screen.x - half,
    xr: p.screen.x + half,
    yf: p.screen.y,
    top: p.screen.y - p.screen.scale * TUN_H * ST.H / 2
  };
}
// parede: trapézio vertical preenchido coluna a coluna (sem antisserrilhado, fica pixel art)
export function init() {
  ST.beamMaxY = 0;
}
