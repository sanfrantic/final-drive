// Fundo com camadas de parallax.
import { ambient } from "./ambient";
import { T } from "../core/tuning";
import { ST } from "../core/state";
import { clamp, rng } from "../core/util";
import { P, mixHex } from "./palette";
import { type HLayer, type HorizonId, buildHorizon, currentHorizon } from "./horizons";
import { R, disc, mk } from "./sprites";
import { IDX, indexLate, unindex } from "./indexed";

// ================= Fundo (camadas de parallax) =================
/** camadas do fundo (céu, nuvens, montanhas, morros…) */
export const bg: Record<string, HTMLCanvasElement> = {};
/** camadas de cada horizonte já montadas */
const HCACHE: Partial<Record<HorizonId, HLayer[]>> = {};
let hzKey = '';
function hzCheck() {
  const k = ST.W + 'x' + ST.H + ':' + IDX.gen + ':' + (ST.dark > 0.5 ? 'n' : 'd') + ':' + IDX.ready;
  if (k === hzKey) return;
  hzKey = k;
  for (const id of Object.keys(HCACHE) as HorizonId[]) { unindex(HCACHE[id]!.map(l => l.img)); delete HCACHE[id]; }
}
export function buildBG() {
  const hz = Math.round(ST.H * 0.5);
  // céu quase liso, como no Top Gear 2: o tom de cima ocupa a maior parte; a transição fica nos ~30% acima do
  // horizonte, com uma linha de xadrez em cada emenda (guia de estilo > Céu)
  bg.sky = mk(ST.W, ST.H, g => {
    const bands = [P.sky0, P.sky1, P.sky2, P.sky3, P.sky4],
      fr = [0.42, 0.26, 0.12, 0.11, 0.09];
    let y = 0;
    bands.forEach((c, i) => {
      const h = Math.round(hz * fr[i]);
      R(g, c, 0, y, ST.W, h + 1);
      if (i > 0) for (let x = 0; x < ST.W; x += 2) R(g, bands[i - 1], x, y, 1, 1);
      y += h;
    });
    R(g, P.sky4, 0, y, ST.W, ST.H - y);
  });
  // estrelas, lua e sol numa camada própria, que se desloca com as curvas (parallax mais lento que as nuvens)
  bg.celes = mk(ST.W * 2, hz, g => {
    const LW2 = ST.W * 2;
    {
      const ns = Math.round(70 * clamp((ST.dark - 0.45) / 0.55, 0, 1)),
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
  // nuvens (guia de estilo > Nuvens): poucas, achatadas e irregulares; topo iluminado, corpo, base na sombra
  // puxada para a cor do céu, e borda desfeita em xadrez. As mais baixas (perto do horizonte) são menores e mais apagadas.
  bg.clouds = mk(LW, Math.round(ST.H * 0.3), (g, w, h) => {
    const r = rng(11);
    const lit = P.cloud, mid = mixHex(P.cloud, P.cloudS, 0.45), sh = P.cloudS;
    const cloud = (cx: number, cy: number, cw: number, ch: number, fade: number) => {
      // forma: "bolas" de tamanhos variados, maiores no meio, algumas empilhadas; base reta e achatada
      const blobs: [number, number, number, number][] = [];
      const nb = 6 + Math.floor(r() * 5);
      for (let i = 0; i < nb; i++) {
        const k = (i + 0.5) / nb - 0.5, big = 1 - Math.abs(k) * 1.3;
        const bw = cw * (0.16 + 0.22 * big * (0.6 + r() * 0.6)), bh = ch * (0.5 + 0.7 * big * (0.6 + r() * 0.6));
        blobs.push([cx + k * cw * 1.5 + (r() - 0.5) * cw * 0.15, cy - bh * (0.15 + r() * 0.35), bw, bh]);
      }
      const x0 = Math.floor(cx - cw * 1.2), x1 = Math.ceil(cx + cw * 1.2), y0 = Math.floor(cy - ch * 2.2), y1 = Math.ceil(cy + 1);
      const L = [-0.45, -0.75, 0.5], ln = Math.hypot(...L);
      const shade = (x: number, y: number) => {
        if (y > cy) return -1;
        let best = 0, lam = 0;
        for (const [bx, by, bw, bh] of blobs) {
          const u = (x - bx) / bw, t = (y - by) / bh, v = 1 - (u * u + t * t);
          if (v > best) { best = v; lam = (u * L[0] + t * L[1] + Math.sqrt(v) * L[2]) / ln; }
        }
        if (best <= 0) return -1;
        // a base (perto da linha reta de baixo) fica sempre na sombra
        if (cy - y < ch * (0.22 + 0.14 * Math.sin(x * 0.55 + cx) + 0.08 * Math.sin(x * 1.7))) lam = Math.min(lam, 0.18);
        return best < 0.2 ? -2 - lam : lam; // -2-: borda (para o xadrez)
      };
      const tone = (a: string) => fade > 0 ? mixHex(a, P.sky3, fade) : a;
      const cL = tone(lit), cM = tone(mid), cS = tone(sh);
      const pick = (lam: number, x: number, y: number) => {
        const d = (x + y) % 2;
        if (lam > 0.78 || lam > 0.72 && d) return cL;
        if (lam > 0.42 || lam > 0.36 && d) return cM;
        return cS;
      };
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        let v = shade(x, y);
        if (v === -1) continue;
        if (v <= -2) { if ((x + y) % 2) continue; v = -2 - v; }
        R(g, pick(v, x, y), x, y, 1, 1);
      }
    };
    // duas ou três nuvens grandes no alto, algumas pequenas e baixas perto do horizonte
    // quantidade e tamanho vêm do ambiente da pista (render/ambient.ts): cúmulos na baía, cirros na montanha…
    const C = ambient().clouds;
    for (let i = 0; i < C.big; i++) cloud(Math.round((i + 0.2 + r() * 0.5) * w / C.big), Math.round(h * (0.5 + r() * 0.12)), C.bigW[0] + r() * C.bigW[1], C.bigH[0] + r() * C.bigH[1], 0);
    for (let i = 0; i < C.small; i++) cloud(Math.round((i + r()) * w / C.small), Math.round(h * (0.78 + r() * 0.14)), 8 + r() * 8, 2 + r() * 2, 0.55);
    // cirros: faixas finas e claras bem no alto
    for (let i = 0; i < C.cirrus; i++) {
      const cx = Math.round(r() * w), cy = Math.round(h * (0.06 + r() * 0.08)), len = 30 + Math.round(r() * 40);
      for (let k = 0; k < len; k++) if ((k + i) % 3) R(g, mixHex(P.cloud, P.sky0, 0.55), (cx + k) % w, cy + (k > len * 0.6 ? 1 : 0), 1, 1);
    }
  });
  // camadas do horizonte: montadas na primeira vez que cada horizonte aparece, na paleta indexada (a troca de horário
  // só recolore); refeitas quando muda a largura da tela, a captura dos sprites ou o lado noite/dia (janelas acesas)
  hzCheck();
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
  layer(bg.clouds, ST.offs.sky, Math.round(ST.H * 0.5) - bg.clouds.height - Math.round(ST.H * 0.04) + d);
  hzCheck();
  const id = currentHorizon(), ls = HCACHE[id] || (HCACHE[id] = indexLate(() => buildHorizon(id), r => r.map(l => l.img)));
  ls.forEach((l, i) => layer(l.img, ST.offs.hill * l.par, hz - l.img.height + (i === ls.length - 1 ? 1 : 0)));
  R(ST.ctx, P.grassD, 0, hz + 1, ST.W, ST.H - hz);
}

// ================= Projeção e desenho =================
// ---------- Túneis ----------
