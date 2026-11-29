// Abertura no estilo dos jogos da época: logo(s) → tela de título ("APERTE START") → demonstração, em laço,
// até o jogador dar um comando (tecla, clique, toque ou botão do controle), que leva ao menu principal.
// - Logos: public/sprites/logo_estudio.png e public/sprites/logo_jogo.png (PNG em pixel art, tamanho real, fundo
//   transparente). Sem os arquivos, aparecem logos provisórios desenhados aqui.
// - Demonstração: uma corrida única sorteada (pista, horário, número de oponentes), com o carro do jogador
//   pilotado por um piloto automático que usa o mesmo traçado e os mesmos limites de curva dos oponentes.
// - Desenvolvimento: ?abertura=0 no endereço ou Ajustes → Geral → "Pular a abertura" vão direto ao menu.
import { ST } from "../core/state";
import { SEG, params } from "../core/config";
import { clamp } from "../core/util";
import { audioInit, sfx, stopMusic } from "../audio/audio";
import { findSeg, nitro } from "../game/world";
import { startTrans } from "../game/camera";
import { keys } from "../input/input";
import { restoreTod, startGp } from "../race/ai";
import { rc } from "../race/rules";
import { text, textW } from "../render/font";
import { P } from "../render/palette";
import { menuBackdrop } from "../main/boot";
import { toMenu } from "./gpScreens";
import { menuOpen } from "./mainMenu";
import { el, show } from "./screens";
import { t } from "../core/i18n";
import { $ } from "./dom";

type Phase = '' | 'logo' | 'title' | 'demo';
export const ATT = { phase: '' as Phase, t: 0, idle: 0, demoT: 0 };
/** tempos (s): logo, espera no título até a demonstração, duração da demonstração */
export const LOGO_DUR = 3.4;
export const IDLE_DEMO = 25;
export const DEMO_DUR = 45;
const SKIP_KEY = 'finaldrive.skipIntro';

// ---------- logos (arquivos opcionais) ----------
const LOGO: { studio: HTMLImageElement | null; game: HTMLImageElement | null } = { studio: null, game: null };
function loadLogo(src: string, k: 'studio' | 'game') {
  const im = new Image();
  im.onload = () => { LOGO[k] = im; };
  im.src = src;
}

export function skipIntro() {
  if (params.get('abertura') === '0') return true;
  try { return localStorage.getItem(SKIP_KEY) === '1'; } catch (_) { return false; }
}

// ---------- esmaecimento em degraus com xadrez (como as paletas da época, sem transparência suave) ----------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const pats: (CanvasPattern | null)[] = [];
/** cobre a tela de preto no nível k (0 = nada, 1 = tudo), em 8 degraus de xadrez 4×4 */
function fadeBlack(k: number) {
  const lv = Math.round(clamp(k, 0, 1) * 8);
  if (lv <= 0) return;
  if (lv >= 8) {
    ST.ctx.fillStyle = '#000';
    ST.ctx.fillRect(0, 0, ST.W, ST.H);
    return;
  }
  if (!pats[lv]) {
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000';
    for (let i = 0; i < 16; i++) if (BAYER[i] < lv * 2) g.fillRect(i % 4, i >> 2, 1, 1);
    pats[lv] = ST.ctx.createPattern(c, 'repeat');
  }
  ST.ctx.fillStyle = pats[lv]!;
  ST.ctx.fillRect(0, 0, ST.W, ST.H);
}

// ---------- fases ----------
/** chamado na inicialização: abre a sequência (ou vai direto ao menu) */
export function startBoot() {
  if (skipIntro()) return;
  show(el.menu, false);
  ST.state = 'title';
  ATT.phase = 'logo';
  ATT.t = 0;
  ATT.idle = 0;
}
function toTitle() {
  ATT.phase = 'title';
  ATT.t = 0;
  ATT.idle = 0;
  ST.state = 'title';
}
/** do menu principal de volta à tela de título (Esc / B) */
export function backToTitle() {
  sfx('beep');
  startTrans(() => toTitle());
}
/** comando do jogador: sai da abertura (de qualquer fase) para o menu principal */
function enterGame() {
  audioInit(); // o primeiro comando também libera o som do navegador
  sfx('go');
  const fromDemo = ATT.phase === 'demo';
  ATT.phase = '';
  startTrans(() => {
    if (fromDemo) endDemoState();
    toMenu();
    menuOpen();
  });
}
// ---------- demonstração ----------
let saved: typeof rc | null = null;
function startDemo() {
  if (!saved) saved = Object.assign({}, rc);
  const r = Math.random;
  Object.assign(rc, {
    track: r() < 0.6 ? 'nuuvem' : 'oito',
    opp: 5 + Math.floor(r() * 4),
    laps: 3,
    tod: (['day', 'day', 'dusk', 'night'] as const)[Math.floor(r() * 4)],
    fuelOn: false,
    tireOn: false
  });
  ATT.phase = 'demo';
  ATT.demoT = 0;
  ST.demo = true;
  startGp(false);
}
function endDemoState() {
  ST.demo = false;
  for (const k of ['gas', 'brake', 'left', 'right', 'nitro'] as const) keys[k] = false;
  if (saved) Object.assign(rc, saved);
  saved = null;
  for (const id of ['gpResult', 'pause', 'result']) show($(id), false);
}
function demoToTitle() {
  ATT.phase = 'title';
  startTrans(() => {
    endDemoState();
    restoreTod();
    stopMusic(0.3);
    menuBackdrop();
    toTitle();
  });
}
/** Piloto automático do carro do jogador na demonstração: segue o traçado dos oponentes (gpLine), respeita o limite de
 *  curva com frenagem (vEnv), desvia de quem está à frente e usa o nitro nas retas. */
let prevX = 0;
function autopilot(dt: number) {
  const N = ST.segs.length,
    L = ST.trackLength,
    z = ST.pos + ST.PLAYER_Z,
    q = findSeg(z),
    i = q.index,
    wm = q.p1.world.w || 1,
    sp = ST.speed / ST.MAX_SPEED;
  if (!ST.vEnv || !ST.gpLine) return;
  let env = 9;
  for (let k = 0; k < 8; k++) env = Math.min(env, ST.vEnv[(i + k) % N]);
  const tgt = env * 0.97 * ST.MAX_SPEED;
  let tx = ST.gpLine[(i + 5) % N] * wm;
  // desvio: carro à frente perto do traçado → passa pelo lado com mais espaço
  for (const c of ST.cars) {
    const dz = ((c.z - z) % L + L) % L;
    if (dz > SEG * 1 && dz < SEG * 16) {
      const cx = c.offset * (findSeg(c.z).p1.world.w || 1);
      if (Math.abs(cx - tx) < 0.55) tx = cx + (cx > 0 ? -0.6 : 0.6);
    }
  }
  tx = clamp(tx, -0.78 * wm, 0.78 * wm);
  const vx = dt > 0 ? (ST.playerX - prevX) / dt : 0;
  prevX = ST.playerX;
  // compensação da centrífuga: numa curva para a direita o carro é empurrado para a esquerda
  const u = (tx - ST.playerX) * 3 - vx * 0.7 + q.curve * sp * sp * 0.12;
  keys.left = u < -0.1;
  keys.right = u > 0.1;
  keys.gas = ST.speed < tgt;
  keys.brake = ST.speed > tgt * 1.06;
  keys.nitro = !!ST.vStr && ST.vStr[i] >= 1.05 && sp > 0.7 && nitro.tank > 0.25 && !nitro.empty;
}
// ---------- passo (dentro do tick, antes da física) ----------
let padPrev = false;
function anyPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) if (gp && gp.buttons.some(b => b.pressed)) return true;
  return false;
}
export function attractTick(dt: number) {
  if (!ATT.phase) return;
  // algo de fora começou o jogo (testes, atalhos): a abertura sai de cena
  if ((ATT.phase === 'logo' || ATT.phase === 'title') && ST.state !== 'title' && !ST.trans) {
    ATT.phase = '';
    return;
  }
  const pad = anyPad(),
    padHit = pad && !padPrev;
  padPrev = pad;
  ATT.t += dt;
  if (ATT.phase === 'logo') {
    if (padHit || ATT.t >= LOGO_DUR) toTitle();
    return;
  }
  if (ATT.phase === 'title' && ST.state === 'title') {
    // fundo: a câmera passeia pela pista, sem carro
    ST.pos = (ST.pos + ST.MAX_SPEED * 0.35 * dt) % ST.trackLength;
    ST.playerX = 0;
    ST.speed = 0;
    ATT.idle += dt;
    if (padHit) return enterGame();
    if (ATT.idle >= IDLE_DEMO) startTrans(startDemo), ATT.idle = -99;
    return;
  }
  if (ATT.phase === 'demo' && ST.demo) {
    if (padHit) return enterGame();
    if (ST.state === 'intro' || ST.state === 'countdown' || ST.state === 'race') {
      if (ST.state === 'race') ATT.demoT += dt;
      autopilot(dt);
    }
    if (ATT.demoT >= DEMO_DUR || ST.state === 'finished' || ST.state === 'results') demoToTitle();
  }
}
// ---------- desenho (por cima do quadro) ----------
const blink = (p = 1.1, on = 0.7) => ATT.t % p < on;
function drawGameLogo(cx: number, y: number) {
  const im = LOGO.game;
  if (im) {
    ST.ctx.drawImage(im, Math.round(cx - im.width / 2), y);
    return im.height;
  }
  // provisório: FINAL DRIVE grande com sombra e um brilho passando
  const s = 4, str = 'FINAL DRIVE', w = textW(str, s), x = Math.round(cx - w / 2);
  text(ST.ctx, str, x + 2, y + 2, P.black, s, null);
  text(ST.ctx, str, x, y, P.white, s, P.purD);
  const sx = x + ((ATT.t * 140) % (w + 160)) - 80;
  ST.ctx.save();
  ST.ctx.beginPath();
  ST.ctx.rect(sx, y, 14, 7 * s);
  ST.ctx.clip();
  text(ST.ctx, str, x, y, P.gold, s, null);
  ST.ctx.restore();
  ST.ctx.fillStyle = P.pur;
  ST.ctx.fillRect(x, y + 7 * s + 4, w, 3);
  ST.ctx.fillStyle = P.gold;
  ST.ctx.fillRect(x, y + 7 * s + 4, 40, 3);
  return 7 * s + 8;
}
function drawStudioLogo() {
  const im = LOGO.studio, cx = ST.W / 2, cy = ST.H / 2;
  if (im) {
    ST.ctx.drawImage(im, Math.round(cx - im.width / 2), Math.round(cy - im.height / 2));
    return;
  }
  // provisório: moldura com o lugar do logo do estúdio
  const w = 150, h = 70, x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
  ST.ctx.fillStyle = P.dark;
  ST.ctx.fillRect(x, y, w, h);
  ST.ctx.fillStyle = P.pur;
  ST.ctx.fillRect(x, y, w, 2);
  ST.ctx.fillRect(x, y + h - 2, w, 2);
  const a = 'SEU LOGO', b = 'SPRITES/LOGO ESTUDIO.PNG';
  text(ST.ctx, a, Math.round(cx - textW(a, 2) / 2), y + 18, P.white, 2, P.purD);
  text(ST.ctx, b, Math.round(cx - textW(b) / 2), y + 44, P.rock, 1, null);
}
export function attractDraw() {
  if (!ATT.phase) return;
  const g = ST.ctx;
  if (ATT.phase === 'logo') {
    g.fillStyle = '#000';
    g.fillRect(0, 0, ST.W, ST.H);
    drawStudioLogo();
    // entra e sai em degraus
    const k = ATT.t < 0.6 ? 1 - ATT.t / 0.6 : ATT.t > LOGO_DUR - 0.6 ? (ATT.t - (LOGO_DUR - 0.6)) / 0.6 : 0;
    fadeBlack(k);
    return;
  }
  if (ATT.phase === 'title' && ST.state === 'title') {
    // faixas escuras em cima e embaixo, logo e "APERTE START" piscando
    g.fillStyle = 'rgba(10,8,20,0.55)';
    g.fillRect(0, 0, ST.W, 92);
    g.fillRect(0, ST.H - 56, ST.W, 56);
    const lh = drawGameLogo(ST.W / 2, 34);
    void lh;
    const ps = t('attPress');
    if (blink()) text(g, ps, Math.round(ST.W / 2 - textW(ps, 2) / 2), ST.H - 40, P.gold, 2, P.black);
    const v = 'V' + __VERSION__;
    text(g, v, ST.W - textW(v) - 4, ST.H - 10, P.rock, 1, null);
    fadeBlack(1 - ATT.t / 0.8);
    return;
  }
  if (ATT.phase === 'demo' && ST.demo) {
    const d = t('attDemo'), ps = t('attPress');
    const y = Math.round(ST.H * 0.3);
    if (blink(1.6, 1.0)) {
      text(g, d, Math.round(ST.W / 2 - textW(d, 2) / 2), y, P.white, 2, P.black);
      text(g, ps, Math.round(ST.W / 2 - textW(ps) / 2), y + 18, P.gold, 1, P.black);
    }
  }
}
// ---------- entrada: qualquer comando sai da abertura (menos os atalhos de Ajustes) ----------
export function init() {
  ATT.phase = '';
  ST.demo = false;
  loadLogo('sprites/logo_estudio.png', 'studio');
  loadLogo('sprites/logo_jogo.png', 'game');
  const hit = (e: Event) => {
    if (!ATT.phase || ST.settingsOpen) return false;
    if (ATT.phase === 'logo') toTitle();
    else enterGame();
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  };
  addEventListener('keydown', e => {
    if (e.code === 'F2' || e.code === 'Backquote' || e.code === 'Quote' || e.repeat) return;
    hit(e);
  }, true);
  addEventListener('pointerdown', e => {
    const tg = e.target as HTMLElement;
    if (tg && tg.closest && tg.closest('#settings, #gear')) return;
    hit(e);
  }, true);
  const cb = $('sSkipIntro') as HTMLInputElement | null;
  if (cb) {
    cb.checked = (() => { try { return localStorage.getItem(SKIP_KEY) === '1'; } catch (_) { return false; } })();
    cb.onchange = () => { try { localStorage.setItem(SKIP_KEY, cb.checked ? '1' : '0'); } catch (_) {} };
  }
}
