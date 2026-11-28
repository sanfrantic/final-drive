// Cena do box vista de cima.
import { ST } from "../core/state";
import { t as tr } from "../core/i18n";
import { clamp, fmt, lerp } from "../core/util";
import { nitro } from "../game/world";
import { FONT, text, textW } from "./font";
import { IMG, R, disc } from "./sprites";
import { PIT_MENU, pitMenuBox, pitMenuOpen } from "../game/pit";

// ---------- cena do box, vista de cima (como no Top Gear) ----------
export function drawStrRot(g: CanvasRenderingContext2D, str: string, x: number, y: number, color: string, s: number) {
  g.fillStyle = color;
  let cy = y;
  for (const ch of str) {
    const gl = FONT[ch];
    if (gl) {
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (gl[r].charCodeAt(c) === 49) g.fillRect(x + r * s, cy + (4 - c) * s, s, s);
    }
    cy -= 6 * s;
  }
}
export function renderPit() {
  const pit = ST.pit!;
  const t = pit.t,
    k = Math.max(1, Math.floor(ST.H / 90)),
    img = IMG.carTop,
    cw = img.width * k,
    ch = img.height * k,
    blink = Math.floor(ST.tGlobal * 6) % 2;
  // chão, faixa zebrada, linhas e ferramentas
  R(ST.ctx, '#4e4a5e', 0, 0, ST.W, ST.H);
  for (let y = 0; y < ST.H; y += 6) R(ST.ctx, '#47435a', 0, y, ST.W, 1);
  for (let y = -20; y < ST.H; y += 16) {
    for (let i = 0; i < 8; i++) R(ST.ctx, ST.P_DAY.gold, i, y + i, 12, 8);
    for (let i = 0; i < 8; i++) R(ST.ctx, '#14121c', i, y + 8 + i, 12, 8);
  }
  R(ST.ctx, '#14121c', 20, 0, 2, ST.H);
  R(ST.ctx, '#e8e8f0', 0, ST.H - 6, ST.W, 2);
  for (let x = 8; x < ST.W; x += 24) {
    R(ST.ctx, '#e8e8f0', x, ST.H - 9, 5, 3);
  }
  // pilha de pneus novos e ferramentas
  for (let i = 0; i < 3; i++) {
    disc(ST.ctx, '#14121c', Math.round(ST.W * 0.28) + i * 20, 12, 10);
    disc(ST.ctx, '#3a3848', Math.round(ST.W * 0.28) + i * 20, 12, 6);
    disc(ST.ctx, '#8a8a9a', Math.round(ST.W * 0.28) + i * 20, 12, 3);
  }
  R(ST.ctx, '#9a9aaa', Math.round(ST.W * 0.5), 6, 18, 3);
  R(ST.ctx, '#9a9aaa', Math.round(ST.W * 0.5) + 16, 3, 3, 9);
  R(ST.ctx, '#c83030', Math.round(ST.W * 0.62), 2, 14, 12);
  R(ST.ctx, '#e8e8f0', Math.round(ST.W * 0.62) + 3, 4, 8, 2);
  const stopX = Math.round(ST.W * 0.14),
    cy = Math.round(ST.H / 2 - ch / 2 + 4);
  drawStrRot(ST.ctx, 'STOP', stopX - 12 - 7 * 2, cy + ch / 2 + 2 * 6 * 2 - 6, '#e8e8f0', 2);
  // carro entrando, parado e saindo
  let cx;
  if (t < pit.T0) {
    const u = t / pit.T0;
    cx = lerp(ST.W + 10, stopX, 1 - (1 - u) * (1 - u));
  } else if (pit.goT === null || t < pit.leaveT) cx = stopX;else {
    const u = clamp((t - pit.leaveT) / 0.9, 0, 1);
    cx = stopX - u * u * (ST.W + cw);
  }
  const lifted = t >= pit.T1 && (pit.goT === null || t < pit.leaveT) ? 1 : 0; // macaco: o carro sobe 1 px
  R(ST.ctx, '#2e2a3c', Math.round(cx) + 4, cy + 4, cw, ch);
  ST.ctx.drawImage(img, Math.round(cx) - lifted, cy - lifted, cw, ch);
  // troca de pneus: um mecânico em cada roda, em sequência; a roda atual pisca
  const WH = [[16, 0, -1], [16, 46, 1], [70, 0, -1], [70, 46, 1]];
  if (t >= pit.T0 && (pit.goT === null || t < pit.leaveT)) WH.forEach(([wx, wy, sd], i) => {
    const x = Math.round(cx + wx * k),
      y = Math.round(cy + wy * k),
      my = sd < 0 ? y - 7 * k : y + 4 * k + 1;
    const cur = pit.goT === null && ST.tire < 1 && t >= pit.T1 && i === pit.wheel,
      done = t >= pit.T1 && (ST.tire >= 1 || i < pit.wheel);
    // mecânico visto de cima: ombros + capacete
    R(ST.ctx, '#c83030', x + 2 * k, my, 10 * k, 4 * k);
    disc(ST.ctx, done ? '#30c060' : ST.P_DAY.gold, x + 7 * k, my + 2 * k, Math.round(2.2 * k));
    if (cur) {
      if (blink) R(ST.ctx, '#e8e8f0', x - 1, y - 1, 14 * k + 2, 4 * k + 2);
      R(ST.ctx, '#9a9aaa', x + 6 * k, sd < 0 ? my + 4 * k : my - 2 * k, 2 * k, 2 * k);
    } else if (done) R(ST.ctx, '#3a3848', x + 2 * k, y + k, 10 * k, 2 * k);
  });
  // mangueira de combustível descendo até a tampa
  const hoseU = t < pit.T0 - 0.1 ? 0 : pit.goT === null ? clamp((t - pit.T0 + 0.1) / (pit.T1 - pit.T0 + 0.1), 0, 1) : clamp(1 - (t - pit.goT) / 0.25, 0, 1);
  if (hoseU > 0) {
    const fx = Math.round(cx + 62 * k),
      yb = Math.round(lerp(-10, cy + 6 * k, hoseU));
    R(ST.ctx, '#14121c', fx, 0, 3, yb);
    R(ST.ctx, ST.P_DAY.gold, fx - 2, yb, 7, 5);
    if (pit.goT === null && ST.fuel < 1 && t > pit.T1 && Math.floor(t * 12) % 2) R(ST.ctx, '#fff0b0', fx, yb + 5, 3, 2);
  }
  // medidores verticais: combustível (F/E) e pneus (P)
  const gauge = (gx: number, v: number, lab: string, cols: string) => {
    const gy = Math.round(ST.H * 0.18),
      gh = Math.round(ST.H * 0.62);
    text(ST.ctx, lab[0], gx + 1, gy - 10, '#e8e8f0');
    text(ST.ctx, lab[1], gx + 1, gy + gh + 3, '#e8e8f0');
    R(ST.ctx, '#14121c', gx - 1, gy - 1, 9, gh + 2);
    const fh = Math.round(gh * v);
    for (let y = 0; y < fh; y += 3) {
      const f = y / gh;
      R(ST.ctx, f < 0.25 ? '#e03030' : f < 0.5 ? '#f8c030' : cols, gx, gy + gh - y - 2, 7, 2);
    }
  };
  gauge(ST.W - 18, ST.fuel, 'FE', '#30c060');
  gauge(ST.W - 34, ST.tire, 'P ', '#58b8f0');
  text(ST.ctx, tr('nitro'), 6, ST.H - 22, ST.P_DAY.glass);
  R(ST.ctx, '#14121c', 40, ST.H - 22, 46, 7);
  R(ST.ctx, ST.P_DAY.glass, 41, ST.H - 21, Math.round(44 * nitro.tank), 5);
  text(ST.ctx, tr('box'), 6, 6, ST.P_DAY.gold);
  text(ST.ctx, fmt(ST.lapTime), ST.W - 72, 6, '#e8e8f0');
  const msg = pit.goT !== null ? tr('go') : t < pit.T1 ? '' : ST.tire < 1 && pit.choice !== 'fuel' ? tr('changingTires') : pit.ready ? tr('accelToLeave') : '';
  if (pit.goT !== null) {
    const sc = 3;
    text(ST.ctx, msg, Math.round(ST.W / 2 - textW(msg, sc) / 2), Math.round(ST.H * 0.4), ST.P_DAY.gold, sc);
  } else if (msg && (msg !== tr('accelToLeave') || blink)) text(ST.ctx, msg, Math.round(ST.W / 2 - textW(msg) / 2), ST.H - 20, msg === tr('changingTires') ? '#e8e8f0' : ST.P_DAY.gold);
  // treino: menu do box
  if (pitMenuOpen()) {
    const m = pitMenuBox(), g = ST.ctx;
    R(g, '#000000', m.x - 1, m.y - 1, m.w + 2, m.h + 2);
    R(g, '#1c1830', m.x, m.y, m.w, m.h);
    R(g, ST.P_DAY.gold, m.x, m.y, m.w, 1);
    text(g, tr('pitWhat'), m.x + 6, m.y + 4, ST.P_DAY.gold);
    PIT_MENU.forEach((l, i) => {
      const y = m.y + 15 + i * 11, on = i === pit.menuSel;
      if (on) R(g, '#4c2084', m.x + 2, y - 1, m.w - 4, 10);
      text(g, tr(l), m.x + 8, y + 1, on ? ST.P_DAY.gold : '#e8e8f0');
    });
  }
}
