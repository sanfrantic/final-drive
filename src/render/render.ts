// Montagem de cada quadro, partículas e faróis.
import { TIRE } from "./carModels";
import { slopePct } from "../game/power";
import { ST } from "../core/state";
import { CAM_H, DRAW_DIST, ROAD_W, SEG } from "../core/config";
import { clamp, expFog, lerp, pctRem } from "../core/util";
import { ambient } from "./ambient";
import { INTRO_MOVE, introCam } from "../game/camera";
import { findSeg } from "../game/world";
import { drawBG, horizonUpdate } from "./background";
import { drawPlayer, hud } from "./hud";
import { P, toHex } from "./palette";
import { renderPit } from "./pitScene";
import { TW, drawSeg, project, rectC } from "./road";
import { TRAFFIC_W, canopyFill, cliffCull, cliffCullReset, cliffFill, canopyTop, drawBarriers, drawCables, drawStackCar, drawTunnelSeg, galSlab, galWall, garageFill, overpassBackFill, overpassFill, pylonLegs, rivalFlame, sideWallFill, spr, standFill } from "./scenery";
import { IMG, R } from "./sprites";

export function render() {
  if (ST.state === 'pit') {
    renderPit();
    return;
  }
  const ic = introCam(),
    fc = (ST.state === 'finished' || ST.state === 'results') && ST.finCam ? ST.finCam : null;
  let camPos = fc ? fc.z : ST.pos - ic.z;
  if (ST.loop) camPos = (camPos % ST.trackLength + ST.trackLength) % ST.trackLength;else camPos = Math.max(0, camPos);
  const base = findSeg(camPos),
    basePct = pctRem(camPos, SEG);
  const pSeg = findSeg(ST.pos + ST.PLAYER_Z),
    pPct = pctRem(ST.pos + ST.PLAYER_Z, SEG);
  const pY = fc ? fc.y : lerp(pSeg.p1.world.y, pSeg.p2.world.y, pPct) + ic.h,
    camXw = (fc ? fc.x : ST.playerX) * ROAD_W;
  let maxy = ST.H,
    x = 0,
    dx = -(base.curve * basePct);
  const pAhead = Math.floor((ST.pos + ST.PLAYER_Z) / SEG) - Math.floor(camPos / SEG);
  ST.beamMaxY = ST.H - 32 - Math.round(ST.H * 0.03) + 10 + Math.round(ST.susp);
  // horizonte acompanha a inclinação sob o carro (só em jogo; menus e box ficam no lugar)
  horizonUpdate(ST.state === 'race' || ST.state === 'countdown' || ST.state === 'finished' || ST.state === 'intro' ? slopePct(pSeg) : 0);
  drawBG();
  const NS = ST.segs.length,
    fogK = ambient().haze || 1; // névoa própria da pista (P132): mais densa e sempre ligada
  for (let n = 0; n < DRAW_DIST; n++) {
    let idx = base.index + n;
    if (ST.loop) idx %= NS;
    const s = ST.segs[idx];
    if (!s) break;
    const camZ = camPos - (ST.loop && idx < base.index ? ST.trackLength : 0);
    s.fog = expFog(n / DRAW_DIST, (ST.dark > 0 || ST.warm > 0 ? 5 - 2 * Math.max(ST.warm, ST.dark) : 5) * fogK);
    s.clip = maxy;
    project(s.p1, camXw - x, pY + CAM_H, camZ);
    s.pf = ST.frameN;
    project(s.p2, camXw - x - dx, pY + CAM_H, camZ);
    x += dx;
    dx += s.curve;
    if (s.p1.camera.z <= ST.CAM_DEPTH || s.p2.screen.y >= s.p1.screen.y || s.p2.screen.y >= maxy) continue;
    drawSeg(s, maxy, n - pAhead);
    maxy = Math.min(maxy, s.p2.screen.y);
  }
  if (ST.dark > 0.5 && ST.brakeOn) drawBrakeGlow();
  // encostas: da frente para trás, marca o que cada coluna da face mostra (o resto fica atrás das mais perto)
  cliffCullReset();
  for (let n = 1; n < DRAW_DIST; n++) {
    let idx = base.index + n;
    if (ST.loop) idx %= NS;
    const s = ST.segs[idx];
    if (!s) break;
    if (!s.cliff) continue;
    const cv = s.cliffVis || (s.cliffVis = [-1, -1]);
    cv[0] = cv[1] = -1;
    if (!(s.p1.camera.z > ST.CAM_DEPTH * 0.5) || s.pf !== ST.frameN) continue;
    if (s.cliff.L) cv[0] = cliffCull(s, -1, s.cliff.L);
    if (s.cliff.R) cv[1] = cliffCull(s, 1, s.cliff.R);
  }
  let nearT = null,
    nearC = -1;
  for (let n = DRAW_DIST - 1; n > 0; n--) {
    let idx = base.index + n;
    if (ST.loop) idx %= NS;
    const s = ST.segs[idx];
    if (!s) continue;
    if (s.p1.camera.z > ST.CAM_DEPTH * 0.5) {
      if (s.tunnel) nearT = drawTunnelSeg(s);
      if (s.canopy) nearC = canopyFill(s).top;
      if (s.overpassBack !== undefined) overpassBackFill(s);
      if (s.overpass) overpassFill(s);
      if (s.pylon) pylonLegs(s);
      if (s.cab) drawCables(s);
      if (s.cliff) {
        const cv = s.cliffVis;
        if (s.cliff.L) cliffFill(s, -1, s.cliff.L, cv ? cv[0] : -1);
        if (s.cliff.R) cliffFill(s, 1, s.cliff.R, cv ? cv[1] : -1);
      }
      if (s.wall) {
        if (s.wall.L) sideWallFill(s, -1, s.wall.L);
        if (s.wall.R) sideWallFill(s, 1, s.wall.R);
      }
      if (s.stand) standFill(s);
      if (s.garage !== undefined) garageFill(s);
      if (s.pit && s.pit.walled) drawBarriers(s);
      const wm = s.p1.world.w || 1;
      for (const car of s.cars) {
        const sc = lerp(s.p1.screen.scale, s.p2.screen.scale, car.pct);
        const sx = lerp(s.p1.screen.x, s.p2.screen.x, car.pct) + sc * car.offset * wm * ROAD_W * ST.W / 2,
          sy = lerp(s.p1.screen.y, s.p2.screen.y, car.pct);
        if (!car.ai && car.ghost) {
          // fantasma do treino: o carro do jogador, translúcido
          ST.ctx.globalAlpha = 0.45;
          if (ST.cfg.stack) drawStackCar(IMG.slices, sc, sx, sy, s.clip, !!IMG.carShadow);else spr(IMG.player.body, TRAFFIC_W, sc, sx, sy, -0.5, -1, s.clip);
          ST.ctx.globalAlpha = 1;
          continue;
        }
        if (ST.cfg.stack) drawStackCar((car.ai ? IMG.rivalSlices : IMG.trafficSlices)[car.ci || 0], sc, sx, sy, s.clip, !!car.ai && !!IMG.carShadow, car.z, car.offset);else spr(car.img || IMG.carR, TRAFFIC_W, sc, sx, sy, -0.5, -1, s.clip);
        if (car.ai && car.n.active) rivalFlame(sc, sx, sy, s.clip);
        if (ST.dark > 0.25) {
          const dW = TRAFFIC_W * sc * ST.W / 2,
            dH = dW * 0.5,
            x0 = sx - dW / 2,
            y0 = sy - dH,
            ly = y0 + dH * 0.56,
            z = Math.max(1, Math.round(dW / 14));
          if (ly < s.clip && dW < ST.W) {
            R(ST.ctx, P.tail, x0 + dW * 0.14, ly, z, z);
            R(ST.ctx, P.tail, x0 + dW * 0.86 - z, ly, z, z);
          }
        }
      }
      for (const sp of s.sprites) {
        if (sp.taken || sp.t.post && !ST.cfg.posts) continue;
        const sc = s.p1.screen.scale;
        const sx = s.p1.screen.x + sc * sp.offset * wm * ROAD_W * ST.W / 2,
          sy = s.p1.screen.y;
        const ox = sp.cx !== undefined ? sp.cx : sp.offset < 0 ? -1 : 0;
        const oy = sp.item ? -1.8 - 0.3 * Math.sin(ST.tGlobal * 5 + s.index) : -1;
        spr(sp.t.img!, sp.t.w, sc, sx, sy, ox, oy, s.clip);
      }
    } else {
      nearT = null;
      nearC = -1;
    }
    if (s === pSeg && ST.state !== 'title' && ST.state !== 'menu') {
      if (ST.state === 'intro' && ST.introT < INTRO_MOVE) {
        // o mesmo desenho do carro da corrida, só reposicionado e reduzido pela perspectiva: no fim da introdução a transformação vira a identidade (sem salto)
        const sc0 = ST.CAM_DEPTH / ST.PLAYER_Z,
          sc = ST.CAM_DEPTH / (ST.PLAYER_Z + ic.z),
          f = sc / sc0,
          yN = ST.H / 2 + sc0 * CAM_H * ST.H / 2,
          sy = ST.H / 2 + sc * (CAM_H + ic.h) * ST.H / 2;
        ST.ctx.save();
        ST.ctx.setTransform(f, 0, 0, f, ST.W / 2 - ST.W / 2 * f, sy - yN * f);
        drawPlayer();
        ST.ctx.restore();
      } else if (fc) {
        if (s.p1.camera.z > ST.CAM_DEPTH * 0.5) {
          const sc0 = ST.CAM_DEPTH / ST.PLAYER_Z,
            sc = lerp(s.p1.screen.scale, s.p2.screen.scale, pPct),
            f = sc / sc0,
            yN = ST.H / 2 + sc0 * CAM_H * ST.H / 2;
          const sx = lerp(s.p1.screen.x, s.p2.screen.x, pPct) + sc * ST.playerX * ROAD_W * ST.W / 2,
            sy = lerp(s.p1.screen.y, s.p2.screen.y, pPct);
          if (f > 0.02) {
            ST.ctx.save();
            ST.ctx.setTransform(f, 0, 0, f, sx - ST.W / 2 * f, sy - yN * f);
            drawPlayer();
            ST.ctx.restore();
          }
        }
      } else drawPlayer();
    }
  }
  // linhas de velocidade do nitro
  if (ST.streaks.length) {
    const cx = ST.W / 2,
      cy = ST.H * 0.46;
    for (const q of ST.streaks) {
      const c = Math.cos(q.a),
        sn = Math.sin(q.a) * 0.62,
        L = q.len * (1 + q.r / 60);
      ST.ctx.fillStyle = q.r < ST.W * 0.3 ? ST.P_DAY.glass : ST.P_DAY.white;
      for (let d = 0; d < L; d += 1) {
        const rr = q.r - d;
        ST.ctx.fillRect(Math.round(cx + c * rr), Math.round(cy + sn * rr), 1, 1);
      }
    }
  }
  if (base.canopy && nearC > 0) canopyTop(nearC, camPos, camXw);
  // dentro do túnel: completa as bordas da tela além do trecho mais próximo desenhado
  if (base.tunnel && nearT) {
    if (base.gallery) {
      // galeria: completa só o lado fechado e o teto; do lado aberto continua a paisagem
      if (base.gallery > 0) rectC(0, 0, nearT.xl, nearT.yf, galWall());else rectC(nearT.xr, 0, ST.W - nearT.xr, nearT.yf, galWall());
      rectC(0, 0, ST.W, nearT.top, galSlab());
    } else {
      rectC(0, 0, nearT.xl, nearT.yf, TW.wallA);
      rectC(nearT.xr, 0, ST.W - nearT.xr, nearT.yf, TW.wallA);
      rectC(nearT.xl, 0, nearT.xr - nearT.xl, nearT.top, TW.ceilB);
    }
  }
  hud();
}
export function drawParts() {
  for (const q of ST.parts) {
    const a = 1 - q.life / q.max;
    if (q.t === 'smoke') {
      const sz = 1 + Math.round(a * q.g),
        x0 = Math.round(q.x - sz / 2),
        y0 = Math.round(q.y - sz / 2),
        par = ST.frameN + q.seed & 1;
      ST.ctx.fillStyle = a < 0.5 ? P.rockL : P.rock;
      for (let i = 0; i < sz; i++) for (let j = 0; j < sz; j++) if ((i + j + par & 1) === 0) ST.ctx.fillRect(x0 + i, y0 + j, 1, 1);
    } else if (q.t === 'flame') {
      const sz = Math.max(1, Math.round(1 + a * q.g)),
        c = a < 0.2 ? '#e8f8ff' : a < 0.45 ? '#ffd040' : a < 0.75 ? '#ff7a20' : '#d83020';
      if (a < 0.75) R(ST.ctx, c, q.x - sz / 2, q.y - sz / 2, sz, sz);else {
        ST.ctx.fillStyle = c;
        const x0 = Math.round(q.x - sz / 2),
          y0 = Math.round(q.y - sz / 2);
        for (let i = 0; i < sz; i++) for (let k = 0; k < sz; k++) if ((i + k & 1) === 0) ST.ctx.fillRect(x0 + i, y0 + k, 1, 1);
      }
    } else if (q.t === 'grass') {
      R(ST.ctx, q.c, q.x, q.y, q.sz, q.sz);
    } else {
      R(ST.ctx, a < 0.3 ? P.white : a < 0.7 ? P.gold : P.orange, q.x, q.y, 1, 1);
      if (a < 0.4) R(ST.ctx, P.gold, q.x - q.vx * 0.01, q.y - q.vy * 0.01, 1, 1);
    }
  }
}
export function spawnSmoke(n: number) {
  for (let i = 0; i < n; i++) {
    const side = Math.random() < 0.5 ? 0 : 1;
    ST.parts.push({
      t: 'smoke',
      seed: Math.random() * 2 | 0,
      x: (side ? TIRE.r : TIRE.l) + (Math.random() - 0.5) * 3,
      y: TIRE.y,
      vx: (side ? 1 : -1) * (3 + Math.random() * 7) - ST.slipDir * (3 + Math.random() * 5),
      vy: 6 + Math.random() * 8,
      life: 0.3 + Math.random() * 0.15,
      max: 0.45,
      g: 3
    });
  }
}
// grama e terra levantadas pelo pneu que está fora do asfalto (side: 0 = esquerdo, 1 = direito)
export function spawnGrass(side: number, n: number) {
  const cols = ST.groundNow === 'water' ? [P.foam, P.white, P.water, P.foam] : ST.groundNow === 'gravel' ? [P.gravel, P.gravelD, P.rockL, P.gravel] : [P.leaf1, P.leaf2, P.leaf3, P.leaf2, P.trunk];
  for (let i = 0; i < n; i++) {
    const out = side ? 1 : -1;
    ST.parts.push({
      t: 'grass',
      x: (side ? TIRE.r : TIRE.l) + (Math.random() - 0.5) * 6,
      y: TIRE.y - 1,
      vx: out * (10 + Math.random() * 45) + (Math.random() - 0.5) * 20,
      vy: -(35 + Math.random() * 75),
      grav: 260,
      life: 0.35 + Math.random() * 0.3,
      max: 0.65,
      c: cols[Math.random() * cols.length | 0],
      sz: Math.random() < 0.45 ? 2 : 1
    });
  }
}
export function spawnSparks(n: number) {
  for (let i = 0; i < n; i++) {
    ST.parts.push({
      t: 'spark',
      x: (TIRE.l + TIRE.r) / 2 + (Math.random() - 0.5) * (TIRE.r - TIRE.l) * 0.75,
      y: TIRE.y - 2,
      vx: (Math.random() - 0.5) * 140,
      vy: 30 + Math.random() * 90,
      life: 0.15 + Math.random() * 0.25,
      max: 0.4
    });
  }
}
// faróis: facho em faixas de intensidade (estilo 16-bit), somando luz ao que já está desenhado
// faróis: facho que começa na frente do carro e vai até a distância, em 4 faixas de intensidade (mais forte perto)
export function drawBeam() {
  const k = clamp((ST.dark - 0.5) / 0.5, 0, 1);
  if (k <= 0) return;
  const yTop = Math.round(ST.H * 0.53),
    yBot = ST.H - 32 - Math.round(ST.H * 0.03) + 8,
    base = [[14, 12, 7], [26, 23, 14], [40, 35, 21], [54, 47, 28]];
  ST.ctx.globalCompositeOperation = 'lighter';
  for (let y = yTop; y < yBot; y++) {
    const t = (y - yTop) / (yBot - yTop),
      band = Math.min(3, Math.floor(t * 4)),
      hw = ST.W * (0.03 + 0.085 * t),
      c = base[band];
    ST.ctx.fillStyle = toHex(c[0] * k, c[1] * k, c[2] * k);
    ST.ctx.fillRect(Math.round(ST.W / 2 - hw + ST.steer * ST.W * 0.05 * (1 - t)), y, Math.round(hw * 2), 1);
  }
  ST.ctx.globalCompositeOperation = 'source-over';
}
// brilho vermelho das luzes de freio no asfalto (só à noite), atrás e ao redor da traseira
// reflexo das luzes de freio no asfalto, em perspectiva: uma mancha elíptica no chão em volta da traseira,
// projetada linha a linha com a mesma câmera da pista (fica visível dos lados das rodas traseiras)
export function drawBrakeGlow() {
  const k = clamp((ST.dark - 0.5) / 0.5, 0, 1);
  if (k <= 0) return;
  const z0 = ST.PLAYER_Z,
    zR = 170,
    xR = 560,
    cols = [[20, 2, 2], [34, 4, 3], [50, 6, 4]];
  const yTop = Math.ceil(ST.H / 2 + ST.H / 2 * CAM_H * ST.CAM_DEPTH / (z0 + zR) / CAM_H * 1);
  ST.ctx.globalCompositeOperation = 'lighter';
  for (let y = Math.max(yTop, 0); y < ST.H; y++) {
    const z = ST.CAM_DEPTH * CAM_H * (ST.H / 2) / Math.max(1, y - ST.H / 2) / 1;
    const dz = (z - z0) / zR;
    if (dz > 1) continue;
    const dd = Math.max(dz, -1);
    const halfW = xR * Math.sqrt(1 - dd * dd * 0.6),
      pxPerW = ST.CAM_DEPTH / z * (ST.W / 2),
      hw = halfW * pxPerW;
    for (let lv = 0; lv < 3; lv++) {
      const f = 1 - lv * 0.33,
        c = cols[lv];
      ST.ctx.fillStyle = toHex(c[0] * k, c[1] * k, c[2] * k);
      const h2 = hw * f;
      ST.ctx.fillRect(Math.round(ST.W / 2 - h2), y, Math.round(h2 * 2), 1);
    }
  }
  ST.ctx.globalCompositeOperation = 'source-over';
}
export function playerSteerShift() {
  return Math.round(ST.steer * ST.W * 0.03);
}
// ---------- cena do box, vista de cima (como no Top Gear) ----------
