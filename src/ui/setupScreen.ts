// Tela de acerto do carro (antes da corrida única e do treino, e no box do treino).
// Desenhada no próprio canvas do jogo, em 320×180: menu à esquerda, carro em polígonos com a peça em destaque,
// régua do ajuste com descrição e barras de atributos embaixo.
import { curModel, liveryChoice, setLiveryChoice, sliceStep } from "../render/carModels";
import { rebuildSprites } from "../render/indexed";
import { IMG } from "../render/sprites";
import { T } from "../core/tuning";
import { fmtWeight } from "../core/units";
import { t } from "../core/i18n";
import type { CarSetup } from "../core/types";
import { ST } from "../core/state";
import { sfx } from "../audio/audio";
import { startTrans } from "../game/camera";
import { SETUP_MAX, SETUP_MIN, setupStats } from "../game/setup";
import { drawCar3D, type CarPart } from "../render/car3d";
import { text, textW } from "../render/font";
import { R } from "../render/sprites";
import { CAR_COLORS, applyCarColor, saveProfile } from "./profile";

export interface SetupOpen {
  /** título no topo (ex.: CORRIDA UNICA - VICTORY BAY) */
  title: string;
  /** texto do botão de confirmar (LARGAR, COMECAR, VOLTAR AO BOX) */
  go: string;
  onGo: () => void;
  onBack: () => void;
  /** saída com o carro indo embora e som de passagem */
  flyby: boolean;
  /** false: sem cores nem pintura (no box do treino o carro já está na pista) */
  paint?: boolean;
}
type ItemId = 'down' | 'fuel' | 'nitro' | 'color' | 'color2' | 'livery' | 'view' | 'go' | 'back';
interface Item { id: ItemId; label: string }
const W = 320, H = 180;
const SLIDERS: Record<'down' | 'fuel' | 'nitro', { left: string; right: string; part: CarPart; desc: string[] }> = {
  down: { left: 'sl_speed', right: 'sl_corner', part: 'aero', desc: ['d_down1', 'd_down2', 'd_down3'] },
  fuel: { left: 'sl_eco', right: 'sl_power', part: 'engine', desc: ['d_fuel1', 'd_fuel2', 'd_fuel3'] },
  nitro: { left: 'sl_dur', right: 'sl_boost', part: 'nitro', desc: ['d_nitro1', 'd_nitro2', 'd_nitro3'] }
};
// câmeras das vistas; trocar de vista (ou sair) gira a câmera em volta do carro em vez de cortar
interface Cam { cx: number; cy: number; scale: number; yaw: number; pitch: number }
const CAMS: Record<'side' | '34', Cam> = {
  side: { cx: 212, cy: 84, scale: 37, yaw: 0, pitch: 0.1 },
  '34': { cx: 206, cy: 80, scale: 31, yaw: -0.62, pitch: 0.3 }
};
const CAM_DUR = 0.4;
/** duração da saída do carro até a transição (s) */
const FLY_DUR = 0.9;
const ease = (u: number) => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
let O: SetupOpen | null = null;
const S = {
  sel: 0,
  view: 'side' as 'side' | '34',
  cam: { ...CAMS.side } as Cam,
  camFrom: { ...CAMS.side } as Cam,
  camTo: { ...CAMS.side } as Cam,
  camT: 1,
  /** saída pedida: espera a câmera chegar na vista 3/4 para o carro arrancar */
  flyPending: false,
  t: 0,
  fly: -1,
  bump: { id: '' as string, t: 0 },
  off: null as HTMLCanvasElement | null,
  pad: { up: false, down: false, left: false, right: false, a: false, b: false },
  hit: [] as { x: number; y: number; w: number; h: number; fn: () => void }[]
};
let items: Item[] = [];
export function openSetup(o: SetupOpen) {
  O = o;
  const paint = o.paint !== false;
  items = [
    { id: 'down', label: 'st_down' }, { id: 'fuel', label: 'st_fuel' }, { id: 'nitro', label: 'st_nitro' },
    ...(paint ? [{ id: 'color', label: 'st_color' }, { id: 'color2', label: 'st_color2' }, ...(liveryList().length > 1 ? [{ id: 'livery', label: 'st_livery' }] : [])] as Item[] : []),
    { id: 'view', label: 'st_view' },
    { id: 'go', label: '' }, { id: 'back', label: 'st_back' }
  ];
  S.sel = 0;
  S.t = 0;
  S.fly = -1;
  S.flyPending = false;
  S.cam = { ...CAMS[S.view] };
  S.camT = 1;
  ST.state = 'setup';
  for (const id of ['gpMenu', 'prMenu', 'menu', 'pause']) document.getElementById(id)?.classList.add('hidden');
  applyCarColor();
}
const setup = (): CarSetup => ST.profile.setup;
/** pinturas do carro em uso ('nenhuma' primeiro) */
function liveryList() {
  const m = curModel();
  return ['nenhuma', ...(m && m.liveries ? m.liveries.map(l => l.id) : [])];
}
const liveryName = (id: string) => { const k = 'lv_' + id, s = t(k); return s === k ? id.toUpperCase() : s; };
/** o carro como aparece na pista (fatias empilhadas, vista de trás), para conferir cores e pintura */
function trackPreview(g: CanvasRenderingContext2D, x: number, y: number) {
  const m = curModel();
  if (!m || !IMG.slices || !IMG.slices.length) return;
  // a tela de acerto ainda é fixa em 320x180: o carro ampliado (telas largas) volta ao tamanho de 80x40 aqui
  const st = sliceStep(m), n = IMG.slices.length, k = 80 / m.w, w = 80, h = Math.round(m.h * k);
  for (let i = n - 1; i >= 0; i--) {
    const yy = y + Math.round(-st.up * k * i);
    if (i === m.wheelF || i === m.wheelR) g.drawImage(IMG.wheelSlice, x, yy, w, h);
    g.drawImage(IMG.slices[i], x, yy, w, h);
  }
}
function change(id: ItemId, d: number) {
  if (id === 'down' || id === 'fuel' || id === 'nitro') {
    const v = Math.max(SETUP_MIN, Math.min(SETUP_MAX, setup()[id] + d));
    if (v === setup()[id]) return;
    setup()[id] = v;
    saveProfile();
    S.bump = { id, t: 0.35 };
    sfx('beep');
  } else if (id === 'color' || id === 'color2') {
    const n = CAR_COLORS.length;
    ST.profile[id] = ((ST.profile[id] + d) % n + n) % n;
    saveProfile();
    applyCarColor();
    sfx('beep');
  } else if (id === 'livery') {
    const L = liveryList(), n = L.length, i = Math.max(0, L.indexOf(liveryChoice()));
    setLiveryChoice(L[((i + d) % n + n) % n]);
    rebuildSprites();
    sfx('beep');
  } else if (id === 'view') {
    S.view = S.view === 'side' ? '34' : 'side';
    moveCam(CAMS[S.view]);
    sfx('beep');
  }
}
function confirm() {
  const it = items[S.sel];
  if (it.id === 'go') go();
  else if (it.id === 'back') back();
  else if (it.id === 'view') change('view', 1);
  else S.sel = items.findIndex(q => q.id === 'go');
}
function moveCam(to: Cam) {
  S.camFrom = { ...S.cam };
  S.camTo = { ...to };
  S.camT = 0;
}
/** ocupado: câmera indo para a saída ou carro saindo (não aceita comandos) */
const busy = () => S.fly >= 0 || S.flyPending;
function go() {
  if (!O || busy()) return;
  if (O.flyby) {
    // sai sempre na vista 3/4: se estiver de lado, a câmera gira primeiro
    S.flyPending = true;
    // só a câmera gira; a opção de vista no menu continua como estava
    const c = S.camT < 1 ? S.camTo : S.cam;
    if (c.yaw !== CAMS['34'].yaw || c.pitch !== CAMS['34'].pitch) moveCam(CAMS['34']);
  } else {
    sfx('go');
    const o = O;
    O = null;
    o.onGo();
  }
}
function back() {
  if (!O || busy()) return;
  const o = O;
  O = null;
  o.onBack();
}
/** Teclado durante a tela. Devolve true se a tecla foi usada. */
export function setupKey(code: string): boolean {
  if (ST.state !== 'setup' || !O || busy()) return ST.state === 'setup';
  const id = items[S.sel].id;
  if (code === 'ArrowUp' || code === 'KeyW') S.sel = (S.sel + items.length - 1) % items.length;
  else if (code === 'ArrowDown' || code === 'KeyS') S.sel = (S.sel + 1) % items.length;
  else if (code === 'ArrowLeft' || code === 'KeyA') change(id, -1);
  else if (code === 'ArrowRight' || code === 'KeyD') change(id, 1);
  else if (code === 'Enter' || code === 'Space') confirm();
  else if (code === 'Escape' || code === 'Backspace') back();
  else if (code === 'KeyV') change('view', 1);
  else return false;
  return true;
}
function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    const b = (i: number) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const now = { up: b(12) || gp.axes[1] < -0.5, down: b(13) || gp.axes[1] > 0.5, left: b(14) || gp.axes[0] < -0.5, right: b(15) || gp.axes[0] > 0.5, a: b(0) || b(9), b: b(1) };
    const p = S.pad;
    if (now.up && !p.up) setupKey('ArrowUp');
    if (now.down && !p.down) setupKey('ArrowDown');
    if (now.left && !p.left) setupKey('ArrowLeft');
    if (now.right && !p.right) setupKey('ArrowRight');
    if (now.a && !p.a) setupKey('Enter');
    if (now.b && !p.b) setupKey('Escape');
    S.pad = now;
    break;
  }
}
/** Toque/clique: posição no canvas convertida para a tela de 320×180. */
export function setupPointer(e: PointerEvent) {
  if (ST.state !== 'setup' || !O || busy()) return;
  const r = ST.canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  for (const h of S.hit) if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) { h.fn(); return; }
}

// ---------- quadro ----------
export function setupFrame(dt: number) {
  S.t += dt;
  if (S.bump.t > 0) S.bump.t -= dt;
  readPad();
  if (S.camT < 1) {
    S.camT = Math.min(1, S.camT + dt / CAM_DUR);
    const e = ease(S.camT), a = S.camFrom, b = S.camTo;
    S.cam = { cx: a.cx + (b.cx - a.cx) * e, cy: a.cy + (b.cy - a.cy) * e, scale: a.scale + (b.scale - a.scale) * e, yaw: a.yaw + (b.yaw - a.yaw) * e, pitch: a.pitch + (b.pitch - a.pitch) * e };
  }
  if (S.flyPending && S.camT >= 1) {
    S.flyPending = false;
    S.fly = 0;
    sfx('flyby');
  }
  if (S.fly >= 0) {
    const before = S.fly;
    S.fly += dt;
    if (before < FLY_DUR && S.fly >= FLY_DUR && O) {
      const o = O;
      startTrans(() => { O = null; S.fly = -1; o.onGo(); });
    }
  }
  if (!S.off) {
    S.off = document.createElement('canvas');
    S.off.width = W;
    S.off.height = H;
  }
  const g = S.off.getContext('2d')!;
  draw(g);
  ST.ctx.imageSmoothingEnabled = false;
  ST.ctx.drawImage(S.off, 0, 0, ST.W, ST.H);
}
function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  R(g, '#0e0c18', x, y, w, h);
  R(g, '#3a3258', x, y, w, 1);
  R(g, '#3a3258', x, y + h - 1, w, 1);
  R(g, '#3a3258', x, y, 1, h);
  R(g, '#3a3258', x + w - 1, y, 1, h);
}
function draw(g: CanvasRenderingContext2D) {
  const P = ST.P_DAY, gold = P.gold, white = '#e8e8f0', grey = '#8a86a0';
  S.hit = [];
  // fundo com faixas diagonais
  R(g, '#1c1830', 0, 0, W, H);
  g.fillStyle = '#211c38';
  for (let x = -H; x < W; x += 16) for (let y = 0; y < H; y++) if (((y >> 0) & 15) < 8) g.fillRect(x + y, y, 8, 1);
  // cabeçalho
  R(g, '#2c2350', 0, 0, W, 15);
  R(g, gold, 0, 15, W, 1);
  text(g, t('setupTitle'), 5, 4, gold);
  text(g, O ? O.title : '', W - 5 - textW(O ? O.title : ''), 4, white);
  const st = ST.profile.setup;
  // ---- menu ----
  items.forEach((it, i) => {
    const y = 21 + i * 13, on = i === S.sel, act = it.id === 'go' || it.id === 'back';
    if (it.id === 'go') R(g, '#3a3258', 4, y - 2, 100, 1);
    if (on) {
      R(g, act ? '#7a3cc8' : '#4c2084', 4, y - 1, 100, 11);
      R(g, gold, 4, y - 1, 2, 11);
    }
    text(g, it.id === 'go' ? (O ? O.go : '') : t(it.label), 9, y + 1, on ? gold : act ? white : '#c8c4dc');
    if (it.id === 'down' || it.id === 'fuel' || it.id === 'nitro') {
      for (let k = 0; k < 5; k++) {
        const v = k - 2, x = 80 + k * 4, cur = st[it.id] === v;
        R(g, cur ? (on ? gold : white) : '#3a3258', x, y + (cur ? 1 : 3), 3, cur ? 7 : 3);
      }
    } else if (it.id === 'color' || it.id === 'color2') {
      const c = CAR_COLORS[ST.profile[it.id]] || CAR_COLORS[0];
      R(g, '#000000', 90, y, 12, 9);
      R(g, c[1], 91, y + 1, 10, 7);
      R(g, c[3], 91, y + 1, 10, 1);
    } else if (it.id === 'livery') { const nm = liveryName(liveryChoice()); text(g, nm, 104 - 3 - textW(nm), y + 1, on ? gold : grey); }
    else if (it.id === 'view') text(g, S.view === 'side' ? t('st_side') : '3/4', 104 - 3 - textW(S.view === 'side' ? t('st_side') : '3/4'), y + 1, on ? gold : grey);
    S.hit.push({ x: 4, y: y - 1, w: 100, h: 12, fn: () => { if (S.sel === i) confirm(); else S.sel = i; } });
  });
  // ---- carro ----
  panel(g, 108, 19, 208, 80);
  const cur = items[S.sel].id;
  const hi: CarPart | null = cur === 'down' || cur === 'fuel' || cur === 'nitro' ? SLIDERS[cur].part : cur === 'color2' ? 'paint2' : null;
  g.save();
  g.beginPath();
  g.rect(109, 20, 206, 78);
  g.clip();
  // piso do estúdio: linhas em perspectiva
  R(g, '#16132a', 109, 70, 206, 28);
  for (let k = 0; k < 5; k++) R(g, '#201c3a', 109, 72 + k * k * 1.3, 206, 1);
  const fly = S.fly >= 0 ? S.fly : 0, u = (fly / FLY_DUR) * (fly / FLY_DUR);
  // na saída a câmera continua girando um pouco, acompanhando o carro
  const c = S.cam, follow = S.fly >= 0 ? -0.3 * ease(Math.min(1, S.fly / FLY_DUR)) : 0;
  drawCar3D(g, {
    cx: c.cx, cy: c.cy, scale: c.scale, yaw: c.yaw + follow, pitch: c.pitch,
    x: u * 12, hi: busy() ? null : hi, t: S.t, flame: S.fly >= 0,
    colors: { c: P.carC, cd: P.carCD, cl: P.carCL, s: P.carS, sd: P.carSD }
  });
  g.restore();
  // peso do carro (informativo; tuning.json > peso)
  text(g, t('weight') + ' ' + fmtWeight(T.peso.carro), 113, 23, '#8a86a0', 1, null);
  // ---- régua e descrição ----
  panel(g, 108, 101, 208, 40);
  if (cur === 'down' || cur === 'fuel' || cur === 'nitro') {
    const sl = SLIDERS[cur];
    const sL = t(sl.left), sR = t(sl.right);
    text(g, sL, 113, 105, grey);
    text(g, sR, 311 - textW(sR), 105, grey);
    const x0 = 113 + textW(sL) + 6, x1 = 311 - textW(sR) - 6, n = 5;
    R(g, '#3a3258', x0, 108, x1 - x0, 1);
    for (let k = 0; k < n; k++) {
      const x = Math.round(x0 + (x1 - x0) * k / (n - 1)), v = k - 2, on = st[cur] === v;
      R(g, k === 2 ? grey : '#3a3258', x, 106, 1, 5);
      if (on) {
        const b = S.bump.id === cur && S.bump.t > 0 ? 1 : 0;
        R(g, '#000000', x - 3, 104 - b, 7, 9);
        R(g, gold, x - 2, 105 - b, 5, 7);
      }
      S.hit.push({ x: x - 5, y: 102, w: 10, h: 12, fn: () => { S.sel = items.findIndex(q => q.id === cur); change(cur, v - st[cur]); } });
    }
    sl.desc.forEach((l, i) => text(g, t(l), 113, 115 + i * 8, white, 1, null));
  } else if (cur === 'color' || cur === 'color2') {
    const idx = ST.profile[cur];
    CAR_COLORS.forEach((c, i) => {
      const x = 113 + (i % 16) * 12, y = 105 + Math.floor(i / 16) * 10;
      R(g, i === idx ? gold : '#000000', x, y, 11, 9);
      R(g, c[1], x + 1, y + 1, 9, 7);
      R(g, c[3], x + 1, y + 1, 9, 1);
      R(g, c[2], x + 1, y + 7, 9, 1);
      S.hit.push({ x, y, w: 11, h: 9, fn: () => { S.sel = items.findIndex(q => q.id === cur); change(cur, i - ST.profile[cur]); } });
    });
    const c = CAR_COLORS[idx] || CAR_COLORS[0];
    text(g, t('c' + idx), 113, 129, gold, 1, null);
    text(g, t(cur === 'color' ? 'colBody' : 'colTrim'), 311 - textW(t(cur === 'color' ? 'colBody' : 'colTrim')), 129, grey, 1, null);
  } else if (cur === 'livery') {
    // nome da pintura com setas clicáveis à esquerda e o carro como fica na pista à direita
    const L = liveryList(), i = Math.max(0, L.indexOf(liveryChoice())), nm = liveryName(L[i]);
    text(g, '<', 113, 112, gold, 1, null);
    text(g, nm, 123, 112, gold, 1, null);
    text(g, '>', 125 + textW(nm), 112, gold, 1, null);
    text(g, (i + 1) + '/' + L.length, 113, 104, '#8a86a0', 1, null);
    S.hit.push({ x: 109, y: 108, w: 12, h: 14, fn: () => { S.sel = items.findIndex(q => q.id === 'livery'); change('livery', -1); } });
    S.hit.push({ x: 121 + textW(nm), y: 108, w: 14, h: 14, fn: () => { S.sel = items.findIndex(q => q.id === 'livery'); change('livery', 1); } });
    text(g, t('d_livery1'), 113, 124, '#8a86a0', 1, null);
    g.save();
    g.beginPath();
    g.rect(109, 102, 206, 38);
    g.clip();
    trackPreview(g, 230, 100);
    g.restore();
  } else if (cur === 'view') {
    ['d_view1', 'd_view2'].forEach((l, i) => text(g, t(l), 113, 110 + i * 9, white, 1, null));
  } else if (cur === 'go') {
    ['d_go1', 'd_go2', 'd_go3'].forEach((l, i) => text(g, t(l), 113, 107 + i * 9, white, 1, null));
  } else {
    ['d_back1'].forEach((l, i) => text(g, t(l), 113, 110 + i * 9, white, 1, null));
  }
  // ---- atributos ----
  panel(g, 4, 143, 312, 34);
  const stats = setupStats(st);
  stats.bars.forEach((b, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = 9 + col * 156, y = 147 + row * 10;
    text(g, b.label, x, y, '#c8c4dc', 1, null);
    const bx = x + 68, bw = 36;
    R(g, '#000000', bx - 1, y, bw + 2, 7);
    R(g, '#2a2444', bx, y + 1, bw, 5);
    const v = Math.round(bw * b.v), v0 = Math.round(bw * b.v0);
    R(g, '#3c74dc', bx, y + 1, Math.min(v, v0), 5);
    R(g, '#80b2f6', bx, y + 1, Math.min(v, v0), 1);
    if (v > v0) R(g, '#30c060', bx + v0, y + 1, v - v0, 5);
    if (v < v0) { R(g, '#e03030', bx + v, y + 1, v0 - v, 1); R(g, '#e03030', bx + v, y + 5, v0 - v, 1); R(g, '#e03030', bx + v0 - 1, y + 1, 1, 5); }
    R(g, white, bx + v0, y - 1, 1, 9);
    text(g, b.info, x + 108, y, v > v0 ? '#70e0a0' : v < v0 ? '#ff7a6a' : white, 1, null);
  });
}

export function init() {
  addEventListener('pointerdown', setupPointer);
}
