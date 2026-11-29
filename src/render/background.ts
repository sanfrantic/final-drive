// Fundo com camadas de parallax.
import { T } from "../core/tuning";
import { ST } from "../core/state";
import { clamp, rng } from "../core/util";
import { P } from "./palette";
import { R, disc, mk } from "./sprites";

// ================= Fundo (camadas de parallax) =================
/** camadas do fundo (céu, nuvens, montanhas, morros…) */
export const bg: Record<string, HTMLCanvasElement> = {};
export function buildBG() {
  const hz = Math.round(ST.H * 0.5);
  bg.sky = mk(ST.W, ST.H, g => {
    const bands = [P.sky0, P.sky1, P.sky2, P.sky3, P.sky4],
      fr = [0.3, 0.22, 0.18, 0.16, 0.14];
    let y = 0;
    bands.forEach((c, i) => {
      const h = Math.round(hz * fr[i]);
      R(g, c, 0, y, ST.W, h + 1);
      y += h;
    });
    R(g, P.sky4, 0, y, ST.W, ST.H - y);
  });
  // estrelas, lua e sol numa camada própria, que se desloca com as curvas (parallax mais lento que as nuvens)
  bg.celes = mk(ST.W * 2, hz, g => {
    const LW2 = ST.W * 2;
    {
      const ns = Math.round(140 * clamp((ST.dark - 0.45) / 0.55, 0, 1)),
        r = rng(31);
      for (let i = 0; i < ns; i++) {
        const sx = Math.floor(r() * LW2),
          sy = Math.floor(r() * hz * 0.75);
        R(g, r() < 0.2 ? '#f8e8a0' : r() < 0.5 ? '#c8d0f0' : '#ffffff', sx, sy, 1, 1);
      }
    }
    if (ST.dark > 0.75) {
      const mx = Math.round(ST.W * 0.72),
        my = Math.round(ST.H * 0.2),
        mr = Math.max(4, Math.round(ST.H * 0.045));
      disc(g, '#e8e6d0', mx, my, mr);
      disc(g, '#c8c6b0', mx + Math.round(mr * 0.3), my - Math.round(mr * 0.2), Math.max(1, Math.round(mr * 0.25)));
      disc(g, '#d4d2bc', mx - Math.round(mr * 0.35), my + Math.round(mr * 0.3), Math.max(1, Math.round(mr * 0.2)));
    }
    if (ST.warm > 0.25 && ST.dark < 0.85) {
      const sr = Math.round(ST.H * 0.09),
        sy = hz - Math.round(ST.H * 0.03) + Math.round(Math.max(0, ST.dark - 0.3) * ST.H * 0.25);
      disc(g, '#ffcf78', Math.round(ST.W * 0.3), sy, sr);
      disc(g, '#ffe6a8', Math.round(ST.W * 0.3), sy, Math.round(sr * 0.7));
    }
  });
  const LW = ST.W * 2;
  bg.clouds = mk(LW, Math.round(ST.H * 0.2), (g, w, h) => {
    const r = rng(7);
    for (let i = 0; i < 9; i++) {
      const cx = Math.round(r() * (w - 60)) + 30,
        cy = Math.round(h * 0.4 + r() * h * 0.35),
        s = 6 + Math.round(r() * 6);
      disc(g, P.cloudS, cx, cy + 2, s);
      disc(g, P.cloud, cx - s, cy + 2, Math.round(s * 0.7));
      disc(g, P.cloud, cx + s, cy + 3, Math.round(s * 0.6));
      disc(g, P.cloud, cx, cy, s - 1);
      R(g, P.cloudS, cx - s * 2, cy + s - 1, s * 4, 2);
    }
  });
  const mh = Math.round(ST.H * 0.2);
  bg.mtn = mk(LW, mh, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const a = 2 * Math.PI * x / w;
      const f = (v: number) => h * (0.45 + 0.25 * Math.sin(2 * a + v) + 0.15 * Math.sin(5 * a + 1 + v) + 0.1 * Math.sin(11 * a + 2 + v));
      const hh = Math.round(clamp(f(0), 2, h)),
        prev = Math.round(clamp(f(0) - 0.0001, 2, h));
      const d = Math.cos(2 * a) * 2 + Math.cos(5 * a + 1) * 5 * 0.6;
      R(g, P.mtn, x, h - hh, 1, hh);
      if (d > 0) R(g, P.mtnL, x, h - hh, 1, Math.round(hh * 0.5));
      if (hh > h * 0.78) R(g, P.snow, x, h - hh, 1, 2);
    }
  });
  const hh = Math.round(ST.H * 0.12);
  bg.hills = mk(LW, hh, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const a = 2 * Math.PI * x / w;
      const v = Math.round(h * (0.45 + 0.2 * Math.sin(3 * a) + 0.15 * Math.sin(7 * a + 0.5)));
      R(g, P.hill, x, h - v, 1, v);
      R(g, P.hillL, x, h - v, 1, 1);
    }
    for (let x = 4; x < w; x += 7) {
      const a = 2 * Math.PI * x / w;
      const v = Math.round(h * (0.45 + 0.2 * Math.sin(3 * a) + 0.15 * Math.sin(7 * a + 0.5)));
      disc(g, P.leaf0, x, h - v + 1, 2);
    }
  });
}
export function layer(img: HTMLCanvasElement, off: number, y: number) {
  const w = img.width;
  const x = -((off % w + w) % w);
  ST.ctx.drawImage(img, Math.round(x), y);
  ST.ctx.drawImage(img, Math.round(x) + w, y);
}
/** Deslocamento vertical do fundo (px): o horizonte desce nas subidas e sobe nas descidas (tuning.json > relevo). */
export const HZ = { d: 0, t: -1 };
export function horizonUpdate(slopePctNow: number) {
  const now = ST.tGlobal, dt = HZ.t < 0 ? 0 : Math.max(0, Math.min(0.1, now - HZ.t));
  HZ.t = now;
  const target = slopePctNow * T.relevo.horizontePorPorcento * ST.H / 180;
  HZ.d += (target - HZ.d) * (T.relevo.suavizacao > 0 ? Math.min(1, dt / T.relevo.suavizacao) : 1);
}
export function drawBG() {
  const d = Math.round(HZ.d),
    hz = Math.round(ST.H * 0.5) + d;
  if (d > 0) R(ST.ctx, P.sky0, 0, 0, ST.W, d);
  ST.ctx.drawImage(bg.sky, 0, d);
  layer(bg.celes, ST.offs.sky * 0.5, d);
  layer(bg.clouds, ST.offs.sky, Math.round(ST.H * 0.04) + d);
  layer(bg.mtn, ST.offs.mtn, hz - bg.mtn.height);
  layer(bg.hills, ST.offs.hill, hz - bg.hills.height + 1);
  R(ST.ctx, P.grassD, 0, hz + 1, ST.W, ST.H - hz);
}

// ================= Projeção e desenho =================
// ---------- Túneis ----------
