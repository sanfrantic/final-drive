// Pista de testes (debug) com seções numeradas e telemetria.
import { ambientId, applyAmbient } from "../render/ambient";
import { ST } from "../core/state";
import { SEG } from "../core/config";
import { clamp, rng } from "../core/util";
import { findSeg } from "../game/world";
import { BOARDS, T, signImg } from "../render/sprites";
import { HIL, LEN, addArch, addCliff, addPosts, addRoad, addSprite, addStands, bumps, finalizeTrack, lastY, straight } from "../track/build";
import { renderTestPanel } from "../ui/screens";

// ---------- Pista de testes (circuito fechado, seções numeradas) ----------
let bridgeCliff: [number, number] | null = null;
export function buildTest() {
  if (ambientId() !== 'neutral') applyAmbient('neutral', ST.tod); // a pista de testes usa a paleta base
  ST.segs = [];
  ST.sections = [];
  ST.loop = true;
  ST.stands = [];
  const sec = (name: string, fn: () => void) => {
    straight(15);
    const st = ST.segs.length;
    fn();
    ST.sections.push({
      name,
      start: st,
      end: ST.segs.length
    });
    addSprite(st - 20, {
      img: signImg(name),
      w: 1700,
      col: 0.9
    }, 1.15);
  };
  straight(LEN.S);
  sec('1 SUAVE', () => addRoad(25, 100, 25, 2, 0));
  sec('2 MEDIA', () => addRoad(25, 100, 25, -4, 0));
  sec('3 FORTE', () => addRoad(25, 100, 25, 6, 0));
  sec('4 EXTREMA', () => addRoad(25, 80, 25, -9, 0));
  sec('5 S RAPIDO', () => {
    addRoad(20, 30, 20, 4, 0);
    addRoad(20, 30, 20, -4, 0);
    addRoad(20, 30, 20, 4, 0);
  });
  sec('6 S FECHADO', () => {
    addRoad(15, 25, 15, -7, 0);
    addRoad(15, 25, 15, 7, 0);
  });
  sec('7 LONGA', () => addRoad(50, 300, 50, 3, 0));
  sec('8 CRISTA', () => {
    addRoad(40, 40, 40, 0, HIL.M);
    addRoad(30, 60, 30, -5, -HIL.M);
  });
  sec('9 VALE', () => {
    addRoad(40, 40, 40, 0, -HIL.M);
    addRoad(30, 60, 30, 5, HIL.M);
  });
  sec('10 SLALOM', () => {
    const st = ST.segs.length;
    straight(LEN.L);
    for (let k = 0; k < 8; k++) {
      const c = k % 2 ? 0.45 : -0.45;
      addSprite(st + 20 + k * 30, T.cone, c - 0.35, {
        cx: -0.5,
        onRoad: true
      });
      addSprite(st + 20 + k * 30, T.cone, c + 0.35, {
        cx: -0.5,
        onRoad: true
      });
    }
  });
  sec('11 GRAMPO', () => {
    straight(LEN.M);
    ([['3', 60], ['2', 40], ['1', 20]] as [string, number][]).forEach(([t, d]) => addSprite(ST.segs.length - d, {
      img: signImg(t),
      w: 900,
      col: 0.9
    }, -1.15));
    addRoad(15, 40, 15, 10, 0);
  });
  sec('12 LOMBADAS', () => bumps());
  sec('13 TUNEL', () => {
    const a = ST.segs.length;
    addRoad(30, 60, 30, 0, 0);
    addRoad(30, 90, 30, 4, 0);
    addRoad(30, 60, 30, -4, 0);
    ST.pendingTunnels.push([a, ST.segs.length, 'mountain']);
  });
  sec('14 ESTREITA', () => {
    const a = ST.segs.length;
    addRoad(30, 60, 30, 3, 0);
    addRoad(30, 60, 30, -3, 0);
    ST.pendingWidths.push([a + 10, ST.segs.length - 10, 0.6, 30]);
  });
  sec('15 LARGA', () => {
    const a = ST.segs.length;
    addRoad(25, 40, 25, 5, 0);
    addRoad(25, 40, 25, -5, 0);
    addRoad(25, 40, 25, 5, 0);
    ST.pendingWidths.push([a + 10, ST.segs.length - 10, 1.6, 30]);
  });
  sec('16 TUNEL 2', () => {
    const a = ST.segs.length;
    addRoad(25, 50, 25, 0, 0);
    addRoad(25, 60, 25, -5, 0);
    ST.pendingTunnels.push([a, ST.segs.length, 'wall']);
  });
  straight(LEN.L);
  straight(LEN.M);
  sec('17 GALERIA', () => {
    const a = ST.segs.length;
    addRoad(30, 70, 30, 3, 0);
    addRoad(30, 80, 30, -2, 0);
    // primeira metade aberta à esquerda, segunda aberta à direita (as duas variações)
    const m = a + 130;
    ST.pendingTunnels.push([a + 10, m - 8, 'galeriaL']);
    ST.pendingTunnels.push([m + 8, ST.segs.length - 10, 'galeriaR']);
  });
  straight(LEN.M);
  sec('18 ARVORES', () => {
    const a = ST.segs.length;
    addRoad(30, 80, 30, 2, 0);
    addRoad(30, 60, 30, -3, 0);
    ST.pendingZones.push([a + 10, ST.segs.length - 10, 'canopy', 0]);
  });
  straight(LEN.M);
  sec('19 CASCATA', () => {
    // à esquerda numa curva e depois dos dois lados numa reta
    const a = ST.segs.length;
    addRoad(30, 120, 30, 2, 0);
    ST.pendingZones.push([a + 10, ST.segs.length - 10, 'falls', -1]);
    const b = ST.segs.length;
    addRoad(20, 140, 20, 0, 0);
    ST.pendingZones.push([b + 15, ST.segs.length - 10, 'falls', 0]);
  });
  straight(LEN.M);
  sec('20 CANION', () => {
    const a = ST.segs.length;
    addRoad(30, 90, 30, -3, 0);
    addRoad(30, 90, 30, 3, 0);
    ST.pendingZones.push([a + 10, ST.segs.length - 10, 'canyon', 0]);
    for (let n = a; n < ST.segs.length; n++) ST.segs[n].biome = 'dirt';
  });
  straight(LEN.M);
  sec('21 PONTE CASCATA', () => {
    // ponte baixa sobre o rio, com a encosta e as quedas só de um lado (o outro fica aberto)
    const a = ST.segs.length;
    addRoad(20, 160, 20, 0, 0);
    ST.pendingZones.push([a + 40, ST.segs.length - 40, 'bridge', 0]);
    bridgeCliff = [a + 40, ST.segs.length - 40];
  });
  straight(LEN.M);
  sec('22 BOX', () => {
    ST.pendingPit = ST.segs.length;
    addRoad(110, 110, 110, 0, 0);
  });
  straight(LEN.S);
  // vitrine: todos os objetos editáveis em sequência, numa reta, para conferir a arte
  sec('23 VITRINE', () => {
    const a = ST.segs.length;
    straight(LEN.L);
    BOARDS.forEach((k, i) => {
      addSprite(a + 20 + i * 28, T[k], -1.15);
      addSprite(a + 34 + i * 28, T[k], 1.15);
    });
    addArch(a + 150, T.archNuuvem);
    addArch(a + 190, T.archDrive);
    for (const d of [0, 8]) addSprite(a + 215 + d, T.chevR, -1.12);
    for (const d of [0, 8]) addSprite(a + 235 + d, T.chevL, 1.12);
    [[-0.6, 250], [0, 256], [0.6, 262]].forEach(([o, n]) => addSprite(a + n, T.item, o, {
      item: true,
      cx: -0.5
    }));
    addSprite(a + 270, T.rock, -1.2);
    addSprite(a + 272, T.bush, 1.15);
    addSprite(a + 276, T.cone, 0.85, {
      cx: -0.5,
      onRoad: true
    });
    addSprite(a + 280, T.lampR, 1.3, {
      cx: -20 / 24
    });
  });
  straight(LEN.M);
  addRoad(25, 25, 25, 0, -lastY() / SEG);
  straight(10);
  ST.segs[ST.segs.length - 1].p2.world.y = 0;
  for (const i of [3, 4]) ST.segs[i].color = ST.COL.CHECK;
  const r = rng(55);
  const nearSign = (n: number) => ST.sections.some(q => Math.abs(n - (q.start - 20)) < 20);
  for (let n = 10; n < ST.segs.length; n++) {
    if (n % 8 === 0) {
      if (r() < 0.6) addSprite(n, T[r() < .5 ? 'tree' : 'pine'], -(1.6 + r() * 2));
      if (r() < 0.6) addSprite(n, T[r() < .5 ? 'tree' : 'pine'], 1.6 + r() * 2);
    }
    if (n % 7 === 3 && r() < 0.3) addSprite(n, T.bush, (r() < .5 ? -1 : 1) * (1.08 + r() * 0.3));
    if (n % 23 === 11 && r() < 0.4) addSprite(n, T.rock, (r() < .5 ? -1 : 1) * (1.1 + r() * 0.5));
    if (n % 140 === 70 && !nearSign(n)) addSprite(n, T[BOARDS[Math.floor(n / 140) % BOARDS.length]], (Math.floor(n / 140) % 2 ? 1 : -1) * 1.1);
  }
  addArch(ST.sections[4].start - 30, T.archNuuvem);
  addArch(ST.sections[6].start - 30, T.archDrive);
  addPosts();
  finalizeTrack();
  if (bridgeCliff) addCliff(bridgeCliff[0] - 10, bridgeCliff[1] + 10, 1, 'rock');
  bridgeCliff = null;
  addStands(12, 4, -1);
  {
    const bx = ST.sections.find(q => q.name.indexOf('BOX') >= 0);
    if (bx) addStands(bx.start + 60, 6, -1);
  }
  ST.trackLength = ST.segs.length * SEG;
  ST.finishIdx = ST.segs.length;
  ST.finishZ = Infinity;
  ST.maxPos = ST.trackLength;
}
export function testTrack(dt: number) {
  const i = findSeg(ST.pos + ST.PLAYER_Z).index,
    k = ST.sections.findIndex(q => i >= q.start && i < q.end);
  if (k !== ST.curSec) {
    if (ST.curSec >= 0 && ST.secStat) {
      const r = ST.secRes[ST.curSec] || (ST.secRes[ST.curSec] = {});
      r.last = Object.assign({}, ST.secStat);
      if (!r.best || ST.secStat.t < r.best.t) r.best = Object.assign({}, ST.secStat);
      renderTestPanel();
    }
    ST.curSec = k;
    ST.secStat = k >= 0 ? {
      t: 0,
      vmin: Infinity,
      xmax: 0,
      off: 0,
      hits: 0
    } : null;
    if (k >= 0) ST.lastJump = k;
    renderTestPanel();
  }
  if (ST.secStat) {
    ST.secStat.t += dt;
    ST.secStat.vmin = Math.min(ST.secStat.vmin, ST.speed);
    ST.secStat.xmax = Math.max(ST.secStat.xmax, Math.abs(ST.playerX) / (findSeg(ST.pos + ST.PLAYER_Z).p1.world.w || 1));
    if (ST.offroad) ST.secStat.off += dt;
  }
}
export function jumpTo(k: number) {
  k = clamp(k, 0, ST.sections.length - 1);
  const q = ST.sections[k];
  ST.pos = ((q.start - 40) * SEG - ST.PLAYER_Z + ST.trackLength) % ST.trackLength;
  ST.speed = ST.MAX_SPEED * ST.entrySpeed;
  ST.playerX = 0;
  ST.steer = 0;
  ST.outF = 0;
  for (let n = q.start; n < q.end; n++) for (const sp of ST.segs[n].sprites) sp.taken = false;
  ST.curSec = -1;
  ST.secStat = null;
  ST.lastJump = k;
  ST.flash = {
    txt: q.name,
    t: 1.2
  };
  renderTestPanel();
}
export function nextSectionAhead() {
  const i = findSeg(ST.pos + ST.PLAYER_Z).index;
  const k = ST.sections.findIndex(q => q.start > i);
  return k < 0 ? 0 : k;
}

// ================= Estado =================
export function init() {
  ST.curSec = -1;
  ST.secStat = null;
  ST.secRes = [];
  ST.lastJump = 0;
  ST.lapTime = 0;
  ST.bestLap = 0;
  ST.lastLap = 0;
  ST.entrySpeed = 1;
  ST.tele = {
    steerF: 0,
    maxF: 0,
    outF: 0
  };
}
