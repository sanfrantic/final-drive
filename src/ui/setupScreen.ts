// Tela de acerto do carro (antes da corrida única e do treino, e no box do treino).
// Desenhada no canvas na resolução da tela (P127; até o P126 era em 320×180 ampliada), no estilo do menu principal:
// menu à esquerda, carro em polígonos com a peça em destaque, régua do ajuste com descrição e barras de atributos
// embaixo. As posições são relativas ao tamanho da tela.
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
import { smallText, smallW } from "../render/fontSmall";
import { R } from "../render/sprites";
import { CAR_COLORS, applyCarColor, saveProfile } from "./profile";
import { CARD_ON, background, canvasPos, gapW, header, margin, panel as wpanel, prompts } from "./widgets";
import { P as PAL } from "../render/palette";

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
const SLIDERS: Record<'down' | 'fuel' | 'nitro', { left: string; right: string; part: CarPart; desc: string[] }> = {
  down: { left: 'sl_speed', right: 'sl_corner', part: 'aero', desc: ['d_down1', 'd_down2', 'd_down3'] },
  fuel: { left: 'sl_eco', right: 'sl_power', part: 'engine', desc: ['d_fuel1', 'd_fuel2', 'd_fuel3'] },
  nitro: { left: 'sl_dur', right: 'sl_boost', part: 'nitro', desc: ['d_nitro1', 'd_nitro2', 'd_nitro3'] }
};
// câmeras das vistas; trocar de vista (ou sair) gira a câmera em volta do carro em vez de cortar.
// cx/cy em frações do quadro do carro; scale em relação a um quadro de 208x80 (o do layout antigo)
interface Cam { cx: number; cy: number; scale: number; yaw: number; pitch: number }
const CAMS: Record<'side' | '34', Cam> = {
  side: { cx: 0.5, cy: 0.81, scale: 37, yaw: 0, pitch: 0.1 },
  '34': { cx: 0.47, cy: 0.76, scale: 31, yaw: -0.62, pitch: 0.3 }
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
  document.getElementById('menu')?.classList.add('hidden');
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
function trackPreview(g: CanvasRenderingContext2D, right: number, bottom: number) {
  const m = curModel();
  if (!m || !IMG.slices || !IMG.slices.length) return;
  // tamanho real do carro na pista nesta resolução, apoiado no canto de baixo à direita do quadro
  const st = sliceStep(m), n = IMG.slices.length, x = right - m.w, y = bottom - m.h;
  for (let i = n - 1; i >= 0; i--) {
    const yy = y + Math.round(-st.up * i);
    if (i === m.wheelF || i === m.wheelR) g.drawImage(IMG.wheelSlice, x, yy);
    g.drawImage(IMG.slices[i], x, yy);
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
/** Toque/clique: posição em pixels da tela do jogo. */
export function setupPointer(e: PointerEvent) {
  if (ST.state !== 'setup' || !O || busy()) return;
  const [x, y] = canvasPos(e);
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
  draw(ST.ctx);
}
/** quadro escuro com borda (carro, régua, atributos) */
function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  wpanel(g, x, y, w, h, PAL.dark, 6);
}
function draw(g: CanvasRenderingContext2D) {
  const P = ST.P_DAY, gold = PAL.gold, white = PAL.white, grey = PAL.rock, W = ST.W, H = ST.H;
  S.hit = [];
  background(g, S.t);
  header(g, O ? O.title : '', t('setupTitle'), 10);
  const st = ST.profile.setup;
  // layout: menu à esquerda, carro e régua à direita, atributos embaixo em toda a largura
  const M = margin(), G = gapW(), top = 30, statsH = 36, bot = H - 16, sy0 = bot - statsH,
    lw = Math.max(108, Math.round((W - 2 * M) * 0.3)), rx = M + lw + G, rw = W - M - rx,
    n = items.length, step = Math.max(10, Math.min(16, Math.floor((sy0 - G / 2 - top) / n))), ih = step < 13 ? step - 1 : step - 3;
  // ---- menu ----
  const blink = Math.floor(S.t * 4) % 2;
  items.forEach((it, i) => {
    const y = top + i * step, on = i === S.sel, act = it.id === 'go' || it.id === 'back';
    const fill = it.id === 'go' ? (on ? PAL.pur : PAL.purD) : on ? CARD_ON() : PAL.dark;
    wpanel(g, M, y, lw, ih, fill, 4, on ? (blink ? gold : PAL.goldD) : undefined);
    const ty = y + Math.round((ih - 7) / 2);
    const label = it.id === 'go' ? (O ? O.go : '') : t(it.label);
    if (it.id === 'go') text(g, label, M + Math.round((lw - textW(label)) / 2), ty, on ? white : grey, 1, PAL.black);
    else text(g, label, M + 8, ty, on ? white : act ? white : grey, 1, PAL.black);
    const rEdge = M + lw - 6;
    if (it.id === 'down' || it.id === 'fuel' || it.id === 'nitro') {
      for (let k = 0; k < 5; k++) {
        const v = k - 2, x = rEdge - 20 + k * 4, cur = st[it.id] === v;
        R(g, cur ? (on ? gold : white) : PAL.rockD, x, ty + (cur ? 0 : 2), 3, cur ? 7 : 3);
      }
    } else if (it.id === 'color' || it.id === 'color2') {
      const c = CAR_COLORS[ST.profile[it.id]] || CAR_COLORS[0];
      R(g, PAL.black, rEdge - 12, ty - 1, 12, 9);
      R(g, c[1], rEdge - 11, ty, 10, 7);
      R(g, c[3], rEdge - 11, ty, 10, 1);
    } else if (it.id === 'livery') { const nm = liveryName(liveryChoice()); text(g, nm, rEdge - textW(nm), ty, on ? gold : grey, 1, PAL.black); }
    else if (it.id === 'view') { const v = S.view === 'side' ? t('st_side') : '3/4'; text(g, v, rEdge - textW(v), ty, on ? gold : grey, 1, PAL.black); }
    S.hit.push({ x: M, y, w: lw, h: ih, fn: () => { if (S.sel === i) confirm(); else S.sel = i; } });
  });
  // ---- carro ----
  const descH = Math.max(40, Math.min(52, Math.round((sy0 - top) * 0.34))), carH = sy0 - G / 2 - top - descH - G / 2;
  panel(g, rx, top, rw, carH);
  const cur = items[S.sel].id;
  const hi: CarPart | null = cur === 'down' || cur === 'fuel' || cur === 'nitro' ? SLIDERS[cur].part : cur === 'color2' ? 'paint2' : null;
  g.save();
  g.beginPath();
  g.rect(rx + 1, top + 1, rw - 2, carH - 2);
  g.clip();
  // piso do estúdio: linhas em perspectiva
  const fy = top + Math.round(carH * 0.64);
  R(g, mixDark(), rx + 1, fy, rw - 2, top + carH - fy - 1);
  for (let k = 0; k < 6; k++) R(g, PAL.purD, rx + 1, fy + 2 + Math.round(k * k * 1.3 * carH / 80), rw - 2, 1);
  const fly = S.fly >= 0 ? S.fly : 0, u = (fly / FLY_DUR) * (fly / FLY_DUR);
  // na saída a câmera continua girando um pouco, acompanhando o carro
  const c = S.cam, follow = S.fly >= 0 ? -0.3 * ease(Math.min(1, S.fly / FLY_DUR)) : 0, k = Math.min(rw / 208, carH / 80);
  drawCar3D(g, {
    cx: rx + c.cx * rw, cy: top + c.cy * carH, scale: c.scale * k, yaw: c.yaw + follow, pitch: c.pitch,
    x: u * 12, hi: busy() ? null : hi, t: S.t, flame: S.fly >= 0,
    colors: { c: P.carC, cd: P.carCD, cl: P.carCL, s: P.carS, sd: P.carSD }
  });
  g.restore();
  // peso do carro (informativo; tuning.json > peso)
  text(g, t('weight') + ' ' + fmtWeight(T.peso.carro), rx + 8, top + 6, grey, 1, null);
  // ---- régua e descrição ----
  const dy = top + carH + Math.round(G / 2), dx = rx + 6, dr = rx + rw - 6;
  panel(g, rx, dy, rw, descH);
  const line = (k: number) => dy + 5 + k * 9;
  if (cur === 'down' || cur === 'fuel' || cur === 'nitro') {
    const sl = SLIDERS[cur];
    const sL = t(sl.left), sR = t(sl.right);
    text(g, sL, dx, line(0), grey);
    text(g, sR, dr - textW(sR), line(0), grey);
    const x0 = dx + textW(sL) + 6, x1 = dr - textW(sR) - 6, nn = 5, ry = line(0) + 3;
    R(g, PAL.rockD, x0, ry, x1 - x0, 1);
    for (let q = 0; q < nn; q++) {
      const x = Math.round(x0 + (x1 - x0) * q / (nn - 1)), v = q - 2, on = st[cur] === v;
      R(g, q === 2 ? grey : PAL.rockD, x, ry - 2, 1, 5);
      if (on) {
        const b = S.bump.id === cur && S.bump.t > 0 ? 1 : 0;
        R(g, PAL.black, x - 3, ry - 4 - b, 7, 9);
        R(g, gold, x - 2, ry - 3 - b, 5, 7);
      }
      S.hit.push({ x: x - 5, y: ry - 6, w: 10, h: 12, fn: () => { S.sel = items.findIndex(q2 => q2.id === cur); change(cur, v - st[cur]); } });
    }
    sl.desc.forEach((l, i) => text(g, t(l), dx, line(1) + 2 + i * 9, white, 1, null));
  } else if (cur === 'color' || cur === 'color2') {
    const idx = ST.profile[cur], sw = Math.min(12, Math.floor((dr - dx) / 16)), shh = Math.max(7, sw - 3);
    CAR_COLORS.forEach((c2, i) => {
      const x = dx + (i % 16) * sw, y = dy + 5 + Math.floor(i / 16) * (shh + 1);
      R(g, i === idx ? gold : PAL.black, x, y, sw - 1, shh);
      R(g, c2[1], x + 1, y + 1, sw - 3, shh - 2);
      R(g, c2[3], x + 1, y + 1, sw - 3, 1);
      R(g, c2[2], x + 1, y + shh - 2, sw - 3, 1);
      S.hit.push({ x, y, w: sw - 1, h: shh, fn: () => { S.sel = items.findIndex(q => q.id === cur); change(cur, i - ST.profile[cur]); } });
    });
    const ty = dy + 5 + 2 * (shh + 1) + 3;
    text(g, t('c' + idx), dx, ty, gold, 1, null);
    const lb = t(cur === 'color' ? 'colBody' : 'colTrim');
    text(g, lb, dr - textW(lb), ty, grey, 1, null);
  } else if (cur === 'livery') {
    // nome da pintura com setas clicáveis à esquerda e o carro como fica na pista à direita
    const L = liveryList(), i = Math.max(0, L.indexOf(liveryChoice())), nm = liveryName(L[i]);
    text(g, (i + 1) + '/' + L.length, dx, line(0), grey, 1, null);
    text(g, '<', dx, line(1) + 2, gold, 1, null);
    text(g, nm, dx + 10, line(1) + 2, gold, 1, null);
    text(g, '>', dx + 12 + textW(nm), line(1) + 2, gold, 1, null);
    S.hit.push({ x: dx - 4, y: line(1) - 2, w: 12, h: 14, fn: () => { S.sel = items.findIndex(q => q.id === 'livery'); change('livery', -1); } });
    S.hit.push({ x: dx + 8 + textW(nm), y: line(1) - 2, w: 14, h: 14, fn: () => { S.sel = items.findIndex(q => q.id === 'livery'); change('livery', 1); } });
    text(g, t('d_livery1'), dx, line(3), grey, 1, null);
    g.save();
    g.beginPath();
    g.rect(rx + 1, dy + 1, rw - 2, descH - 2);
    g.clip();
    trackPreview(g, dr, dy + descH - 2);
    g.restore();
  } else {
    const ls = cur === 'view' ? ['d_view1', 'd_view2'] : cur === 'go' ? ['d_go1', 'd_go2', 'd_go3'] : ['d_back1'];
    ls.forEach((l, i) => text(g, t(l), dx, line(0) + 2 + i * 9, white, 1, null));
  }
  // ---- atributos ----
  panel(g, M, sy0, W - 2 * M, statsH);
  const stats = setupStats(st), colW = Math.floor((W - 2 * M - 12) / 2), small = W < 400, lbW = Math.max(...stats.bars.map(b => small ? smallW(b.label) : textW(b.label))) + 6, infoW = Math.max(...stats.bars.map(b => textW(b.info))) + 2;
  stats.bars.forEach((b, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = M + 6 + col * (colW + 4), y = sy0 + 5 + row * 10;
    const bx = x + lbW, bw = Math.max(24, colW - lbW - infoW - 8);
    if (small) smallText(g, b.label, x, y + 1, grey, null); else text(g, b.label, x, y, grey, 1, null);
    R(g, PAL.black, bx - 1, y, bw + 2, 7);
    R(g, mixDark(), bx, y + 1, bw, 5);
    const v = Math.round(bw * b.v), v0 = Math.round(bw * b.v0);
    R(g, '#3c74dc', bx, y + 1, Math.min(v, v0), 5);
    R(g, '#80b2f6', bx, y + 1, Math.min(v, v0), 1);
    if (v > v0) R(g, '#30c060', bx + v0, y + 1, v - v0, 5);
    if (v < v0) { R(g, '#e03030', bx + v, y + 1, v0 - v, 1); R(g, '#e03030', bx + v, y + 5, v0 - v, 1); R(g, '#e03030', bx + v0 - 1, y + 1, 1, 5); }
    R(g, white, bx + v0, y - 1, 1, 9);
    text(g, b.info, bx + bw + 6, y, v > v0 ? '#70e0a0' : v < v0 ? '#ff7a6a' : white, 1, null);
  });
  prompts(g, [['A', t('mm_select')], ['B', t('mm_back')]]);
}
/** fundo do piso e das barras: um tom abaixo dos painéis */
const mixDark = () => PAL.black;

export function init() {
  addEventListener('pointerdown', setupPointer);
}
