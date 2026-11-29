// Cenário 3D: túneis, muros, garagens, arquibancadas, ponte estaiada, viadutos e carros.
import { curModel, sliceStep } from "./carModels";
import { carBands, fxBegin, fxEnd } from "./carLight";
import type { CablePiece, SegPoint, Segment, WallPiece, WallStyle } from "../core/types";
import { ST } from "../core/state";
import { CAM_H, ROAD_W, SEG } from "../core/config";
import { clamp, lerp } from "../core/util";
import { P, mixHex } from "./palette";
import { GAL_STEP, TUN_H, TW, rectC, tGeom, type TunnelEdge } from "./road";
import { IMG, R, SKINS, mk, SLICES, ST_DEPTH, ST_HB, ST_HR, ST_HT, ST_ROWS, WHEEL_F, WHEEL_R, hashN } from "./sprites";
import { BRIDGE_DEPTH } from "../track/build";

// parede: trapézio vertical preenchido coluna a coluna (sem antisserrilhado, fica pixel art)
export function wallFill(xA: number, yfA: number, ytA: number, xB: number, yfB: number, ytB: number, col: string, clipY: number) {
  const d = xB - xA;
  if (Math.abs(d) < 1e-6) return;
  const x0 = Math.max(0, Math.ceil(Math.min(xA, xB))),
    x1 = Math.min(ST.W, Math.ceil(Math.max(xA, xB)));
  for (let x = x0; x < x1; x++) {
    const t = (x - xA) / d;
    const yf = Math.min(yfA + (yfB - yfA) * t, clipY),
      yt = Math.max(0, ytA + (ytB - ytA) * t);
    if (yf <= yt) continue;
    const Yt = Math.round(yt),
      Yf = Math.round(yf),
      Yb = Math.round(yf - (yfA + (yfB - yfA) * t - yt) * 0.12);
    ST.ctx.fillStyle = col;
    ST.ctx.fillRect(x, Yt, 1, Math.max(0, Math.min(Yb, Yf) - Yt));
    ST.ctx.fillStyle = TW.base;
    if (Yf > Yb) ST.ctx.fillRect(x, Math.max(Yb, Yt), 1, Yf - Math.max(Yb, Yt));
  }
}
export function ceilFill(a: TunnelEdge, b: TunnelEdge, col: string, light: boolean) {
  const d = b.top - a.top;
  if (d <= 0) return;
  const yA = Math.max(0, Math.ceil(a.top)),
    yB = Math.min(ST.H, Math.ceil(b.top));
  for (let y = yA; y < yB; y++) {
    const t = (y - a.top) / d,
      l = a.xl + (b.xl - a.xl) * t,
      r = a.xr + (b.xr - a.xr) * t;
    rectC(l, y, r - l, 1, col);
    if (light) {
      const m = (l + r) / 2,
        hw = (r - l) * 0.08;
      rectC(m - hw, y, Math.max(1, 2 * hw), 1, TW.light);
    }
  }
}
export function drawFacade(s: Segment, a: TunnelEdge) {
  const p = s.p1,
    sc = p.screen.scale,
    unit = sc * ST.W / 2,
    unitY = sc * ST.H / 2,
    yf = Math.min(p.screen.y, s.clip),
    bh = 180 * unitY,
    fr = 60 * unit;
  if (s.facade === 'mountain') {
    // encosta: domo de grama com faixas, a boca do túnel com moldura de concreto
    const HW = (a.xr - a.xl) / 2 + ROAD_W * 9 * unit,
      HH = (TUN_H + 5200) * unitY,
      base = p.screen.y;
    const y0 = Math.max(0, Math.ceil(base - HH)),
      y1 = Math.min(ST.H, Math.ceil(yf));
    for (let y = y0; y < y1; y++) {
      const k = (base - y) / HH,
        hw = HW * Math.sqrt(Math.max(0, 1 - k * k)),
        band = Math.floor((base - y) / (500 * unitY)) % 2;
      const col = k > 0.86 ? P.leaf1 : band ? P.hill : P.hillL,
        L = p.screen.x - hw,
        Rr = p.screen.x + hw;
      if (y >= a.top - bh - 40 * unitY) {
        rectC(L, y, a.xl - fr - L, 1, col);
        rectC(a.xr + fr, y, Rr - a.xr - fr, 1, col);
      } else rectC(L, y, Rr - L, 1, col);
    }
    rectC(a.xl - fr, a.top - bh - 40 * unitY, a.xr - a.xl + 2 * fr, bh + 40 * unitY + 1, TW.fac);
    rectC(a.xl - fr, a.top, fr, yf - a.top, TW.fac);
    rectC(a.xr, a.top, fr, yf - a.top, TW.fac);
  } else {
    const ext = (a.xr - a.xl) / 2 + ROAD_W * 5 * unit,
      ftop = p.screen.y - (TUN_H + 1800) * unitY,
      L = p.screen.x - ext,
      Rr = p.screen.x + ext;
    rectC(L, ftop, a.xl - L, yf - ftop, TW.fac);
    rectC(a.xr, ftop, Rr - a.xr, yf - ftop, TW.fac);
    rectC(a.xl, ftop, a.xr - a.xl, a.top - ftop + 1, TW.fac);
    // juntas do concreto só nas laterais e acima da faixa zebrada: nada cruza a abertura
    for (let k = 1; k < 9; k++) {
      const ly = ftop + k * 400 * unitY,
        lh = Math.max(1, 30 * unitY);
      rectC(L, ly, a.xl - fr - L, lh, TW.facD);
      rectC(a.xr + fr, ly, Rr - a.xr - fr, lh, TW.facD);
      if (ly + lh < a.top - bh) rectC(a.xl - fr, ly, a.xr - a.xl + 2 * fr, lh, TW.facD);
    }
    rectC(a.xl - fr, a.top - bh, fr, yf - a.top + bh, TW.facD);
    rectC(a.xr, a.top - bh, fr, yf - a.top + bh, TW.facD);
  }
  const n = 12,
    bw = (a.xr - a.xl) / n;
  for (let k = 0; k < n; k++) rectC(a.xl + k * bw, a.top - bh, bw + 1, bh + 1, k % 2 ? P.black : P.gold);
}
// barreiras de concreto contínuas: planos verticais desenhados coluna a coluna entre o início e o fim de cada trecho
export const BAR_H = 300;
export function barrierFill(p1: SegPoint, p2: SegPoint, off: number, s: Segment) {
  const xa = p1.screen.x + off * p1.screen.wb,
    xb = p2.screen.x + off * p2.screen.wb,
    ya = p1.screen.y,
    yb = p2.screen.y;
  const ta = ya - p1.screen.scale * BAR_H * ST.H / 2,
    tb = yb - p2.screen.scale * BAR_H * ST.H / 2,
    d = xb - xa,
    par = Math.floor(s.index / ST.RUMBLE) % 2;
  let x0 = Math.ceil(Math.min(xa, xb)),
    x1 = Math.ceil(Math.max(xa, xb));
  if (x1 - x0 < 1) {
    x1 = x0 + 1;
  }
  x0 = Math.max(0, x0);
  x1 = Math.min(ST.W, x1);
  for (let x = x0; x < x1; x++) {
    const t = Math.abs(d) < 1e-6 ? 0 : clamp((x - xa) / d, 0, 1),
      yf = Math.min(ya + (yb - ya) * t, s.clip),
      yt = Math.max(0, ta + (tb - ta) * t);
    if (yf <= yt) continue;
    const Yt = Math.round(yt),
      Yf = Math.round(yf),
      hgt = Yf - Yt,
      st = Math.round(hgt * 0.45);
    ST.ctx.fillStyle = par ? P.rock : P.rockL;
    ST.ctx.fillRect(x, Yt, 1, hgt);
    ST.ctx.fillStyle = P.rockD;
    ST.ctx.fillRect(x, Yf - Math.max(1, Math.round(hgt * 0.18)), 1, Math.max(1, Math.round(hgt * 0.18)));
    if (hgt >= 4) {
      ST.ctx.fillStyle = P.orange;
      ST.ctx.fillRect(x, Yt + st, 1, Math.max(1, Math.round(hgt * 0.12)));
    }
    ST.ctx.fillStyle = P.white;
    ST.ctx.fillRect(x, Yt, 1, 1);
    if (hgt >= 6 && (x + Yt) % 2 === 0) {
      ST.ctx.fillStyle = P.rockD;
      ST.ctx.fillRect(x, Yt + 2, 1, 1); // sombra sob a capa
    }
  }
}
/** altura do prédio dos boxes: 9 m (portões de ~5 m e um andar de cima com janelas) */
export const GAR_H = 1800;
export const GAR_OFF = 0.5;
export const GAR_DEPTH = 1.6;
export const GAR_BAY = 13;
export function garageFill(s: Segment) {
  const q = s.pit!,
    gi = s.garage!,
    off = q.b + GAR_OFF,
    p1 = s.p1,
    p2 = s.p2;
  const xa = p1.screen.x + off * p1.screen.wb,
    xb = p2.screen.x + off * p2.screen.wb,
    ya = p1.screen.y,
    yb = p2.screen.y;
  const ta = ya - p1.screen.scale * GAR_H * ST.H / 2,
    tb = yb - p2.screen.scale * GAR_H * ST.H / 2,
    d = xb - xa,
    k = gi % GAR_BAY,
    pillar = k < 2,
    bayN = Math.floor(gi / GAR_BAY);
  let x0 = Math.ceil(Math.min(xa, xb)),
    x1 = Math.ceil(Math.max(xa, xb));
  if (x1 - x0 < 1) x1 = x0 + 1;
  x0 = Math.max(0, x0);
  x1 = Math.min(ST.W, x1);
  for (let x = x0; x < x1; x++) {
    const t = Math.abs(d) < 1e-6 ? 0 : clamp((x - xa) / d, 0, 1),
      yfl = ya + (yb - ya) * t,
      yf = Math.min(yfl, s.clip),
      yt = Math.max(0, ta + (tb - ta) * t);
    if (yf <= yt) continue;
    const Yt = Math.round(yt),
      Yf = Math.round(yf),
      h = yfl - (ta + (tb - ta) * t),
      Yd = Math.round(yfl - h * 0.55),
      Ys = Math.round(yfl - h * 0.66);
    ST.ctx.fillStyle = P.white;
    ST.ctx.fillRect(x, Yt, 1, Yf - Yt); // fachada
    // andar de cima: faixa de janelas com montantes (o lado de cima reflete o céu)
    const Yw0 = Math.round(yfl - h * 0.92), Yw1 = Math.round(yfl - h * 0.74);
    if (Yw1 > Yw0 && (h < 30 || Math.floor((x - xa) / Math.max(1, Math.abs(d)) * 6) % 6 !== 0)) {
      ST.ctx.fillStyle = P.glassD;
      ST.ctx.fillRect(x, Yw0, 1, Yw1 - Yw0);
      ST.ctx.fillStyle = P.glass;
      ST.ctx.fillRect(x, Yw0, 1, Math.max(1, Math.round((Yw1 - Yw0) * 0.3)));
    }
    ST.ctx.fillStyle = P.rockL;
    ST.ctx.fillRect(x, Yw1, 1, Math.max(1, Math.round(h * 0.03))); // laje entre os andares
    // beiral: a altura vem do topo real (sem o recorte em 0); perto da câmera o topo fica acima da tela e o beiral
    // não pode descer junto (era a 'cunha escura' no canto de cima, dentro da faixa do box)
    const Ye = Math.round(ta + (tb - ta) * t + Math.max(1, h * 0.04));
    if (Ye > Yt) {
      ST.ctx.fillStyle = P.dark;
      ST.ctx.fillRect(x, Yt, 1, Ye - Yt); // beiral
    }
    if (h > 20 && Ye >= 0 && (x + Ye) % 2 === 0) {
      ST.ctx.fillStyle = P.rockL;
      ST.ctx.fillRect(x, Ye, 1, 1); // sombra do beiral na fachada
    }
    ST.ctx.fillStyle = bayN % 2 ? P.pur : P.purL;
    ST.ctx.fillRect(x, Ys, 1, Math.max(1, Math.round(h * 0.08))); // faixa da equipe
    if (pillar) {
      ST.ctx.fillStyle = P.rockL;
      ST.ctx.fillRect(x, Yd, 1, Math.max(0, Yf - Yd));
    } else if (Yf > Yd) {
      ST.ctx.fillStyle = P.dark;
      ST.ctx.fillRect(x, Yd, 1, Yf - Yd); // porta aberta: interior
      ST.ctx.fillStyle = ST.dark > 0.4 ? ST.P_DAY.lamp : P.gold;
      ST.ctx.fillRect(x, Yd, 1, Math.max(1, Math.round(h * 0.03))); // luz do teto
      ST.ctx.fillStyle = P.black;
      ST.ctx.fillRect(x, Math.round(yfl - h * 0.08), 1, Math.max(0, Yf - Math.round(yfl - h * 0.08)));
    }
    ST.ctx.fillStyle = P.rockD;
    ST.ctx.fillRect(x, Yf - 1, 1, 1);
  }
  // ponta do prédio (vista de frente) no começo e no fim: empena em meia-sombra, com os mesmos andares da fachada,
  // beiral com sombra em xadrez, porta de serviço, janelas do andar de cima e tubo de descida de água
  if (s.garage === 0 || s.garageEnd) {
    const p = s.garageEnd ? p2 : p1,
      X = p.screen.x + off * p.screen.wb,
      X2 = p.screen.x + (off + GAR_DEPTH) * p.screen.wb,
      Wd = X2 - X,
      yb2 = Math.min(p.screen.y, s.clip),
      top = p.screen.y - p.screen.scale * GAR_H * ST.H / 2,
      hh = p.screen.y - top,
      yfl = p.screen.y,
      eave = Math.max(1, hh * 0.04);
    if (yb2 > top) {
      rectC(X, top, Wd, yb2 - top, P.rockL);
      rectC(X, top, Wd, eave, P.dark);
      rectC(X, top, Wd, Math.max(1, eave * 0.3), P.rock);
      for (let xx = Math.ceil(X); xx < X2; xx += 2) rectC(xx, top + eave, 1, 1, P.rock);
      // andar de cima: janelas como as da fachada
      const w0 = yfl - hh * 0.92, w1 = yfl - hh * 0.74;
      for (let k = 0; k < 3; k++) {
        const wx = X + Wd * (0.1 + k * 0.3), ww = Wd * 0.22;
        rectC(wx, w0, ww, w1 - w0, P.glassD);
        rectC(wx, w0, ww, Math.max(1, (w1 - w0) * 0.3), P.glass);
        rectC(wx + ww - Math.max(1, ww * 0.1), w0, Math.max(1, ww * 0.1), w1 - w0, P.rock);
      }
      rectC(X, w1, Wd, Math.max(1, hh * 0.03), P.rock); // laje
      rectC(X, yfl - hh * 0.66, Wd, Math.max(1, hh * 0.08), mixHex(P.pur, P.black, 0.2)); // faixa da equipe, na sombra
      // porta de serviço e tubo de descida
      const dx = X + Wd * 0.55, dw = Wd * 0.22, dt = yfl - hh * 0.42;
      if (yb2 > dt) {
        rectC(dx, dt, dw, yb2 - dt, P.dark);
        rectC(dx + dw * 0.15, dt + hh * 0.04, dw * 0.7, hh * 0.12, P.glassD);
      }
      rectC(X + Wd * 0.04, top + eave, Math.max(1, Wd * 0.025), yb2 - top - eave, P.rock);
      rectC(X, yb2 - Math.max(1, hh * 0.05), Wd, Math.max(1, hh * 0.05), P.rockD); // base
    }
  }
}
// arquibancada de lado para a pista, elevada sobre um muro com patrocínios e com a área da torcida inclinada
// (degraus sobem para longe da pista), cobertura e colunas. Desenhada por segmento, como as garagens.
// polígono convexo preenchido por linhas (sem antisserrilhado), recortado pelo relevo (clipY)
export function polyFill(pts: number[][], col: string, clipY: number) {
  let y0 = Infinity,
    y1 = -Infinity;
  for (const p of pts) {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  // rasterização conservadora: cada linha cobre tudo o que o polígono toca na faixa [y, y+1) — polígonos finos não somem nem abrem frestas
  const Y0 = Math.max(0, Math.floor(y0)),
    Y1 = Math.min(clipY, ST.H, Math.ceil(y1));
  if (Y1 <= Y0) return;
  ST.ctx.fillStyle = col;
  const n = pts.length;
  for (let y = Y0; y < Y1; y++) {
    let a = Infinity,
      b = -Infinity;
    for (let i = 0; i < n; i++) {
      const P1 = pts[i],
        P2 = pts[(i + 1) % n],
        ya = Math.min(P1[1], P2[1]),
        yb = Math.max(P1[1], P2[1]),
        lo = Math.max(y, ya),
        hi = Math.min(y + 1, yb);
      if (lo > hi) continue;
      if (yb - ya < 1e-6) {
        a = Math.min(a, P1[0], P2[0]);
        b = Math.max(b, P1[0], P2[0]);
        continue;
      }
      const xl = P1[0] + (lo - P1[1]) / (P2[1] - P1[1]) * (P2[0] - P1[0]),
        xh = P1[0] + (hi - P1[1]) / (P2[1] - P1[1]) * (P2[0] - P1[0]);
      a = Math.min(a, xl, xh);
      b = Math.max(b, xl, xh);
    }
    if (b >= a) {
      const A = Math.max(0, Math.round(a)),
        B = Math.min(ST.W, Math.max(Math.round(b), Math.round(a) + 1));
      if (B > A) ST.ctx.fillRect(A, y, B - A, 1);
    }
  }
}
// muro com faixas de patrocínio: amostra a textura coluna a coluna ao longo do trecho
export function bannerWall(s: Segment, off: number, h0: number, h1: number, band0: number, band1: number, clipY: number) {
  const p1 = s.p1,
    p2 = s.p2,
    xa = p1.screen.x + off * p1.screen.wb,
    xb = p2.screen.x + off * p2.screen.wb,
    d = xb - xa;
  let x0 = Math.ceil(Math.min(xa, xb)),
    x1 = Math.ceil(Math.max(xa, xb));
  if (x1 - x0 < 1) x1 = x0 + 1;
  x0 = Math.max(0, x0);
  x1 = Math.min(ST.W, x1);
  for (let x = x0; x < x1; x++) {
    const t = Math.abs(d) < 1e-6 ? 0 : clamp((x - xa) / d, 0, 1),
      sc = lerp(p1.screen.scale, p2.screen.scale, t),
      yb = lerp(p1.screen.y, p2.screen.y, t),
      k = sc * ST.H / 2;
    const yA = yb - h1 * k,
      yB = yb - h0 * k,
      bA = yb - band1 * k,
      bB = yb - band0 * k;
    const top = Math.max(0, Math.round(yA)),
      bot = Math.min(clipY, Math.round(yB));
    if (bot <= top) continue;
    ST.ctx.fillStyle = P.dark;
    ST.ctx.fillRect(x, top, 1, bot - top);
    const u = (s.index + t) * SEG / 1400,
      bi = Math.floor(u),
      img = IMG.banners[(bi % IMG.banners.length + IMG.banners.length) % IMG.banners.length],
      fr = off > 0 ? 1 - (u - bi) : u - bi,
      sx = Math.min(img.width - 1, Math.floor(fr * img.width));
    const ba = Math.round(bA),
      bb = Math.min(clipY, Math.round(bB));
    if (bb > ba) ST.ctx.drawImage(img, sx, 0, 1, img.height, x, ba, 1, Math.round(bB) - ba);
  }
}
export function colBand(s: Segment, off: number, h0: number, h1: number, col: string, top: string, clipY: number) {
  const p1 = s.p1,
    p2 = s.p2,
    xa = p1.screen.x + off * p1.screen.wb,
    xb = p2.screen.x + off * p2.screen.wb,
    d = xb - xa;
  let x0 = Math.ceil(Math.min(xa, xb)),
    x1 = Math.ceil(Math.max(xa, xb));
  if (x1 - x0 < 1) x1 = x0 + 1;
  x0 = Math.max(0, x0);
  x1 = Math.min(ST.W, x1);
  for (let x = x0; x < x1; x++) {
    const t = Math.abs(d) < 1e-6 ? 0 : clamp((x - xa) / d, 0, 1),
      sc = lerp(p1.screen.scale, p2.screen.scale, t),
      yb = lerp(p1.screen.y, p2.screen.y, t),
      k = sc * ST.H / 2;
    const a = Math.round(yb - h1 * k),
      hh = Math.max(1, Math.round((h1 - h0) * k));
    if (a >= clipY || a + hh <= 0) continue;
    ST.ctx.fillStyle = col;
    ST.ctx.fillRect(x, a, 1, Math.min(hh, clipY - a));
    if (top && hh >= 3) {
      ST.ctx.fillStyle = top;
      ST.ctx.fillRect(x, a, 1, 1);
    }
  }
}
// de perto, a área da torcida é um único preenchimento com a textura mapeada no trecho (bem mais leve que desenhar cada torcedor)
export function crowdQuad(A: number[], B: number[], C: number[], D: number[], idx: number, wave: number, clip: number) {
  if ([A, B, C, D].some(q => !(Math.abs(q[0]) < 2e4 && Math.abs(q[1]) < 2e4))) return polyFill([A, B, C, D], P.rock, clip);
  if (ST.crowdPatSrc !== IMG.crowdMip) {
    ST.crowdPatSrc = IMG.crowdMip;
    ST.crowdPats = IMG.crowdMip.map(fr => fr.map(col => col.map(img => ST.ctx.createPattern(img, 'repeat'))));
  }
  // escolhe o nível de detalhe pelo tamanho na tela de um trecho (ao longo da pista) e de um degrau (na subida)
  const lu = Math.hypot(B[0] - A[0], B[1] - A[1]),
    lv = Math.hypot(A[0] - D[0], A[1] - D[1]),
    Lu = 0,
    Lv = 0;
  const pat = ST.crowdPats![wave][Lu][Lv];
  if (!pat || !pat.setTransform) return polyFill([A, B, C, D], P.rock, clip);
  const tw = 320 >> Lu,
    th = 56 >> Lv,
    sw = 40 / (1 << Lu),
    u0 = idx % 8 * sw,
    a = (B[0] - A[0]) / sw,
    b = (B[1] - A[1]) / sw,
    c = (A[0] - D[0]) / th,
    d = (A[1] - D[1]) / th;
  pat.setTransform(new DOMMatrix([a, b, c, d, D[0] - u0 * a, D[1] - u0 * b]));
  // avança no máximo 1,5 px sobre o trecho de trás (antes era proporcional e, bem perto da câmera, atravessava a pista)
  const e1 = 1.5 / Math.max(lu, 1),
    e2 = 1.5 / Math.max(Math.hypot(C[0] - D[0], C[1] - D[1]), 1),
    Bx = B[0] + (B[0] - A[0]) * e1,
    By = B[1] + (B[1] - A[1]) * e1,
    Cx = C[0] + (C[0] - D[0]) * e2,
    Cy = C[1] + (C[1] - D[1]) * e2;
  const needClip = Math.max(A[1], B[1]) > clip;
  if (needClip) {
    ST.ctx.save();
    ST.ctx.beginPath();
    ST.ctx.rect(0, 0, ST.W, clip);
    ST.ctx.clip();
  }
  ST.ctx.fillStyle = pat;
  ST.ctx.beginPath();
  ST.ctx.moveTo(A[0], A[1]);
  ST.ctx.lineTo(Bx, By);
  ST.ctx.lineTo(Cx, Cy);
  ST.ctx.lineTo(D[0], D[1]);
  ST.ctx.closePath();
  ST.ctx.fill();
  if (needClip) ST.ctx.restore();
}
/** Cores da torcida (guia de estilo: apagadas; as 10 últimas para as fileiras na sombra da cobertura), refeitas quando a paleta muda. */
let crowdKey = '', crowdC: string[] = [];
function crowdCols() {
  const k = P.red + P.rock + P.dark;
  if (k !== crowdKey) {
    crowdKey = k;
    const base = [P.red, P.yel, P.blu, P.grn, P.white, P.orange, P.purL, P.glass, P.gold, P.rumR].map(c => mixHex(c, P.rock, 0.42));
    crowdC = base.concat(base.map(c => mixHex(c, P.dark, 0.45)));
  }
  return crowdC;
}
export function standFill(s: Segment) {
  const st = s.stand!,
    sd = st.side,
    p1 = s.p1,
    p2 = s.p2,
    clip = s.clip;
  const base = Math.max(1, s.p1.world.w || 1) + 0.75,
    oIn = sd * base,
    oOut = sd * (base + ST_DEPTH);
  const V = (p: SegPoint, o: number, h: number) => [p.screen.x + o * p.screen.wb, p.screen.y - p.screen.scale * h * ST.H / 2];
  // muro elevado com patrocínios
  bannerWall(s, oIn, 0, ST_HB, ST_HB * 0.18, ST_HB * 0.82, clip);
  // parede do fundo, sob a cobertura
  polyFill([V(p1, oOut, ST_HT), V(p2, oOut, ST_HT), V(p2, oOut, ST_HR), V(p1, oOut, ST_HR)], P.rockD, clip);
  // degraus inclinados com a torcida — nível de detalhe pela altura da arquibancada na tela:
  // longe: área inclinada + faixas de torcida; médio: + linhas dos degraus; perto: torcedores individuais
  const hs = p1.screen.scale * ST_HT * ST.H / 2,
    near = hs > 28,
    mid = hs > 12;
  const shirts = crowdCols(),
    sk = near ? SKINS.map(c => ST.dark > 0 ? mixHex(c, P.black, ST.dark * 0.55) : c) : null,
    wave = Math.floor(ST.tGlobal * 2.5) % 2;
  // muito perto (a textura aparece ampliada): um preenchimento com a textura; perto: um polígono por torcedor; longe: faixas
  const qA = V(p1, oIn, ST_HB),
    qB = V(p2, oIn, ST_HB),
    qC = V(p2, oOut, ST_HT),
    qD = V(p1, oOut, ST_HT);
  const tex = near && Math.hypot(qB[0] - qA[0], qB[1] - qA[1]) >= 40 && Math.hypot(qA[0] - qD[0], qA[1] - qD[1]) >= 56;
  if (tex) crowdQuad(qA, qB, qC, qD, s.index, wave, clip);else polyFill([qA, qB, qC, qD], P.rock, clip);
  const L = (P1: number[], P2: number[], t: number) => [lerp(P1[0], P2[0], t), lerp(P1[1], P2[1], t)];
  for (let r = ST_ROWS - 1; r >= 0; r--) {
    const f0 = r / ST_ROWS,
      f1 = (r + 1) / ST_ROWS,
      o0 = lerp(oIn, oOut, f0),
      o1 = lerp(oIn, oOut, f1),
      h0 = lerp(ST_HB, ST_HT, f0),
      h1 = lerp(ST_HB, ST_HT, f1);
    const A = V(p1, o0, h0),
      B = V(p2, o0, h0),
      C = V(p2, o1, h1),
      D = V(p1, o1, h1);
    if (tex) continue;
    if (near) {
      for (let c = 0; c < 5; c++) {
        const pi = s.index * 5 + c;
        if (hashN(pi, r) > 0.82) continue;
        const ta = (c + 0.15) / 5,
          tb = (c + 0.85) / 5;
        const a0 = L(A, B, ta),
          b0 = L(A, B, tb),
          a1 = L(D, C, ta),
          b1 = L(D, C, tb);
        const h = hashN(r, pi),
          skc = sk![Math.floor(h * 4)];
        polyFill([L(a0, a1, 0.12), L(b0, b1, 0.12), L(b0, b1, 0.62), L(a0, a1, 0.62)], shirts[(r >= ST_ROWS - 2 ? 10 : 0) + Math.floor(hashN(pi + 7, r) * 10)], clip);
        polyFill([L(a0, a1, 0.62), L(b0, b1, 0.62), L(b0, b1, 0.9), L(a0, a1, 0.9)], skc, clip);
        if (hs > 60 && h > 0.68 && wave ^ pi & 1) polyFill([L(a0, a1, 0.9), L(L(a0, b0, 0.3), L(a1, b1, 0.3), 0.9), L(L(a0, b0, 0.3), L(a1, b1, 0.3), 1.25), L(a0, a1, 1.25)], skc, clip);
      }
    } else {
      const h = hashN(s.index, r);
      polyFill([L(A, D, 0.2), L(B, C, 0.2), L(B, C, 0.75), L(A, D, 0.75)], shirts[(r >= ST_ROWS - 2 ? 10 : 0) + Math.floor(h * 10)], clip);
    }
    if (mid) polyFill([A, B, L(B, C, 0.1), L(A, D, 0.1)], P.rockD, clip);
  }
  // cobertura vista de baixo e a borda frontal
  const rIn = lerp(oIn, oOut, 0.15);
  polyFill([V(p1, rIn, ST_HR), V(p2, rIn, ST_HR), V(p2, oOut, ST_HR), V(p1, oOut, ST_HR)], P.dark, clip);
  // borda da cobertura desenhada coluna a coluna com pelo menos 1 px: não some nem pisca à distância
  colBand(s, rIn, ST_HR, ST_HR + 260, P.purD, P.purL, clip);
  // colunas da cobertura a cada 14 segmentos
  if (st.k % 14 === 0) {
    const a = V(p1, rIn, ST_HR),
      b = V(p1, rIn, lerp(ST_HB, ST_HT, 0.15)),
      w = Math.max(1, p1.screen.scale * 90 * ST.W / 2);
    rectC(a[0] - w / 2, a[1], w, b[1] - a[1], P.rockD);
  }
  // ponta do bloco (perfil dos degraus), só a que fica de frente para quem chega
  if (st.k === 0) polyFill([V(p1, oIn, 0), V(p1, oIn, ST_HB), V(p1, oOut, ST_HT), V(p1, oOut, ST_HR + 260), V(p1, oOut, 0)], P.rock, clip);
}
// muros laterais: concreto (com faixa de patrocínio), paredão de pedra, cascata, guard-rail metálico, desenhados como
// planos verticais coluna a coluna. Estilo do guia: capa do muro pegando luz, sombra em xadrez sob a capa, juntas entre
// placas, base escura junto ao chão.
export const SIDE_WALL: Record<WallStyle, { h: number; off: number }> = {
  wall: { h: 420, off: 0.24 },
  rock: { h: 2600, off: 0.3 },
  /** cascata: o que colide é a mureta de proteção junto à pista; o paredão fica CLIFF_OFF mais longe, com um poço no vão */
  falls: { h: 230, off: 0.24 },
  rail: { h: 200, off: 0.22 },
  /** guard-rail da área de escape, mais longe da pista (RUNOFF_OFF em track/build.ts) */
  runoff: { h: 200, off: 0.75 },
  plain: { h: 420, off: 0.24 },
  /** cânion: como a cascata, a mureta colide e o paredão de arenito fica afastado (cliff 'sand') */
  canyon: { h: 230, off: 0.24 }
};
/** número pseudoaleatório estável por bloco de pedra */
const hh32 = (a: number, b: number) => {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return (h ^ h >>> 16) >>> 0;
};
export function sideWallFill(s: Segment, sd: number, cfgW: WallPiece) {
  const st = SIDE_WALL[cfgW.style],
    w = Math.max(1, s.p1.world.w || 1),
    off = sd * (w + st.off),
    p1 = s.p1,
    p2 = s.p2,
    g = ST.ctx;
  const xa = p1.screen.x + off * p1.screen.wb,
    xb = p2.screen.x + off * p2.screen.wb,
    d = xb - xa,
    par = Math.floor(s.index / ST.RUMBLE) % 2;
  let x0 = Math.ceil(Math.min(xa, xb)),
    x1 = Math.ceil(Math.max(xa, xb));
  if (x1 - x0 < 1) x1 = x0 + 1;
  x0 = Math.max(0, x0);
  x1 = Math.min(ST.W, x1);
  const concL = mixHex(P.rock, P.rockL, 0.5);
  const fill = (c: string, x: number, y: number, h: number) => {
    if (h > 0) {
      g.fillStyle = c;
      g.fillRect(x, y, 1, h);
    }
  };
  for (let x = x0; x < x1; x++) {
    const t = Math.abs(d) < 1e-6 ? 0 : clamp((x - xa) / d, 0, 1),
      sc = lerp(p1.screen.scale, p2.screen.scale, t),
      yb = lerp(p1.screen.y, p2.screen.y, t),
      hh = sc * st.h * ST.H / 2;
    const top = Math.max(0, Math.round(yb - hh)),
      bot = Math.min(s.clip, Math.round(yb));
    if (bot <= top) continue;
    const H0 = bot - top,
      u = s.index + t; // posição ao longo da pista, em segmentos
    const sty = cfgW.style;
    if (sty === 'rock') {
      // paredão de pedra em blocos irregulares: cada bloco tem um tom (luz de cima), topo com mato
      const rows = 7,
        bu = Math.floor(u / 2);
      for (let r = 0; r < rows; r++) {
        const ya = Math.round(yb - hh * (1 - r / rows)),
          yb2 = Math.round(yb - hh * (1 - (r + 1) / rows)),
          h = hh32(bu + (r % 2 ? 7 : 0), r) % 6,
          c = h < 2 ? P.rockL : h < 4 ? P.rock : P.rockD;
        const Ya = Math.max(top, ya), Yb = Math.min(bot, yb2);
        fill(c, x, Ya, Yb - Ya);
        if (Yb - Ya > 3) fill(mixHex(P.rockD, P.black, 0.25), x, Yb - 1, 1); // junta (sombra sob o bloco)
      }
      if (hh32(Math.floor(u * 2), 3) % 3 === 0) fill(mixHex(P.rockD, P.black, 0.2), x, top, H0); // fendas verticais
      fill(P.rockL, x, top, Math.max(1, Math.round(H0 * 0.03)));
      if (hh32(Math.floor(u), 11) % 3 !== 0) fill(hh32(Math.floor(u), 12) % 2 ? P.leaf0 : P.leaf1, x, top, Math.max(1, Math.round(H0 * (0.05 + (hh32(Math.floor(u * 2), 5) % 5) * 0.015))));
    } else if (sty === 'rail' || sty === 'runoff') {
      // guard-rail: lâmina dupla onda no terço de cima (reflexo, claro, vinco, sombra) e postes até o chão
      const post = Math.floor(u * 2) % 4 === 0;
      if (post) fill(P.dark, x, top, H0);
      const b0 = top + Math.round(H0 * 0.1),
        bh = Math.max(2, Math.round(H0 * 0.42));
      fill(P.rockL, x, b0, bh);
      fill(P.white, x, b0, 1);
      fill(P.rock, x, b0 + Math.round(bh * 0.45), Math.max(1, Math.round(bh * 0.15)));
      fill(P.rockD, x, b0 + bh - Math.max(1, Math.round(bh * 0.2)), Math.max(1, Math.round(bh * 0.2)));
      if (!post && (x + b0 + bh) % 2 === 0) fill(P.black, x, b0 + bh, 1); // sombra da lâmina
      if (sty === 'runoff' && post && H0 > 6) fill(P.rumR, x, top, Math.max(1, Math.round(H0 * 0.08)));
    } else {
      // concreto: placas alternando o tom, capa clara com sombra em xadrez, juntas, base escura
      if (H0 < 5) {
        // de longe (poucos pixels de altura): só o corpo e a aresta clara
        fill(par ? P.rock : concL, x, top, H0);
        fill(P.white, x, top, 1);
        continue;
      }
      fill(par ? P.rock : concL, x, top, H0);
      const cap = Math.max(1, Math.round(H0 * 0.07));
      fill(P.rockL, x, top, cap);
      fill(P.white, x, top, 1);
      if ((x + top) % 2 === 0) fill(P.rockD, x, top + cap, 1);
      if ((u * 0.25) % 1 < 0.06) fill(P.rockD, x, top + cap, H0 - cap); // junta entre placas
      fill(P.rockD, x, bot - Math.max(1, Math.round(H0 * 0.12)), Math.max(1, Math.round(H0 * 0.12)));
      const ba = Math.round(top + H0 * 0.25),
        bb = Math.round(top + H0 * 0.75);
      if (sty === 'plain' || sty === 'falls' || sty === 'canyon') {
        if (bb > ba) fill(P.rockD, x, Math.round(top + H0 * 0.55), Math.max(1, Math.round(H0 * 0.08)));
      } else if (bb > ba) {
        const uu = u * SEG / 1400,
          bi = Math.floor(uu),
          img = IMG.banners[(bi % IMG.banners.length + IMG.banners.length) % IMG.banners.length],
          fr = sd > 0 ? 1 - (uu - bi) : uu - bi;
        g.drawImage(img, Math.min(img.width - 1, Math.floor(fr * img.width)), 0, 1, img.height, x, ba, 1, bb - ba);
        if ((x + ba) % 2 === 0) fill(P.black, x, ba, 1);
      }
    }
  }
}
// ---------- Cascata: encosta de pedra com quedas d'água ----------
// A encosta fica CLIFF_OFF larguras de pista além da mureta, com um poço no vão. A crista é orgânica (ruído em três
// escalas, com picos e selas) e a face tem volume: facetas inclinadas iluminadas de cima à esquerda, estratos
// ondulados, fendas, base úmida e mato no alto. Nas pontas do trecho, a encosta continua para fora como o flanco de uma
// montanha até a borda da tela. As quedas saem de um entalhe na crista.
export const CLIFF_OFF = 1.7;
export const FALLS_EVERY = 44;
export function fallsGeom(idx: number) {
  const w = 12 + hh32(idx, 1) % 9;               // 12 a 20 m de largura na base
  const s0 = 4 + hh32(idx, 2) % (FALLS_EVERY - w - 8);
  return { s0, w };
}
/** ruído suave 1D (valor interpolado), 0..1 */
function vnoise(x: number, seed: number) {
  const i = Math.floor(x), f = x - i, a = hh32(i, seed) / 4294967296, b = hh32(i + 1, seed) / 4294967296, t = f * f * (3 - 2 * f);
  return a + (b - a) * t;
}
/** altura da crista da encosta (unidades do mundo) na posição u (segmentos) */
export function cliffH(u: number, sand = false) {
  if (sand) return 3800 + 2600 * vnoise(u / 30, 141) + 1100 * vnoise(u / 9, 142) + 250 * vnoise(u / 2.2, 143);
  let h = 3400 + 2200 * vnoise(u / 26, 91) + 900 * vnoise(u / 8, 92) + 300 * vnoise(u / 2.5, 93);
  // entalhe da crista por onde a água passa
  const idx = Math.floor(u / FALLS_EVERY), G = fallsGeom(idx), c = idx * FALLS_EVERY + G.s0 + G.w / 2,
    d = (u - c) / (G.w * 0.45);
  h -= 900 * Math.exp(-d * d);
  return h;
}
function cliffTone(u: number, v: number, x: number, y: number, flank = false, sand = false) {
  if (sand) return sandTone(u, v, x, y, flank);
  // manchas orgânicas: dois ruídos inclinados em sentidos opostos (blocos de rocha com volume), tons com xadrez na
  // transição; arestas claras no alto de cada bloco (luz de cima) e fendas escuras
  const n = vnoise(u * 0.8 + v * 4.1, 110) * 0.55 + vnoise(u * 0.33 - v * 7.3, 111) * 0.3 + vnoise(u * 2.1 + v * 13, 112) * 0.15,
    dith = (x + y) & 1 ? 0.025 : -0.025,
    m = n + dith;
  let c = m > 0.64 ? P.rockL : m > 0.46 ? P.rock : m > 0.3 ? P.rockD : mixHex(P.rockD, P.black, 0.3);
  // aresta clara: logo acima de uma mudança de bloco para mais escuro
  const nUp = vnoise(u * 0.8 + (v + 0.02) * 4.1, 110) * 0.55 + vnoise(u * 0.33 - (v + 0.02) * 7.3, 111) * 0.3;
  if (nUp > 0.6 && n < 0.5 && c !== P.rockL) c = P.rockL;
  // musgo e plantas nas saliências (mais no meio e no alto)
  if (v > 0.25 && vnoise(u * 0.6 + v * 2, 113) > 0.72 && (x + y) % 3 !== 0) c = v > 0.6 ? P.leaf1 : P.leaf0;
  // fendas verticais finas
  if (!flank && hh32(Math.floor(u * 1.7), 98) % 11 === 0 && v > 0.08 && v < 0.85) c = mixHex(P.rockD, P.black, 0.35);
  // base úmida e escura, com transição em xadrez
  if (v < 0.1 || v < 0.16 && (x + y) & 1) c = mixHex(c, P.black, 0.3);
  return c;
}
// ---------- texturas das encostas (geradas uma vez, na paleta indexada; cada coluna da tela copia uma fatia) ----------
export const TEX_PX = 4;       // pixels de textura por segmento
export const TEX_PER = 96;     // período ao longo da pista (segmentos)
export const TEX_W = TEX_PX * TEX_PER;
export const TEX_H = 112;
const texX = (u: number) => ((Math.floor(u * TEX_PX) % TEX_W) + TEX_W) % TEX_W;
/** copia a coluna sx da textura para a coluna x da tela, ocupando [yTop, yBot] (v de 1 a 0), recortada em [a, b] */
function texCol(img: HTMLCanvasElement | undefined, sx: number, x: number, yTop: number, yBot: number, a: number, b: number, cw = 1) {
  if (!img) return;
  const H = yBot - yTop;
  a = Math.max(0, a, yTop);
  b = Math.min(ST.H, b, yBot);
  if (H <= 0 || b <= a) return;
  const s0 = (a - yTop) / H * img.height,
    s1 = (b - yTop) / H * img.height;
  ST.ctx.drawImage(img, sx, s0, 1, Math.max(0.01, s1 - s0), x, a, cw, b - a);
}
/** textura da face (pedra ou arenito) */
export function cliffTexture(sand: boolean) {
  return mk(TEX_W, TEX_H, g => {
    for (let y = 0; y < TEX_H; y++) {
      const v = 1 - (y + 0.5) / TEX_H;
      let run = 0, last = '';
      for (let x = 0; x <= TEX_W; x++) {
        const c = x < TEX_W ? cliffTone(x / TEX_PX, v, x, y, false, sand) : '';
        if (c !== last) {
          if (last) { g.fillStyle = last; g.fillRect(x - run, y, run, 1); }
          last = c;
          run = 0;
        }
        run++;
      }
    }
  });
}
/** mata cobrindo o flanco da montanha (manchas em três tons) */
export function forestTexture() {
  return mk(96, 64, g => {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 96; x++) {
      const sx = x / 3, sy = y / 3,
        mt = vnoise(sx * 0.9 + vnoise(sy * 0.7, 123) * 3, 120) * 0.5 + vnoise(sy * 1.3 + sx * 0.4, 121) * 0.35 + vnoise(sx * 2.7 + sy * 2.1, 124) * 0.15;
      g.fillStyle = mt + ((x + y) & 1) * 0.05 > 0.58 ? P.leaf1 : mt > 0.4 ? P.leaf0 : mixHex(P.leaf0, P.black, 0.3);
      g.fillRect(x, y, 1, 1);
    }
  });
}
/** arenito do cânion: estratos horizontais ondulados (o traço do lugar), manchas por ruído, topo claro */
function sandTone(u: number, v: number, x: number, y: number, flank: boolean) {
  const n = vnoise(u * 0.7 + v * 3.3, 130) * 0.6 + vnoise(u * 2.2 - v * 9, 131) * 0.4,
    band = v * 11 + Math.sin(u * 0.17) * 0.8 + vnoise(u / 4, 132) * 1.4,
    lay = ((Math.floor(band) % 4) + 4) % 4,
    // camadas em tons próximos (a de número 2 é a mais escura, mas só um pouco): o desenho vem das manchas
    base = [P.trunk, mixHex(P.trunk, P.gravelD, 0.45), mixHex(P.trunk, P.trunkD, 0.55), mixHex(P.trunk, P.gravel, 0.3)][lay],
    dith = (x + y) & 1 ? 0.03 : -0.03;
  let c = base;
  if (n + dith > 0.62) c = mixHex(base, P.gravel, 0.55);        // face iluminada
  else if (n + dith < 0.36) c = mixHex(base, P.black, 0.32);    // reentrância
  if (band - Math.floor(band) < 0.08) c = mixHex(P.trunkD, P.black, 0.25);    // linha entre camadas
  if (!flank && hh32(Math.floor(u * 1.3), 133) % 13 === 0 && v > 0.1 && v < 0.9) c = mixHex(P.trunkD, P.black, 0.35); // fenda
  if (v < 0.1 || v < 0.16 && (x + y) & 1) c = mixHex(c, P.black, 0.22);
  return c;
}
/** Colunas da face da encosta de um segmento num lado: chama fn com a geometria de cada coluna (a mesma no desenho e
 * no teste de oclusão). */
function cliffCols(s: Segment, sd: number, sand: boolean, fn: (x: number, W1: number, u: number, yb: number, hh: number, top: number, bot: number) => void) {
  const w = Math.max(1, s.p1.world.w || 1),
    off = sd * (w + CLIFF_OFF),
    p1 = s.p1,
    p2 = s.p2;
  const xa = p1.screen.x + off * p1.screen.wb,
    xb = p2.screen.x + off * p2.screen.wb,
    d = xb - xa;
  let x0 = Math.ceil(Math.min(xa, xb)),
    x1 = Math.ceil(Math.max(xa, xb));
  if (x1 - x0 < 1) x1 = x0 + 1;
  x0 = Math.max(0, x0);
  x1 = Math.min(ST.W, x1);
  // de perto, cada coluna da textura ocupa vários pixels da tela: desenha colunas de 2 ou 3 px (o mesmo resultado,
  // com menos cópias)
  const cw = clamp(Math.floor(Math.abs(d) / TEX_PX / 1.5), 1, 3);
  for (let x = x0; x < x1; x += cw) {
    const t = Math.abs(d) < 1e-6 ? 0 : clamp((x - xa) / d, 0, 1),
      u = s.index + t,
      sc = lerp(p1.screen.scale, p2.screen.scale, t),
      yb = lerp(p1.screen.y, p2.screen.y, t),
      k = sc * ST.H / 2,
      hh = cliffH(u, sand) * k,
      top = Math.max(0, Math.round(yb - hh)),
      bot = Math.min(s.clip, Math.round(yb));
    if (bot <= top) continue;
    fn(x, Math.min(cw, x1 - x), u, yb, hh, top, bot);
  }
}
// ---------- oclusão das encostas (P124) ----------
// As encostas são desenhadas de trás para a frente, uma cópia de textura por coluna; numa encosta longa, as de trás
// ficam quase inteiras escondidas atrás das da frente e eram desenhadas à toa (mais de mil cópias por quadro na
// cascata dos dois lados). Antes do desenho, uma passada da frente para trás marca, coluna a coluna, o que fica atrás
// do que as encostas mais perto já cobrem (um intervalo por coluna, só crescendo quando os intervalos se tocam, para
// nunca esconder algo visível): colunas inteiras escondidas são puladas (as outras vão inteiras, para o resultado
// ficar idêntico pixel a pixel).
let CT = new Float32Array(0), CB = new Float32Array(0), VIS = new Float32Array(4096), VN = 0;
const ADD: number[] = [];
export function cliffCullReset() {
  if (CT.length !== ST.W) { CT = new Float32Array(ST.W); CB = new Float32Array(ST.W); }
  CT.fill(1e9);
  CB.fill(-1e9);
  VN = 0;
}
/**
 * Chamada da frente para trás. Para cada coluna da face guarda até onde ela aparece (a parte de baixo fica atrás das
 * encostas mais perto; -1 = coluna inteira escondida) e devolve o índice da primeira coluna em VIS.
 */
export function cliffCull(s: Segment, sd: number, kind: 'rock' | 'sand') {
  const start = VN, add = ADD, sand = kind === 'sand';
  add.length = 0;
  const col = (x: number, W1: number, top: number, bot: number, tt: number) => {
    let vb = -1;
    for (let i = Math.max(0, x); i < Math.min(ST.W, x + W1); i++) {
      // a parte de baixo aparece (ladeira): a coluna vai inteira; senão, só o que fica acima da cobertura
      if (bot > CB[i] || CT[i] > CB[i]) vb = bot;
      else if (tt < CT[i]) vb = Math.max(vb, Math.min(bot, CT[i] + 1));
      add.push(i, top, bot);
    }
    if (VN >= VIS.length) { const v = new Float32Array(VIS.length * 2); v.set(VIS); VIS = v; }
    VIS[VN++] = vb;
  };
  // folga para o mato e os arbustos que passam um pouco acima da crista
  cliffCols(s, sd, sand, (x, W1, _u, _yb, hh, top, bot) => col(x, W1, top, bot, top - Math.ceil(hh * 0.03) - 1));
  // flancos das pontas, na mesma ordem do desenho
  const N = ST.segs.length, nk = sd < 0 ? 'L' : 'R', w = Math.max(1, s.p1.world.w || 1),
    prev = ST.segs[(s.index - 1 + N) % N], next = ST.segs[(s.index + 1) % N];
  if (!(prev.cliff && prev.cliff[nk])) flankCols(s.p1, s.index, sd, w, s.clip, sand, (x, fcw, top, bot) => col(x, fcw, top, bot, top - 1));
  if (!(next.cliff && next.cliff[nk])) flankCols(s.p2, s.index + 1, sd, w, s.clip, sand, (x, fcw, top, bot) => col(x, fcw, top, bot, top - 1));
  // só depois de testar o segmento inteiro: a cobertura vale para os de trás
  for (let j = 0; j < add.length; j += 3) {
    const i = add[j], t = add[j + 1], b = add[j + 2];
    if (CT[i] > CB[i]) { CT[i] = t; CB[i] = b; }
    else if (t <= CB[i] + 1 && b >= CT[i] - 1) { CT[i] = Math.min(CT[i], t); CB[i] = Math.max(CB[i], b); }
  }
  return start;
}
/** encosta afastada (pedra com quedas ou arenito) de um segmento, num lado; vis = colunas visíveis (cliffCull) ou -1 */
export function cliffFill(s: Segment, sd: number, kind: 'rock' | 'sand', vis = -1) {
  const sand = kind === 'sand',
    tex = sand ? IMG.cliffSand : IMG.cliffRock,
    w = Math.max(1, s.p1.world.w || 1),
    p1 = s.p1,
    p2 = s.p2,
    g = ST.ctx;
  const V = { j: vis };
  cliffCols(s, sd, sand, (x, W1, u, yb, hh, top, bot0) => {
    // oclusão (cliffCull): pula a coluna escondida atrás das encostas mais perto
    if (V.j >= 0 && VIS[V.j++] < 0) return;
    const bot = bot0;
    texCol(tex, texX(u), x, yb - hh, yb, 0, bot, W1);
    if (sand) {
      // topo do arenito: borda clara (cascalho) e, aqui e ali, um arbusto seco
      g.fillStyle = P.gravel;
      if (top < s.clip) g.fillRect(x, top, W1, Math.min(Math.max(1, Math.round(hh * 0.025)), s.clip - top));
      if (vnoise(u / 0.7, 134) > 0.8 && top < s.clip) { g.fillStyle = P.leaf0; g.fillRect(x, Math.max(0, top - Math.max(1, Math.round(hh * 0.02))), W1, Math.max(1, Math.round(hh * 0.02))); }
      return;
    }
    // mato no alto, com espessura irregular, e a borda clara da crista
    const veg = Math.max(1, Math.round(hh * (0.04 + 0.05 * vnoise(u / 1.6, 99))));
    g.fillStyle = vnoise(u / 0.9, 100) > 0.5 ? P.leaf1 : P.leaf0;
    if (top < s.clip) g.fillRect(x, top, W1, Math.min(veg, s.clip - top));
    if (veg > 2 && top < s.clip) { g.fillStyle = P.leaf2; g.fillRect(x, top, W1, 1); }
    waterfall(u, x, yb, hh, top, bot, W1);
  });
  // pontas do trecho: o flanco da montanha continua para fora até a borda da tela
  const N = ST.segs.length,
    nk = sd < 0 ? 'L' : 'R',
    prev = ST.segs[(s.index - 1 + N) % N],
    next = ST.segs[(s.index + 1) % N];
  if (!(prev.cliff && prev.cliff[nk])) cliffFlank(p1, s.index, sd, w, s.clip, sand, V);
  if (!(next.cliff && next.cliff[nk])) cliffFlank(p2, s.index + 1, sd, w, s.clip, sand, V);
}
/** colunas do flanco da montanha numa ponta (a mesma geometria no desenho e no teste de oclusão) */
function flankCols(p: SegPoint, u: number, sd: number, w: number, clip: number, sand: boolean, fn: (x: number, fcw: number, top: number, bot: number, o: number, f: number, hgt: number, yb: number, wb: number) => void) {
  const k = p.screen.scale * ST.H / 2,
    wb = p.screen.wb,
    xFace = p.screen.x + sd * (w + CLIFF_OFF) * wb,
    yb = p.screen.y,
    h0 = cliffH(u, sand),
    FAR = 60; // larguras de pista para fora
  const xs = Math.round(xFace), xe = sd > 0 ? ST.W : 0;
  const a = Math.max(0, Math.min(xs, xe)), b = Math.min(ST.W, Math.max(xs, xe)),
    fcw = wb > 60 ? 3 : wb > 25 ? 2 : 1; // de perto, colunas mais largas
  for (let x = a; x < b; x += fcw) {
    const o = Math.abs(x - xFace) / Math.max(1e-3, wb), // larguras de pista além da face
      f = Math.min(1, o / FAR),
      hgt = (h0 * (1 + 0.6 * Math.sin(f * 2.6)) * (1 - f * 0.4) + 2200 * (vnoise(o / 4, 101) - 0.5) + 900 * (vnoise(o / 1.1, 102) - 0.5) + 450 * (vnoise(o / 0.3, 103) - 0.5) + 150 * (vnoise(o / 0.08, 104) - 0.5)) * k,
      top = Math.max(0, Math.round(yb - hgt)),
      bot = Math.min(clip, Math.round(yb));
    if (bot <= top) continue;
    fn(x, fcw, top, bot, o, f, hgt, yb, wb);
  }
}
/** flanco da montanha numa ponta (plano vertical virado para a câmera), da face da encosta até bem longe para fora */
function cliffFlank(p: SegPoint, u: number, sd: number, w: number, clip: number, sand: boolean, vis: { j: number }) {
  const g = ST.ctx;
  flankCols(p, u, sd, w, clip, sand, (x, fcw, top, bot0, o, f, hgt, yb, wb) => {
    if (vis.j >= 0 && VIS[vis.j++] < 0) return;
    const bot = bot0;
    // textura na escala da tela (mesma densidade perto e longe); mais longe da face, mais mata cobrindo a encosta
    const dens = Math.max(2, wb * 0.09),
      tc = Math.floor(x / dens * 0.35 * TEX_PX),
      vf = sand ? 2 : 0.55 - f * 0.5 + (vnoise(o * 0.3, 122) - 0.5) * 0.4,
      yF = Math.round(yb - hgt * clamp(vf, 0, 1));
    texCol(sand ? IMG.cliffSand : IMG.cliffRock, ((tc % TEX_W) + TEX_W) % TEX_W, x, yb - hgt, yb, Math.max(top, yF), bot, fcw);
    if (!sand && yF > top) {
      const ft = IMG.cliffForest, fh = (yF - top) / dens * 6;
      if (ft) ST.ctx.drawImage(ft, ((Math.floor(x / dens * 3) % ft.width) + ft.width) % ft.width, 0, 1, Math.min(ft.height, Math.max(1, fh)), x, top, fcw, Math.min(clip, yF) - top);
    }
    g.fillStyle = sand ? P.gravel : P.leaf2;
    if (top < clip) g.fillRect(x, top, fcw, 1);
  });
}
/**
 * Queda d'água na face da encosta: sai do entalhe da crista, estreita em cima e abrindo até a base, com bordas
 * irregulares; 2 ou 3 fios com rocha molhada entre eles; listras longas descendo em velocidades diferentes; espuma na
 * crista, nas bordas e um véu de espuma na base (que continua no borrifo e no poço).
 */
// cores da água guardadas por paleta (sem misturar cores a cada coluna) e tabelas da forma da queda
let WCk = '', WCc: { wet: string; lt: string; cols: string[] } | null = null;
function waterCols() {
  const key = P.water + P.foam + P.rockD;
  if (!WCc || WCk !== key) {
    WCk = key;
    const lt = mixHex(P.water, P.foam, 0.45);
    WCc = { wet: mixHex(P.rockD, P.waterD, 0.45), lt, cols: [P.foam, lt, P.water, P.water, P.waterD, P.water, lt, P.water] };
  }
  return WCc;
}
const POW06 = Array.from({ length: 64 }, (_, i) => Math.pow(i / 63, 0.6));
const jag: number[] = [];
let jagIdx = -1;
function waterfall(u: number, x: number, yb: number, hh: number, top: number, bot: number, cw = 1) {
  const idx = Math.floor(u / FALLS_EVERY),
    k = u - idx * FALLS_EVERY,
    G = fallsGeom(idx);
  if (k < G.s0 - 1 || k > G.s0 + G.w + 1) return;
  const fx = (k - G.s0) / G.w,
    g = ST.ctx,
    tm = ST.tGlobal,
    col = Math.floor(u * 6),
    ph = hh32(col, 4) % 16,
    sp = 7 + (hh32(col, 5) % 4) * 1.5,
    strands = 2 + hh32(idx, 3) % 2,
    WC = waterCols(),
    wet = WC.wet,
    lt = WC.lt,
    cols = WC.cols,
    step = Math.max(1, Math.round(hh / 45));
  if (!jag[0] || jagIdx !== idx) { jagIdx = idx; for (let i = 0; i <= 10; i++) jag[i] = ((hh32(idx * 31 + i, 6) % 7) - 3) / 120; }
  // linhas seguidas da mesma cor viram um só retângulo (as listras são longas: bem menos chamadas)
  let runC = '', runY = 0, runE = 0;
  const flush = () => { if (runC && runE > runY) { g.fillStyle = runC; g.fillRect(x, runY, cw, runE - runY); } runC = ''; };
  const put = (c: string, y: number, h: number) => {
    if (c === runC && y === runE) { runE = y + h; return; }
    flush();
    runC = c; runY = y; runE = y + h;
  };
  for (let y = Math.max(top, Math.floor(yb - hh)); y < bot; y += step) {
    const d = 1 - (yb - y) / hh,
      half = 0.14 + 0.36 * POW06[Math.min(63, Math.floor(d * 64))] + jag[Math.min(10, Math.floor(d * 10))],
      c = Math.abs(fx - 0.5);
    if (c > half) { flush(); continue; }
    const sf = (fx - 0.5 + half) / (2 * half) * strands,
      gap = Math.abs(sf - Math.round(sf)),
      yy = Math.min(step, bot - y);
    if (d < 0.75 && gap < 0.09 && Math.round(sf) > 0 && Math.round(sf) < strands) {
      put(wet, y, yy);
      continue;
    }
    const edge = half - c < 0.035;
    let col2: string;
    if (d < 0.04) col2 = (x + y) & 1 ? P.foam : lt;
    else if (edge) col2 = (Math.floor((y - tm * 40) / 2) + x) & 1 ? P.foam : lt;
    else col2 = cols[((Math.floor((y - (yb - hh)) / step * 0.16 + ph - tm * sp * 0.6)) % 8 + 8) % 8];
    if (d > 0.84 && ((x + Math.floor(y / step) + Math.floor(tm * 8)) & 1) === 0) col2 = d > 0.93 ? P.foam : lt;
    put(col2, y, yy);
  }
  flush();
}
// viaduto: tabuleiro atravessando a pista lá em cima, com faixa de patrocínio, guarda-corpo e pilares fora da pista
export const OV_BOT = 1500;
export const OV_TOP = 2050;
export const OV_PIL = 0.75;
export const OV_DEPTH = 4;
export const OV_AB = 2.2;
export const OV_END = 16;
export const OV_FLAT = 30;
export const OV_SLOPE = 46;
// estilo do guia: concreto com capa clara, sombra em xadrez, juntas e base escura; pilares com volume (lado iluminado
// à esquerda, sombra à direita) e travessa (capitel) sob o tabuleiro; parte de baixo do tabuleiro com vigas
/** linha de xadrez de x0 a x1 (sombra projetada, transição de tom) */
function ditherH(x0: number, x1: number, y: number, col: string, clip = ST.H) {
  const Y = Math.round(y);
  if (Y < 0 || Y >= Math.min(ST.H, clip)) return;
  const a = Math.max(0, Math.round(Math.min(x0, x1))),
    b = Math.min(ST.W, Math.round(Math.max(x0, x1)));
  ST.ctx.fillStyle = col;
  for (let x = a + ((a + Y) & 1); x < b; x += 2) ST.ctx.fillRect(x, Y, 1, 1);
}
/** pilar com volume e capitel: xc = centro, pw = largura na tela, yB = base do tabuleiro, yG = chão; shade escurece (atrás) */
function ovPillar(xc: number, pw: number, yB: number, yG: number, clip: number, deckH: number, shade: number) {
  const sh = (c: string) => shade > 0 ? mixHex(c, P.black, shade) : c,
    yb = Math.min(clip, yG),
    capH = Math.max(1, deckH * 0.32),
    capW = pw * 2.4;
  if (yb <= yB) return;
  // fuste
  rectC(xc - pw / 2, yB, pw, yb - yB, sh(P.rock));
  rectC(xc - pw / 2, yB, Math.max(1, pw * 0.28), yb - yB, sh(P.rockL));
  rectC(xc + pw / 2 - Math.max(1, pw * 0.3), yB, Math.max(1, pw * 0.3), yb - yB, sh(P.rockD));
  // capitel (travessa sob o tabuleiro) e a sombra dele no fuste
  rectC(xc - capW / 2, yB, capW, Math.min(capH, yb - yB), sh(P.rock));
  rectC(xc - capW / 2, yB + capH - Math.max(1, capH * 0.25), capW, Math.max(1, capH * 0.25), sh(P.rockD));
  rectC(xc + capW / 2 - Math.max(1, capW * 0.12), yB, Math.max(1, capW * 0.12), capH, sh(P.rockD));
  for (let j = 0; j < 2; j++) ditherH(xc - pw / 2, xc + pw / 2, yB + capH + j, sh(P.rockD), clip);
  // base (bloco de fundação) e sombra no chão
  const fh = Math.max(1, (yG - yB) * 0.05);
  if (yG - fh < clip) {
    rectC(xc - pw * 0.7, yG - fh, pw * 1.4, Math.min(fh, clip - (yG - fh)), sh(P.rockD));
    ditherH(xc - pw * 1.2, xc + pw * 1.6, yG, P.black, clip);
  }
}
// o tabuleiro tem 4 segmentos de largura: pilares na frente e atrás
// lado de trás do viaduto: segunda fila de pilares e a parte de baixo do tabuleiro (vista de baixo, liga a frente à traseira)
export function overpassBackFill(s: Segment) {
  const back = s.overpassBack!;
  let f = ST.segs[back];
  // se a frente já passou da câmera, usa o primeiro trecho ainda visível sob o tabuleiro
  for (let j = back; j < s.index && !(f.pf === ST.frameN && f.p1.camera.z > ST.CAM_DEPTH); j++) f = ST.segs[(j + 1) % ST.segs.length];
  const p = s.p1,
    k = p.screen.scale * ST.H / 2,
    wb = p.screen.wb,
    w = Math.max(1, p.world.w || 1),
    clip = s.clip;
  const pf = f.p1,
    okF = f.pf === ST.frameN && pf.camera.z > ST.CAM_DEPTH;
  if (okF) {
    const kf = pf.screen.scale * ST.H / 2,
      wbf = pf.screen.wb;
    const yb = p.screen.y - OV_BOT * k,
      yf = pf.screen.y - OV_BOT * kf;
    polyFill([[p.screen.x - 16 * wb, yb], [p.screen.x + 16 * wb, yb], [pf.screen.x + 16 * wbf, yf], [pf.screen.x - 16 * wbf, yf]], mixHex(P.rockD, P.black, 0.45), ST.H);
    // vigas longitudinais do tabuleiro vistas por baixo (faixas um tom acima), com a sombra em xadrez ao lado
    for (const f of [0.2, 0.45, 0.7]) {
      const y = yf + (yb - yf) * f,
        xl = pf.screen.x - 16 * wbf + (p.screen.x - 16 * wb - (pf.screen.x - 16 * wbf)) * f,
        xr = pf.screen.x + 16 * wbf + (p.screen.x + 16 * wb - (pf.screen.x + 16 * wbf)) * f,
        th = Math.max(1, (yb - yf) * 0.06);
      rectC(xl, y, xr - xl, th, mixHex(P.rockD, P.black, 0.2));
      ditherH(xl, xr, y + th, mixHex(P.rockD, P.black, 0.2));
    }
  }
  // muros de encontro (cabeceiras) sob o tabuleiro, dos dois lados: ligam o viaduto ao chão
  if (okF) {
    const kf = pf.screen.scale * ST.H / 2,
      wbf = pf.screen.wb,
      wf = Math.max(1, pf.world.w || 1);
    for (const sd of [-1, 1]) {
      const ob = sd * (w + OV_AB),
        of = sd * (wf + OV_AB);
      polyFill([[p.screen.x + ob * wb, p.screen.y], [p.screen.x + ob * wb, p.screen.y - OV_BOT * k], [pf.screen.x + of * wbf, pf.screen.y - OV_BOT * kf], [pf.screen.x + of * wbf, pf.screen.y]], mixHex(P.rockD, P.black, 0.15), clip);
    }
  }
  for (const sd of [-1, 1]) {
    const xc = p.screen.x + sd * (w + OV_PIL) * wb,
      pw = Math.max(1, 170 * p.screen.scale * ST.W / 2),
      yB = p.screen.y - OV_BOT * k;
    ovPillar(xc, pw, yB, p.screen.y, clip, (OV_TOP - OV_BOT) * k, 0.35); // fila de trás, na sombra do tabuleiro
  }
}
export function overpassFill(s: Segment) {
  const p = s.p1,
    sc = p.screen.scale,
    wb = p.screen.wb,
    y0 = p.screen.y,
    k = sc * ST.H / 2,
    w = Math.max(1, p.world.w || 1);
  const yB = y0 - OV_BOT * k,
    yT = y0 - OV_TOP * k,
    xL = p.screen.x - 16 * wb,
    xR = p.screen.x + 16 * wb,
    clip = s.clip;
  for (const sd of [-1, 1]) {
    const xc = p.screen.x + sd * (w + OV_PIL) * wb,
      pw = Math.max(1, 170 * sc * ST.W / 2);
    ovPillar(xc, pw, yB, y0, clip, yB - yT, 0);
  }
  // cabeceiras: muro de concreto do chão até o tabuleiro e, depois da ponta, um aterro de grama descendo até o chão
  for (const sd of [-1, 1]) {
    const xa = p.screen.x + sd * (w + OV_AB) * wb,
      xe = p.screen.x + sd * OV_END * wb,
      xs = p.screen.x + sd * OV_SLOPE * wb;
    // rampa de concreto: segue na altura do tabuleiro e depois desce até o chão, com guarda-corpo em cima e sombra na base
    const xf = p.screen.x + sd * OV_FLAT * wb,
      hT = Math.max(1, (y0 - yT) * 0.08),
      rl = (y0 - yT) * 0.22;
    polyFill([[xe, yT], [xf, yT], [xs, y0], [xe, y0]], P.rock, clip);
    polyFill([[xe, yT], [xf, yT], [xf + sd * 0.5, yT + hT], [xe, yT + hT]], P.rockL, clip);
    polyFill([[xf, yT], [xs, y0], [xs - sd * Math.max(1, hT * 1.4), y0], [xf - sd * 0.5, yT + hT]], P.rockL, clip);
    polyFill([[xe, y0 - Math.max(1, (y0 - yT) * 0.07)], [xs - sd * ((xs - xf) * 0.07), y0 - Math.max(1, (y0 - yT) * 0.07)], [xs, y0], [xe, y0]], P.rockD, clip);
    // sombra da capa e juntas verticais na parte reta da rampa
    ditherH(xe, xf, yT + hT, P.rockD, clip);
    for (let j = 1; j < 6; j++) {
      const xx = xe + (xf - xe) * j / 6;
      rectC(xx, yT + hT, 1, Math.min(clip, y0) - yT - hT, mixHex(P.rock, P.rockD, 0.6));
    }
    // faixa de patrocínio na lateral da rampa
    {
      const a2 = Math.min(xe, xf),
        b2 = Math.max(xe, xf),
        bh2 = (y0 - yT) * 0.3,
        by2 = yT + (y0 - yT) * 0.28;
      if (bh2 >= 2) {
        const n = Math.max(1, Math.round((b2 - a2) / Math.max(8, bh2 * 6)));
        for (let i = 0; i < n; i++) {
          const img = IMG.banners[(i + (sd > 0 ? 3 : 0)) % IMG.banners.length];
          ST.ctx.drawImage(img, Math.round(a2 + (b2 - a2) * i / n), Math.round(by2), Math.max(1, Math.round((b2 - a2) / n) - 1), Math.max(1, Math.round(bh2)));
        }
      }
    }
    // arbustos na base da rampa
    {
      const bw = 750 * sc * ST.W / 2;
      if (bw >= 2 && IMG.bush) {
        for (let i = 0; i < 6; i++) {
          const X = OV_END + 2 + i * (OV_SLOPE - OV_END - 4) / 5,
            bx = p.screen.x + sd * X * wb,
            bh = bw * IMG.bush.height / IMG.bush.width;
          if (bx > -bw && bx < ST.W + bw) ST.ctx.drawImage(IMG.bush, Math.round(bx - bw / 2), Math.round(y0 - bh * 0.8), Math.round(bw), Math.max(1, Math.round(Math.min(bh, clip - (y0 - bh * 0.8)))));
        }
      }
    }
    rectC(Math.min(xe, xs), Math.min(clip, y0), Math.abs(xs - xe), Math.max(1, (y0 - yT) * 0.05), P.dark);
    const a = Math.min(xa, xe),
      b = Math.max(xa, xe);
    // cabeceira: placas de concreto alternando o tom, juntas, sombra do tabuleiro em cima e base escura
    rectC(a, yT, b - a, Math.min(clip, y0) - yT, P.rock);
    for (let j = 0; j < 4; j++) if (j % 2) {
      const x0 = xa + (xe - xa) * j / 4, x1 = xa + (xe - xa) * (j + 1) / 4;
      rectC(Math.min(x0, x1), yB, Math.abs(x1 - x0), Math.min(clip, y0) - yB, mixHex(P.rock, P.rockL, 0.35));
    }
    for (let j = 1; j < 4; j++) {
      const xx = xa + (xe - xa) * j / 4;
      rectC(xx, yB, 1, Math.min(clip, y0) - yB, P.rockD);
    }
    for (let j = 0; j < 3; j++) ditherH(a, b, yB + j * 2, P.rockD, clip);
    rectC(a, Math.min(clip, y0) - Math.max(1, (y0 - yB) * 0.06), b - a, Math.max(1, (y0 - yB) * 0.06), P.rockD);
  }
  // face do tabuleiro: capa clara em cima, face, juntas de dilatação, pingadeira escura embaixo e sombra em xadrez
  const dH = yB - yT;
  rectC(xL, yT, xR - xL, dH, P.rock);
  rectC(xL, yT, xR - xL, Math.max(1, dH * 0.1), P.rockL);
  rectC(xL, yT, xR - xL, 1, P.white);
  ditherH(xL, xR, yT + Math.max(1, dH * 0.1), P.rockD);
  rectC(xL, yB - dH * 0.14, xR - xL, dH * 0.14, P.rockD);
  ditherH(xL, xR, yB, P.black, clip);
  for (let j = -7; j <= 7; j++) {
    const xx = p.screen.x + j * 2.2 * wb;
    if (xx > xL && xx < xR) rectC(xx, yT + dH * 0.1, 1, dH * 0.76, mixHex(P.rock, P.rockD, 0.6));
  }
  const bh = dH * 0.42,
    by = yT + dH * 0.26;
  if (bh >= 2) {
    const n = Math.max(1, Math.round((xR - xL) / Math.max(8, bh * 6)));
    for (let i = 0; i < n; i++) {
      const img = IMG.banners[i % IMG.banners.length],
        bx = xL + (xR - xL) * i / n;
      ST.ctx.drawImage(img, Math.round(bx), Math.round(by), Math.max(1, Math.round((xR - xL) / n) - 1), Math.max(1, Math.round(bh)));
    }
  }
  // carros passando lá em cima (na pista em 8, os próprios oponentes na outra passagem; nos outros viadutos, tráfego de enfeite)
  {
    const hR = (X: number) => {
        const a = Math.abs(X);
        return a <= OV_FLAT ? OV_TOP : a < OV_SLOPE ? OV_TOP * (OV_SLOPE - a) / (OV_SLOPE - OV_FLAT) : -1;
      },
      list = [];
    if (s.ovCross && ST.cars.length) {
      const ci = s.ovCross,
        L2 = ST.trackLength;
      for (const c of ST.cars) {
        let d = (c.z - ci.over * SEG) % L2;
        if (d < 0) d += L2;
        if (d > L2 / 2) d -= L2;
        const X = d * ci.dXu / ROAD_W;
        if (Math.abs(X) < OV_SLOPE) list.push([X, ci.dXu > 0 ? 0 : 1, c.ci % 6]);
      }
    }
    const cw = 560 * sc * ST.W / 2;
    if (cw >= 3) for (const [X, dir, ci] of list) {
      const h = hR(X);
      if (h < 0) continue;
      const img = IMG.sideCars[ci % IMG.sideCars.length][dir],
        ch = cw * img.height / img.width,
        cx = p.screen.x + X * wb,
        cy = y0 - h * k;
      ST.ctx.drawImage(img, Math.round(cx - cw / 2), Math.round(cy - ch + ch * 0.1), Math.round(cw), Math.max(1, Math.round(ch)));
    }
  }
  // guarda-corpo do tabuleiro e das rampas, na frente dos carros
  // guarda-corpo: mureta de concreto com capa clara e um corrimão metálico com montantes por cima
  {
    const ph = dH * 0.2, rh = dH * 0.16, ty = yT - ph;
    rectC(xL, ty, xR - xL, ph, mixHex(P.rock, P.rockL, 0.4));
    rectC(xL, ty, xR - xL, Math.max(1, ph * 0.25), P.rockL);
    ditherH(xL, xR, ty + Math.max(1, ph * 0.25), P.rock);
    rectC(xL, ty - rh, xR - xL, Math.max(1, rh * 0.22), P.rockL);
    for (let x = xL; x < xR; x += Math.max(3, wb * 0.4)) rectC(x, ty - rh, 1, rh, P.rock);
  }
  for (const sd of [-1, 1]) {
    const xe = p.screen.x + sd * OV_END * wb,
      xf = p.screen.x + sd * OV_FLAT * wb,
      rl = (y0 - yT) * 0.22,
      a2 = Math.min(xe, xf),
      b2 = Math.max(xe, xf);
    rectC(a2, yT - rl * 0.55, b2 - a2, rl * 0.55, mixHex(P.rock, P.rockL, 0.4));
    rectC(a2, yT - rl * 0.55, b2 - a2, Math.max(1, rl * 0.14), P.rockL);
    rectC(a2, yT - rl, b2 - a2, Math.max(1, rl * 0.12), P.rockL);
    for (let x = a2; x < b2; x += Math.max(3, wb * 0.8)) rectC(x, yT - rl, 1, rl * 0.45, P.rock);
    // postes de iluminação em cima da rampa e do tabuleiro
    const lh = 1100 * k,
      lw = Math.max(1, 60 * sc * ST.W / 2);
    for (let i = 0; i < 5; i++) {
      const X = 4 + i * (OV_FLAT - 6) / 4,
        lx = p.screen.x + sd * X * wb;
      // poste no estilo dos postes da pista: cinza com o lado iluminado, braço e luminária
      rectC(lx - lw / 2, yT - lh, lw, lh, P.rock);
      rectC(lx - lw / 2, yT - lh, Math.max(1, lw * 0.4), lh, P.rockL);
      rectC(lx - sd * lw * 3, yT - lh, lw * 4, Math.max(1, lw * 1.2), P.rock);
      rectC(lx - sd * lw * 3, yT - lh, lw * 4, Math.max(1, lw * 0.4), P.rockL);
      rectC(lx - sd * lw * 3, yT - lh + Math.max(1, lw * 1.2), lw * 2, Math.max(1, lw * 0.8), ST.dark > 0.4 ? ST.P_DAY.lamp : P.lamp);
    }
  }
}
// estais da ponte: ficam nos planos laterais (junto às pernas da torre) e descem ao longo da pista, em leque para os dois lados.
// Cada cabo é uma linha reta no mundo; é desenhado ligando os pontos projetados em cada segmento por onde passa.
export const PYL_H = 4100;
export const CAB_N = 6;
export const CAB_STEP = 9;
export function lineC(x0: number, y0: number, x1: number, y1: number, clipY: number) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  if (n > 800) return;
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0,
      x = Math.round(x0 + (x1 - x0) * t),
      y = Math.round(y0 + (y1 - y0) * t);
    if (y < clipY && x >= 0 && x < ST.W && y >= 0) ST.ctx.fillRect(x, y, 1, 1);
  }
}
// cada pedaço de cabo é guardado no segmento onde começa e desenhado junto com ele: os cabos continuam visíveis depois que a torre fica para trás.
// Para o lado da outra torre, os cabos vão no máximo até perto do meio do vão: em pontes curtas o espaçamento diminui e eles não se cruzam.
export function buildCables(t: number, other: number) {
  const N = ST.segs.length,
    toward = Math.sign(other - t) || 1,
    half = Math.abs(other - t) / 2 - 3;
  for (const dir of [-1, 1]) for (let k = 1; k <= CAB_N; k++) {
    const step = dir === toward ? Math.max(1, Math.min(CAB_STEP, Math.floor(half / CAB_N))) : CAB_STEP,
      e = t + dir * k * step,
      hTop = PYL_H * (0.93 - 0.07 * (CAB_N - k) / CAB_N * 3),
      hEnd = 120;
    for (const sd of [-1, 1]) for (let j = t; j !== e; j += dir) {
      const a = ST.segs[(j % N + N) % N],
        b = ((j + dir) % N + N) % N;
      (a.cab || (a.cab = [])).push({
        b,
        fa: (j - t) / (e - t),
        fb: (j + dir - t) / (e - t),
        hTop,
        hEnd,
        sd
      });
    }
  }
}
export function cablePt(q: Segment, f: number, c: CablePiece) {
  const w = Math.max(1, q.p1.world.w || 1),
    h = c.hTop + (c.hEnd - c.hTop) * f,
    off = c.sd * (1.48 + (w + 0.24 - 1.48) * f),
    p = q.p1;
  return [p.screen.x + off * p.screen.wb, p.screen.y - p.screen.scale * h * ST.H / 2];
}
export function drawCables(s: Segment) {
  ST.ctx.fillStyle = P.rockL;
  for (const c of s.cab!) {
    const q = ST.segs[c.b];
    if (q.pf !== ST.frameN || q.p1.camera.z <= ST.CAM_DEPTH) continue;
    const A = cablePt(s, c.fa, c),
      B = cablePt(q, c.fb, c);
    lineC(A[0], A[1], B[0], B[1], ST.H);
  }
}
// pernas da torre continuam abaixo da pista até o mar; o tabuleiro mais perto da câmera tapa o que fica atrás dele
export function pylonLegs(s: Segment) {
  const N = ST.segs.length,
    p = s.p1,
    sc = p.screen.scale,
    wb = p.screen.wb,
    yR = p.screen.y,
    yW = Math.min(ST.H, yR + sc * BRIDGE_DEPTH * ST.H / 2);
  if (yW <= yR + 1) return;
  const S = (a: number, b: number) => [(a - 80) / 160 * 3900 / ROAD_W, (b - 80) / 160 * 3900 / ROAD_W];
  for (const sd of [-1, 1]) {
    // contorno da borda do tabuleiro nos segmentos mais próximos (abaixo dele é pista, não perna)
    const pts: number[][] = [];
    for (let j = s.index - 1, c = 0; c < 80; j--, c++) {
      const q = ST.segs[(j % N + N) % N];
      if (q.pf !== ST.frameN || q.p1.camera.z <= ST.CAM_DEPTH) break;
      const w = Math.max(1, q.p1.world.w || 1);
      pts.push([q.p1.screen.x + sd * (w + 0.22) * q.p1.screen.wb, q.p1.screen.y]);
    }
    const occ = (x: number) => {
      let m = yW;
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i],
          b = pts[i + 1];
        if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) {
          const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
          if (y < m) m = y;
        }
      }
      return m;
    };
    const parts: [number[], string][] = sd < 0 ? [[S(6, 20), P.rockD], [S(8, 12), P.rockL]] : [[S(140, 154), P.rockD], [S(142, 146), P.rockL]];
    for (const [[o0, o1], col] of parts) {
      const xa = Math.round(p.screen.x + o0 * wb),
        xb = Math.round(p.screen.x + o1 * wb);
      ST.ctx.fillStyle = col;
      for (let x = Math.max(0, Math.min(xa, xb)); x < Math.min(ST.W, Math.max(xa, xb)); x++) {
        const yb = Math.min(yW, occ(x + 0.5));
        if (yb > yR) ST.ctx.fillRect(x, Math.round(yR) - 1, 1, Math.round(yb - yR) + 1);
      }
    }
  }
}
export function drawBarriers(s: Segment) {
  const q = s.pit!;
  barrierFill(s.p1, s.p2, (q.mL + q.mR) / 2, s);
  bannerWall(s, (q.mL + q.mR) / 2, BAR_H * 0.2, BAR_H * 0.78, BAR_H * 0.22, BAR_H * 0.76, s.clip);
  if (s.garage === undefined) barrierFill(s.p1, s.p2, q.b + 0.08, s);
}
// tráfego em camadas: as mesmas fatias do carro do jogador, escaladas pela distância. As fatias de trás deslizam em
// direção ao centro da tela (ponto de fuga), então um carro à esquerda mostra a lateral direita e vice-versa.
// Largura no mundo igual à do carro do jogador quando visto na mesma distância.
export const TRAFFIC_W = 400;
export function blitClip(img: HTMLCanvasElement, x: number, y: number, w: number, h: number, clipY: number) {
  if (w < 1) return;
  const ch = clipY ? Math.max(0, y + h - clipY) : 0;
  if (ch >= h) return;
  const sh = img.height * (1 - ch / h);
  if (sh < 0.5) return;
  ST.ctx.drawImage(img, 0, 0, img.width, sh, Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h - ch)));
}
/** Carro em fatias na pista. mdl = desenhado pelo modelo escolhido (oponentes e fantasma); senão, o carro antigo (tráfego). */
export function drawStackCar(sl: HTMLCanvasElement[], sc: number, sx: number, sy: number, clipY: number, mdl = false, lz?: number, lx = 0) {
  if (!(sc > 0)) return;
  const m = mdl ? curModel() : null,
    mw = m ? m.w : 64,
    mh = m ? m.h : 32;
  const dW = TRAFFIC_W * sc * ST.W / 2;
  if (dW < 1 || dW > ST.W * 3) return;
  const k = dW / mw,
    dH = mh * k,
    lat = -(sx - ST.W / 2) / (ST.W / 2) * 1.6,
    x0 = sx - dW / 2,
    y0 = sy - dH;
  // sombra e luz do trecho (render/carLight.ts): o carro passa por um quadro à parte só quando há efeito
  const fxB = lz !== undefined && dW >= 6 ? carBands(lz, lx) : null,
    up = (m ? sliceStep(m).up : 0.55) * k * ((m ? sl.length : SLICES) - 1),
    sw = Math.abs(lat) * k * (m ? sl.length : SLICES) + 4 * k;
  if (m && IMG.carShadow) {
    const st = sliceStep(m), n = sl.length, side = lat / 1.7 * st.side, sh = IMG.carShadow;
    const shW = sh.width * k, shH = sh.height * k;
    blitClip(sh, x0 - 2 * k + side * k * (n - 1) / 2, sy - shH + k - st.up * k * (n - 1) / 2, shW, shH, clipY);
  }
  if (fxB) fxBegin(x0 - sw - 2, y0 - up - 2, dW + 2 * sw + 4, dH + up + 4);
  const done = () => { if (fxB) fxEnd(fxB, y0 - up, sy); };
  if (m && IMG.carShadow) {
    const st = sliceStep(m), n = sl.length, side = lat / 1.7 * st.side;
    for (let i = n - 1; i >= 0; i--) {
      const ox = side * i * k,
        oy = -st.up * i * k;
      if (i === m.wheelF || i === m.wheelR) blitClip(IMG.wheelSlice, x0 + ox, y0 + oy, dW, dH, clipY);
      blitClip(sl[i], x0 + ox, y0 + oy, dW, dH, clipY);
    }
    done();
    return;
  }
  if (sy - 2 * k < clipY) R(ST.ctx, P.dark, x0 + 3 * k + lat * 4 * k, sy - 4 * k - 0.55 * 4 * k, 58 * k, Math.min(4 * k, clipY - (sy - 4 * k - 0.55 * 4 * k)));
  for (let i = SLICES - 1; i >= 0; i--) {
    const ox = lat * i * k,
      oy = -0.55 * i * k;
    if (i === WHEEL_F || i === WHEEL_R) blitClip(IMG.wheelClassic, x0 + ox, y0 + oy, dW, dH, clipY);
    blitClip(sl[i], x0 + ox, y0 + oy, dW, dH, clipY);
  }
  done();
}
// chamas do nitro dos oponentes, saindo dos escapamentos na direção da câmera
export function rivalFlame(sc: number, sx: number, sy: number, clipY: number) {
  const m = IMG.carShadow ? curModel() : null,
    mw = m ? m.w : 64,
    mh = m ? m.h : 32,
    s64 = mw / 64;
  const dW = TRAFFIC_W * sc * ST.W / 2;
  if (dW < 6 || dW > ST.W * 2) return;
  const k = dW / mw,
    x0 = sx - dW / 2,
    y0 = sy - mh * k;
  const exs = m && m.exhaust.length ? m.exhaust : [[21, 24], [42, 24]];
  for (const [ex, ey] of exs) {
    const len = Math.max(2, Math.round((7 + Math.random() * 8) * k * s64)),
      w = Math.max(2, Math.round(5 * k * s64)),
      x = Math.round(x0 + ex * k - w / 2),
      y = Math.round(y0 + (ey - 1) * k);
    for (let j = 0; j < len; j++) {
      if (y + j >= clipY) break;
      const sh = Math.round(w * 0.5 * Math.max(0, j / len - 0.4));
      R(ST.ctx, j < len * 0.3 ? ST.P_DAY.white : j < len * 0.65 ? ST.P_DAY.gold : ST.P_DAY.orange, x + sh, y + j, Math.max(1, w - 2 * sh), 1);
    }
  }
}
export function drawTunnelSeg(s: Segment) {
  const a = tGeom(s.p1),
    b = tGeom(s.p2),
    par = Math.floor(s.index / ST.RUMBLE) % 2;
  if (s.gallery) return drawGallerySeg(s, a, b);
  ceilFill(a, b, par ? TW.ceilA : TW.ceilB, s.index % 8 === 0);
  wallFill(a.xl, a.yf, a.top, b.xl, b.yf, b.top, par ? TW.wallA : TW.wallB, s.clip);
  wallFill(a.xr, a.yf, a.top, b.xr, b.yf, b.top, par ? TW.wallA : TW.wallB, s.clip);
  if (s.tunnelStart) drawFacade(s, a);
  return a;
}
export function spr(img: HTMLCanvasElement, worldW: number, scale: number, dx: number, dy: number, ox: number, oy: number, clipY: number) {
  if (!(scale > 0)) return;
  const dW = worldW * scale * ST.W / 2,
    dH = dW * img.height / img.width;
  if (dW < 1 || dW > ST.W * 4) return;
  dx += dW * ox;
  dy += dH * oy;
  const clipH = clipY ? Math.max(0, dy + dH - clipY) : 0;
  if (clipH < dH) {
    const sh = img.height - img.height * clipH / dH;
    if (sh < 0.5) return;
    ST.ctx.drawImage(img, 0, 0, img.width, sh, Math.round(dx), Math.round(dy), Math.max(1, Math.round(dW)), Math.max(1, Math.round(dH - clipH)));
  }
}
export function init() {
  ST.crowdPats = null;
  ST.crowdPatSrc = null;
}

// ---------- Galeria: túnel aberto de um lado ----------
// Teto de concreto com vigas, parede do lado fechado com meio-fio zebrado, mureta zebrada do lado aberto, colunas a
// cada GAL_STEP segmentos e a viga de borda do teto. As cores saem da paleta atual (escurecem com o horário).
export const GAL_PAR = 220;   // mureta: 1,1 m
export const GAL_FAS = 260;   // viga de borda do teto
export const GAL_COL = 150;   // coluna: 0,75 m
let GC: Record<string, string> | null = null, GCkey = '';
function galCols() {
  const k = P.rock + P.rockL + P.white + P.dark;
  if (GC && GCkey === k) return GC;
  GCkey = k;
  const sh = (c: string, t: number) => mixHex(c, P.black, t);
  GC = {
    slab: sh(P.rock, 0.3), beam: sh(P.rock, 0.5), beamL: sh(P.rockL, 0.35),
    wallA: sh(P.rockL, 0.28), wallB: sh(P.rockL, 0.36), wallJ: sh(P.rock, 0.4),
    kerbW: sh(P.white, 0.3), kerbD: sh(P.dark, 0.1),
    parW: P.white, parD: P.dark, parT: P.rockL,
    colF: mixHex(P.white, P.rockL, 0.5), colS: sh(P.rockL, 0.3), colE: P.rock,
    fas: sh(P.rockL, 0.15), fasT: P.rockL, shoulder: sh(P.rock, 0.35),
    rock: P.hill, rockD: mixHex(P.hill, P.black, 0.2), rockL: P.hillL, top: P.leaf1, topD: P.leaf0
  };
  return GC;
}
/** plano vertical entre duas pontas de segmento (alturas em unidades do mundo acima do chão) */
function plane(xA: number, yA: number, sA: number, xB: number, yB: number, sB: number, h0: number, h1: number, col: string, clipY: number, topCol?: string) {
  const d = xB - xA;
  if (Math.abs(d) < 1e-6) return;
  const x0 = Math.max(0, Math.ceil(Math.min(xA, xB))),
    x1 = Math.min(ST.W, Math.ceil(Math.max(xA, xB)));
  ST.ctx.fillStyle = col;
  for (let x = x0; x < x1; x++) {
    const t = (x - xA) / d,
      y = yA + (yB - yA) * t,
      k = (sA + (sB - sA) * t) * ST.H / 2,
      Yt = Math.round(Math.max(0, y - h1 * k)),
      Yb = Math.round(Math.min(clipY, y - h0 * k));
    if (Yb > Yt) ST.ctx.fillRect(x, Yt, 1, Yb - Yt);
  }
  if (topCol) {
    ST.ctx.fillStyle = topCol;
    for (let x = x0; x < x1; x++) {
      const t = (x - xA) / d,
        y = yA + (yB - yA) * t,
        k = (sA + (sB - sA) * t) * ST.H / 2,
        Yt = Math.round(y - h1 * k);
      if (Yt >= 0 && Yt < clipY) ST.ctx.fillRect(x, Yt, 1, 1);
    }
  }
}
export function drawGallerySeg(s: Segment, a: TunnelEdge, b: TunnelEdge) {
  const C = galCols(),
    open = s.gallery!,
    p1 = s.p1.screen,
    p2 = s.p2.screen,
    beam = s.index % GAL_STEP === 0,
    clip = s.clip;
  // teto: laje com vigas transversais sobre as colunas; à noite, luminárias nas vigas
  ceilFill(a, b, beam ? C.beam : C.slab, ST.dark > 0.4 && s.index % (GAL_STEP * 2) === 0);
  if (beam) {
    const lh = Math.max(1, Math.round((b.top - a.top) * 0.35));
    rectC(Math.min(a.xl, b.xl), b.top - lh, Math.abs(a.xr - a.xl), lh, C.beamL);
  }
  // lado fechado: parede de concreto com juntas e meio-fio zebrado
  const cx1 = open > 0 ? a.xl : a.xr,
    cx2 = open > 0 ? b.xl : b.xr,
    par = Math.floor(s.index / 2) % 2;
  plane(cx1, a.yf, p1.scale, cx2, b.yf, p2.scale, 0, TUN_H, s.index % 8 === 0 ? C.wallJ : Math.floor(s.index / 8) % 2 ? C.wallA : C.wallB, clip);
  plane(cx1, a.yf, p1.scale, cx2, b.yf, p2.scale, 0, 160, par ? C.kerbW : C.kerbD, clip);
  // lado aberto: mureta zebrada, viga de borda do teto e colunas
  const ox1 = open > 0 ? a.xr : a.xl,
    ox2 = open > 0 ? b.xr : b.xl;
  plane(ox1, a.yf, p1.scale, ox2, b.yf, p2.scale, 0, GAL_PAR, par ? C.parW : C.parD, clip, C.parT);
  plane(ox1, a.yf, p1.scale, ox2, b.yf, p2.scale, TUN_H - GAL_FAS, TUN_H, C.fas, clip);
  if (beam) {
    // coluna: face interna (voltada para a pista, iluminada pela luz que entra) e face da frente
    // a coluna vai do chão ao teto (passa na frente da mureta e da viga de borda); a face da frente encosta na face
    // interna com 1 px de sobra, para não abrir fresta entre as duas no arredondamento
    const u1 = GAL_COL * p1.scale * ST.W / 2,
      yb = a.yf,
      yt = a.top,
      xf = open > 0 ? ox1 - 1 : ox1 - u1,
      xs2 = ox1 + (ox2 - ox1) * 0.75;
    plane(ox1, a.yf, p1.scale, xs2, a.yf + (b.yf - a.yf) * 0.75, p1.scale + (p2.scale - p1.scale) * 0.75, 0, TUN_H, C.colS, clip);
    if (yb > yt) {
      rectC(xf, yt, u1 + 1, Math.min(yb, clip) - yt, C.colF);
      rectC(open > 0 ? xf + u1 + 1 - Math.max(1, u1 * 0.2) : xf, yt, Math.max(1, u1 * 0.2), Math.min(yb, clip) - yt, C.colE);
      // base da coluna (escura, como o meio-fio) e capitel junto ao teto
      const kY = p1.scale * ST.H / 2;
      rectC(xf, a.yf - 120 * kY, u1 + 1, Math.min(120 * kY, clip - (a.yf - 120 * kY)), C.kerbD);
      rectC(xf, yt, u1 + 1, Math.max(1, 90 * kY), C.fas);
    }
  }
  if (s.tunnelStart) galleryFacade(s, a, C);
  return a;
}
/** Boca da galeria: encosta de pedra do lado fechado (subindo por cima do teto) e a testa da laje. */
function galleryFacade(s: Segment, a: TunnelEdge, C: Record<string, string>) {
  const p = s.p1.screen,
    open = s.gallery!,
    unit = p.scale * ST.W / 2,
    kY = p.scale * ST.H / 2,
    yf = Math.min(p.y, s.clip),
    slab = 320 * kY,
    ext = GAL_COL * 1.4 * unit,
    ce = open > 0 ? a.xl : a.xr,   // borda do lado fechado
    HW = ROAD_W * 10 * unit,
    HH = (TUN_H + 4200) * kY,
    roofY = a.top - slab;
  const y0 = Math.max(0, Math.ceil(p.y - HH)),
    y1 = Math.min(ST.H, Math.ceil(yf));
  for (let y = y0; y < y1; y++) {
    const k = (p.y - y) / HH,
      hw = HW * Math.sqrt(Math.max(0, 1 - k * k)),
      band = Math.floor((p.y - y) / (500 * kY)) % 2,
      col = k > 0.82 ? (band ? C.top : C.topD) : band ? C.rock : C.rockL;
    // por fora do lado fechado, a encosta inteira; acima da laje, ela avança por cima do teto até o lado aberto
    const out = open > 0 ? [ce - hw, ce] : [ce, ce + hw];
    if (y < roofY) {
      const over = open > 0 ? [ce, Math.min(ce + hw * 0.55, a.xr + ext)] : [Math.max(ce - hw * 0.55, a.xl - ext), ce];
      rectC(Math.min(out[0], over[0]), y, Math.max(out[1], over[1]) - Math.min(out[0], over[0]), 1, col);
    } else rectC(out[0], y, out[1] - out[0], 1, col);
    if ((y & 1) && band) rectC(open > 0 ? ce - hw : ce + hw - 1, y, 1, 1, C.rockD);
  }
  // testa da laje (de ponta a ponta, passando um pouco do lado aberto) e o pé da encosta junto à parede
  const L = open > 0 ? a.xl : a.xl - ext,
    Rr = open > 0 ? a.xr + ext : a.xr;
  rectC(L, roofY, Rr - L, slab, C.fas);
  rectC(L, roofY, Rr - L, Math.max(1, slab * 0.15), C.fasT);
  rectC(L, a.top - Math.max(1, slab * 0.12), Rr - L, Math.max(1, slab * 0.12), C.beam);
}
export const galWall = () => galCols().wallA;
export const galSlab = () => galCols().slab;
export const galShoulder = () => galCols().shoulder;

// ---------- Túnel de árvores ----------
/** altura da copa sobre a pista (8,5 m) e até onde ela se estende para os lados (em larguras de pista) */
export const CAN_H = 1700;
export const CAN_SPAN = 3.4;
export interface CanopyEdge { top: number; xl: number; xr: number }
function canEdge(p: SegPoint): CanopyEdge {
  const k = p.screen.scale * ST.H / 2;
  return { top: p.screen.y - CAN_H * k, xl: p.screen.x - CAN_SPAN * p.screen.wb, xr: p.screen.x + CAN_SPAN * p.screen.wb };
}
/** Copa vista de baixo: cada linha da tela entre as duas pontas do segmento recebe uma linha da textura, esticada na
 *  largura da copa naquela distância (as folhas crescem ao se aproximar). Na entrada, a borda da copa pendendo. */
export function canopyFill(s: Segment) {
  const a = canEdge(s.p1),
    b = canEdge(s.p2),
    img = IMG.canopy,
    g = ST.ctx;
  if (!img) return a;
  const d = b.top - a.top;
  if (d > 0) {
    // ao menos uma linha por segmento (de longe a copa fica fina e as linhas não podem sumir entre os segmentos)
    const yA = Math.max(0, Math.floor(a.top)),
      yB = Math.min(ST.H, Math.max(yA + 1, Math.ceil(b.top)));
    for (let y = yA; y < yB; y++) {
      const t = clamp((y - a.top) / d, 0, 1),
        l = a.xl + (b.xl - a.xl) * t,
        r = a.xr + (b.xr - a.xr) * t,
        v = ((s.index * 3 + Math.floor(t * 3)) % img.height + img.height) % img.height;
      g.drawImage(img, 0, v, img.width, 1, Math.round(l), y, Math.max(1, Math.round(r - l)), 1);
    }
  }
  const prev = ST.segs[(s.index - 1 + ST.segs.length) % ST.segs.length];
  if (!prev.canopy) {
    // borda da copa na entrada: um pano de folhas pendendo, de recorte irregular (as linhas transparentes da textura)
    const hgt = Math.max(1, (s.p1.screen.y - a.top) * 0.22),
      y0 = Math.max(0, Math.round(a.top - hgt)),
      y1 = Math.min(ST.H, Math.round(a.top + hgt * 0.4));
    for (let y = y0; y < y1; y++) {
      const v = Math.floor((y - y0) / Math.max(1, y1 - y0) * img.height);
      g.drawImage(img, 0, v, img.width, 1, Math.round(a.xl), y, Math.max(1, Math.round(a.xr - a.xl)), 1);
    }
  }
  return a;
}
/** completa a copa acima do segmento mais próximo desenhado, quando o carro está debaixo dela: cada linha da tela
 *  é um plano à altura da copa, com a distância e a largura calculadas pela própria projeção (sem esticar). */
export function canopyTop(top: number, camZ: number, camX: number) {
  const img = IMG.canopy;
  if (!img) return;
  const hEye = CAN_H - CAM_H;
  for (let y = 0; y < Math.min(ST.H, Math.ceil(top)); y++) {
    const dy = (ST.H / 2 - y) / (ST.H / 2);
    if (dy <= 0.001) continue;
    const sc = dy / hEye,
      z = ST.CAM_DEPTH / sc,
      half = CAN_SPAN * ROAD_W * sc * ST.W / 2,
      cx = ST.W / 2 - camX * sc * ST.W / 2,
      v = ((Math.floor((camZ + z) / SEG * 3)) % img.height + img.height) % img.height;
    ST.ctx.drawImage(img, 0, v, img.width, 1, Math.round(cx - half), y, Math.max(1, Math.round(2 * half)), 1);
  }
}
