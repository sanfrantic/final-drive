// Física do carro e colisões com o cenário.
import { showFuelOut } from "../ui/raceScreens";
import { curModel } from "../render/carModels";
import { t } from "../core/i18n";
import { SIDES, type Segment, type SpriteInst } from "../core/types";
import { SEA_OFF } from "../render/road";
import { ST } from "../core/state";
import { sfx } from "../audio/audio";
import { CENTRIFUGAL, ROAD_W, SEG } from "../core/config";
import { accelerate, clamp, fmt, overlap, pctRem } from "../core/util";
import { startTrans } from "./camera";
import { startPit } from "./pit";
import { draftAt, draftEase, findSeg, nitro, nitroRecharge, tireGrip } from "./world";
import { input } from "../input/input";
import { testTrack } from "../modes/testTrack";
import { fuelActive, fuelDurNow, tireActive, tireDurNow } from "../race/rules";
import { curK } from "./setup";
import { PSLOPE, climbG, easeSlope, gravAcc, powerAt, slopePct, weightK } from "./power";
import { isPractice } from "./pit";
import { spawnGrass, spawnSmoke, spawnSparks } from "../render/render";
import { WALL_GAP } from "../render/road";
import { OV_AB, OV_PIL, SIDE_WALL, TRAFFIC_W } from "../render/scenery";
import { el, show } from "../ui/screens";

// ================= Lógica =================
// Tipos de impacto por objeto (define a dificuldade de cada obstáculo):
// heavy = batida forte (volta ao início do trecho, 20% da velocidade) · medium = perde metade da velocidade e é empurrado para a pista · light = perde 25%
export function impact(s: SpriteInst, q: Segment) {
  const kind = s.t.impact || 'heavy';
  if (kind === 'heavy') {
    if (ST.speed > ST.MAX_SPEED * 0.25) sfx('crash');
    ST.speed = ST.MAX_SPEED / 5;
    ST.pos = q.p1.world.z - ST.PLAYER_Z;
    ST.shake = 0.3;
    return true;
  }
  const toRoad = s.offset > 0 ? -1 : 1;
  if (kind === 'medium') {
    ST.speed *= 0.5;
    ST.playerX += toRoad * 0.2;
    sfx('bump');
    ST.shake = 0.2;
    return true;
  }
  ST.speed *= 0.75;
  ST.playerX += toRoad * 0.1;
  sfx('bump');
  ST.shake = 0.15;
  return true;
}
export function updateCars(dt: number) {
  for (const car of ST.cars) {
    const old = findSeg(car.z);
    car.z += dt * car.speed;
    if (ST.loop) car.z %= ST.trackLength;else if (car.z > ST.maxPos) {
      car.z = ST.maxPos;
      car.speed = 0;
    }
    car.pct = pctRem(car.z, SEG);
    const ns = findSeg(car.z);
    if (old !== ns) {
      const i = old.cars.indexOf(car);
      if (i >= 0) old.cars.splice(i, 1);
      ns.cars.push(car);
    }
  }
}
export function update(dt: number) {
  const oldZ = ST.pos + ST.PLAYER_Z,
    pSeg = findSeg(oldZ),
    sp = ST.speed / ST.MAX_SPEED,
    dx = dt * 2 * sp,
    startPos = ST.pos,
    inp = input(),
    drive = ST.state === 'race';
  const fuelMode = fuelActive(),
    dry = fuelMode && ST.fuel <= 0,
    emptyMode = ST.mode === 'gp' ? 'limp' : ST.cfg.fuelEmpty;
  if (dry) {
    inp.nitro = false;
    if (emptyMode === 'stop') inp.gas = false;
  }
  if (ST.mode !== 'gp') updateCars(dt);
  // vácuo: só em alta velocidade e com o acelerador
  ST.draft = draftEase(ST.draft, drive && inp.gas && ST.speed > ST.MAX_SPEED * 0.5 ? draftAt(oldZ, ST.playerX, null) : 0, dt);
  const K = curK(), // acerto do carro (game/setup.ts)
    W = weightK(); // peso (game/power.ts)
  const capN = ST.MAX_SPEED * K.top * (1 + ST.phys.vac * ST.draft);
  /** aceleração do motor neste quadro (0 sem acelerador): a subida nunca tira mais que parte dela em baixa velocidade */
  let engNow = 0;
  if (ST.loop) {
    const np = ST.pos + dt * ST.speed;
    if (np >= ST.trackLength && drive && ST.mode === 'test') {
      ST.lastLap = ST.lapTime;
      if (!ST.bestLap || ST.lapTime < ST.bestLap) ST.bestLap = ST.lapTime;
      ST.flash = {
        txt: t('lapTime', fmt(ST.lapTime)),
        t: 1.5
      };
      ST.lapTime = 0;
      for (const q of ST.segs) for (const sp of q.sprites) sp.taken = false;
    }
    ST.pos = np % ST.trackLength;
  } else ST.pos = Math.min(ST.pos + dt * ST.speed, ST.maxPos);
  const dz = dt * ST.speed;
  if (ST.loop && drive) ST.cycDist += dz;
  // segmentos atravessados neste passo (em alta velocidade o carro pode andar mais de 1 segmento por quadro)
  const crossed = [];
  {
    let a = Math.floor(oldZ / SEG),
      b = Math.floor((ST.pos + ST.PLAYER_Z) / SEG);
    const N = ST.segs.length;
    if (b < a) b += N;
    if (b - a > 6) a = b - 6;
    for (let i = a; i <= b; i++) crossed.push(ST.segs[(i % N + N) % N]);
  }
  ST.steerDir = 0;
  if (ST.cfg.model === 'old') {
    if (drive) {
      if (inp.left) {
        ST.playerX -= dx;
        ST.steerDir = -1;
      } else if (inp.right) {
        ST.playerX += dx;
        ST.steerDir = 1;
      }
    }
    ST.playerX -= dx * sp * pSeg.curve * CENTRIFUGAL;
    ST.tele = {
      steerF: ST.steerDir * 2 * sp,
      maxF: 2 * sp,
      outF: 2 * sp * sp * pSeg.curve * CENTRIFUGAL
    };
    if (drive && inp.brake) ST.speed = accelerate(ST.speed, ST.BRAKE, dt);else if (drive && inp.gas) ST.speed = accelerate(ST.speed, ST.ACCEL, dt);else ST.speed = accelerate(ST.speed, ST.state === 'finished' ? ST.BRAKE * 0.35 : ST.DECEL, dt);
  } else {
    // 1) volante analógico: entra com rampa, contra-esterço mais rápido, volta ao centro ao soltar
    let tgt = 0;
    if (drive) {
      tgt = inp.axis ? clamp(inp.axis, -1, 1) : inp.left ? -1 : inp.right ? 1 : 0;
    }
    if (tgt !== 0) {
      const counter = ST.steer !== 0 && Math.sign(tgt) !== Math.sign(ST.steer);
      const r = ST.phys.resp * (counter ? 2.5 : 1) * dt;
      ST.steer += clamp(tgt - ST.steer, -r, r);
    } else {
      const r = ST.phys.resp * 1.5 * dt;
      ST.steer += clamp(-ST.steer, -r, r);
    }
    // 2) aderência: frear ou aliviar o acelerador dá mais controle
    let grip = 1;
    if (drive && inp.brake && ST.speed > 0) grip += ST.phys.grip;else if (drive && !inp.gas) grip += ST.phys.grip * 0.6;
    if (ST.offroad) grip *= 0.7;
    // pneus gastos: menos força de direção e mais escorregamento para fora da curva
    const tg = tireGrip();
    grip *= tg;
    // direção perde força progressivamente com a velocidade (curva suave: quase nada em baixa, 'fall' na máxima)
    const authority = Math.min(1, sp * 4) * (1 - ST.phys.fall * sp * sp);
    // 3) força centrífuga proporcional à curva e ao quadrado da velocidade, com inércia
    const outT = pSeg.curve * sp * sp * ST.phys.out * K.out * W.out * (1 + (1 - tg) * 0.8);
    const tau = Math.abs(outT) > Math.abs(ST.outF) ? 0.35 : 0.12;
    ST.outF += (outT - ST.outF) * Math.min(1, dt / tau);
    const auth = ST.phys.auth * K.auth * W.auth;
    ST.playerX += (ST.steer * auth * authority * grip - ST.outF) * dt;
    ST.tele = {
      steerF: ST.steer * auth * authority * grip,
      maxF: auth * authority * grip,
      outF: ST.outF
    };
    if (drive && inp.brake) ST.speed += ST.BRAKE_NEW * (0.7 + 0.3 * tg) * dt;else if (drive && inp.gas) {
      // curva de potência (tuning.json > potencia)
      engNow = ST.ACCEL_NEW * K.acc * W.acc * powerAt(sp);
      if (ST.speed < capN) ST.speed = Math.min(capN, ST.speed + engNow * dt);
    } else ST.speed += (ST.state === 'finished' ? ST.LIFT_NEW * 0.5 : ST.LIFT_NEW) * dt;
    // depois da chegada o carro segue sozinho pela pista, sem centrífuga, voltando aos poucos para o meio
    if (ST.state === 'finished' || ST.state === 'results') {
      ST.outF = 0;
      ST.steer = 0;
      ST.playerX += (0 - ST.playerX) * Math.min(1, dt * 0.6);
    }
  }
  // gravidade (tuning.json > gravidade): subindo perde velocidade; descendo ganha e pode passar um pouco da máxima
  PSLOPE.v = easeSlope(PSLOPE.v, ST.state === 'pit' ? 0 : slopePct(pSeg), dt);
  if (ST.state !== 'pit' && (ST.speed > 0 || engNow > 0)) {
    const g = climbG(gravAcc(PSLOPE.v), engNow, ST.speed / ST.MAX_SPEED);
    if (g < 0) ST.speed = Math.max(0, ST.speed + g * dt);else {
      const hi = capN * (1 + W.down);
      if (ST.speed < hi) ST.speed = Math.min(hi, ST.speed + g * dt);
    }
  }
  const wmP = pSeg.p1.world.w || 1;
  ST.offroad = !pSeg.tunnel && Math.abs(ST.playerX) > wmP;
  // ponte: entre a borda da pista e o guard-rail é o tabuleiro (asfalto), não a água
  if (ST.offroad && onDeck(pSeg, ST.playerX)) ST.offroad = false;
  {
    const q = findSeg(ST.pos + ST.PLAYER_Z),
      pq = q.pit;
    if (pq) {
      const inLane = ST.playerX > pq.a - 0.06 && ST.playerX < pq.b + 0.06,
        inGore = !pq.walled && ST.playerX > 0.9 && ST.playerX < pq.b + 0.06;
      if (inLane || inGore) ST.offroad = false;
      if (pq.walled) {
        // barreiras sólidas: o carro raspa nelas e não atravessa
        const half = ST.PLAYER_W / 2,
          mid = (pq.mL + pq.mR) / 2;
        let lim = null;
        if (ST.playerX < mid) {
          if (ST.playerX > pq.mL - half + 0.02) lim = pq.mL - half + 0.02;
        } else {
          if (ST.playerX < pq.mR + half - 0.02) lim = pq.mR + half - 0.02;else if (ST.playerX > pq.b - half + 0.02) lim = pq.b - half + 0.02;
        }
        if (lim !== null) {
          ST.scrapeSide = lim > ST.playerX ? -1 : 1;
          ST.playerX = lim;
          if (ST.speed > ST.MAX_SPEED * 0.3) ST.speed -= ST.MAX_SPEED * ST.phys.wallDrag * dt;
          ST.scrapeT = 0.08;
          if (ST.speed > ST.MAX_SPEED * 0.05 && ST.tGlobal - ST.lastScrape > 0.1) {
            sfx('scrape');
            ST.lastScrape = ST.tGlobal;
          }
        }
        // entrou na faixa isolada: começa a parada
        if ((fuelMode || tireActive() || isPractice()) && drive && !ST.pitDone && ST.playerX > mid && !ST.trans) {
          ST.pitDone = true;
          startTrans(startPit);
        }
      }
    }
    if (!pq) ST.pitDone = false;
  }
  if (fuelMode) {
    // acelerando gasta o normal; sem acelerar (lift and coast) gasta só a fração fuelLift
    if (drive) {
      const thr = inp.gas && !inp.brake ? 1 : ST.phys.fuelLift;
      ST.fuel = Math.max(0, ST.fuel - dt * (ST.speed / ST.MAX_SPEED) * thr * (nitro.active ? 2.2 : 1) * K.burn / fuelDurNow());
    }
    if (dry) {
      if (emptyMode === 'limp') {
        const lim = ST.MAX_SPEED * 0.3;
        if (ST.speed > lim) ST.speed = Math.max(lim, ST.speed - ST.MAX_SPEED * 0.5 * dt);
      } else if (ST.speed <= 1 && drive) {
        ST.state = 'fuelout';
        showFuelOut();
      }
    }
  }
  // boca do túnel: entrar fora da largura do túnel = batida forte
  for (const q of crossed) {
    if (q.tunnelStart) {
      const lim = (q.p1.world.w || 1) + WALL_GAP - ST.PLAYER_W / 2;
      if (Math.abs(ST.playerX) > lim + 0.05) {
        if (ST.speed > ST.MAX_SPEED * 0.25) sfx('crash');
        ST.speed = ST.MAX_SPEED / 5;
        ST.pos = q.p1.world.z - ST.PLAYER_Z - SEG;
        if (ST.loop && ST.pos < 0) ST.pos += ST.trackLength;
        ST.playerX = Math.sign(ST.playerX) * lim;
        ST.shake = 0.3;
        if (ST.secStat) ST.secStat.hits++;
      }
    }
  }
  // pilares do viaduto: batida forte
  for (const q of crossed) {
    if ((q.overpass || q.overpassBack !== undefined) && Math.abs(ST.playerX) > Math.max(1, q.p1.world.w || 1) + OV_AB - ST.PLAYER_W / 2) {
      if (ST.speed > ST.MAX_SPEED * 0.25) sfx('crash');
      ST.speed = ST.MAX_SPEED / 5;
      ST.shake = 0.3;
      ST.playerX = Math.sign(ST.playerX) * (Math.max(1, q.p1.world.w || 1) + OV_AB - ST.PLAYER_W / 2 - 0.05);
      ST.pos = q.p1.world.z - ST.PLAYER_Z - SEG * 2;
      if (ST.loop && ST.pos < 0) ST.pos += ST.trackLength;
    }
  }
  for (const q of crossed) {
    if (q.overpass || q.overpassBack !== undefined) {
      const w = Math.max(1, q.p1.world.w || 1),
        d = Math.abs(ST.playerX) - (w + OV_PIL);
      if (Math.abs(d) < 0.12 + ST.PLAYER_W / 2) {
        if (ST.speed > ST.MAX_SPEED * 0.25) sfx('crash');
        ST.speed = ST.MAX_SPEED / 5;
        ST.shake = 0.3;
        ST.playerX = Math.sign(ST.playerX) * (w + OV_PIL - 0.14 - ST.PLAYER_W / 2);
        if (ST.secStat) ST.secStat.hits++;
      }
    }
  }
  // muros laterais (concreto, pedra, guard-rail): mesma regra das arquibancadas
  for (const q of crossed) {
    if (q.wall) for (const [k, sd] of SIDES) {
      const wz = q.wall[k];
      if (!wz || wz.k !== 0) continue;
      const lim = Math.max(1, q.p1.world.w || 1) + SIDE_WALL[wz.style].off - ST.PLAYER_W / 2;
      if (ST.playerX * sd > lim + 0.05) {
        if (ST.speed > ST.MAX_SPEED * 0.25) sfx('crash');
        ST.speed = ST.MAX_SPEED / 5;
        ST.pos = q.p1.world.z - ST.PLAYER_Z - SEG;
        if (ST.loop && ST.pos < 0) ST.pos += ST.trackLength;
        ST.playerX = sd * lim;
        ST.shake = 0.3;
        if (ST.secStat) ST.secStat.hits++;
      }
    }
  }
  {
    const q = findSeg(ST.pos + ST.PLAYER_Z);
    if (q.wall) for (const [k, sd] of SIDES) {
      const wz = q.wall[k];
      if (!wz) continue;
      const lim = Math.max(1, q.p1.world.w || 1) + SIDE_WALL[wz.style].off - ST.PLAYER_W / 2;
      if (ST.playerX * sd > lim) {
        ST.scrapeSide = sd;
        ST.playerX = sd * lim;
        if (ST.speed > ST.MAX_SPEED * 0.3) ST.speed -= ST.MAX_SPEED * ST.phys.wallDrag * dt;
        ST.scrapeT = 0.08;
        if (ST.speed > ST.MAX_SPEED * 0.05 && ST.tGlobal - ST.lastScrape > 0.1) {
          sfx('scrape');
          ST.lastScrape = ST.tGlobal;
        }
      }
    }
  }
  // muro das arquibancadas: chegar pela ponta do bloco é batida forte; encostar ao longo dele arrasta, como no túnel
  for (const q of crossed) {
    if (q.stand && q.stand.k === 0) {
      const lim = Math.max(1, q.p1.world.w || 1) + 0.75 - ST.PLAYER_W / 2;
      if (ST.playerX * q.stand.side > lim + 0.05) {
        if (ST.speed > ST.MAX_SPEED * 0.25) sfx('crash');
        ST.speed = ST.MAX_SPEED / 5;
        ST.pos = q.p1.world.z - ST.PLAYER_Z - SEG;
        if (ST.loop && ST.pos < 0) ST.pos += ST.trackLength;
        ST.playerX = q.stand.side * lim;
        ST.shake = 0.3;
        if (ST.secStat) ST.secStat.hits++;
      }
    }
  }
  {
    const q = findSeg(ST.pos + ST.PLAYER_Z);
    if (q.stand) {
      const sd = q.stand.side,
        lim = Math.max(1, q.p1.world.w || 1) + 0.75 - ST.PLAYER_W / 2;
      if (ST.playerX * sd > lim) {
        ST.scrapeSide = sd;
        ST.playerX = sd * lim;
        if (ST.speed > ST.MAX_SPEED * 0.3) ST.speed -= ST.MAX_SPEED * ST.phys.wallDrag * dt;
        ST.scrapeT = 0.08;
        if (ST.speed > ST.MAX_SPEED * 0.05 && ST.tGlobal - ST.lastScrape > 0.1) {
          sfx('scrape');
          ST.lastScrape = ST.tGlobal;
        }
      }
    }
  }
  // paredes do túnel: o carro arrasta, perdendo pouca velocidade
  if (findSeg(ST.pos + ST.PLAYER_Z).tunnel) {
    const q = findSeg(ST.pos + ST.PLAYER_Z),
      lim = (q.p1.world.w || 1) + WALL_GAP - ST.PLAYER_W / 2;
    if (Math.abs(ST.playerX) > lim) {
      ST.scrapeSide = Math.sign(ST.playerX);
      ST.playerX = ST.scrapeSide * lim;
      if (ST.speed > ST.MAX_SPEED * 0.3) ST.speed -= ST.MAX_SPEED * ST.phys.wallDrag * dt;
      ST.scrapeT = 0.08;
      if (ST.speed > ST.MAX_SPEED * 0.05 && ST.tGlobal - ST.lastScrape > 0.1) {
        sfx('scrape');
        ST.lastScrape = ST.tGlobal;
      }
    }
  }
  if (ST.offroad) {
    // brita segura mais que a grama; na água o carro quase para
    const gq = findSeg(ST.pos + ST.PLAYER_Z).ground,
      gz = gq ? gq[ST.playerX < 0 ? 'L' : 'R'] : null,
      gw = Math.max(1, findSeg(ST.pos + ST.PLAYER_Z).p1.world.w || 1) + 1 / 6 + 1.3;
    const pq = findSeg(ST.pos + ST.PLAYER_Z),
      wq = Math.max(1, pq.p1.world.w || 1);
    // praia: areia até SEA_OFF depois da borda, mar depois; areia do deserto e da praia segura um pouco mais que a grama
    const terr = gz === 'water' || gz === 'sea' && Math.abs(ST.playerX) > wq + SEA_OFF ? 'water' : gz === 'gravel' && Math.abs(ST.playerX) < gw ? 'gravel' : gz === 'sea' || pq.biome === 'sand' ? 'sand' : 'grass';
    const lim = terr === 'water' ? ST.MAX_SPEED * 0.12 : terr === 'gravel' ? ST.OFF_LIMIT * 0.7 : terr === 'sand' ? ST.OFF_LIMIT * 0.85 : ST.OFF_LIMIT,
      dec = terr === 'water' ? ST.OFF_DECEL * 3 : terr === 'gravel' ? ST.OFF_DECEL * 1.8 : terr === 'sand' ? ST.OFF_DECEL * 1.3 : ST.OFF_DECEL;
    if (ST.speed > lim) ST.speed = accelerate(ST.speed, dec, dt);
    if (terr === 'gravel' && ST.speed > ST.MAX_SPEED * 0.1) ST.shake = Math.max(ST.shake, 0.05);
    ST.groundNow = terr;
    hit: for (const q of crossed) for (const s of q.sprites) {
      if (s.t.noCol || s.item || s.onRoad) continue;
      if (s.t.post && (!ST.cfg.posts || s.t.impact === 'none')) continue;
      if (s.hitT && ST.tGlobal - s.hitT < 0.5) continue;
      const w = s.t.w / ROAD_W,
        c = s.offset * (q.p1.world.w || 1) + w / 2 * (s.offset > 0 ? 1 : -1);
      if (overlap(ST.playerX, ST.PLAYER_W, c, w * s.t.col!)) {
        s.hitT = ST.tGlobal;
        if (ST.secStat) ST.secStat.hits++;
        if (impact(s, q)) break hit;
      }
    }
  }
  for (const q of crossed) for (const s of q.sprites) {
    if (s.onRoad && !s.taken && overlap(ST.playerX, ST.PLAYER_W, s.offset * (q.p1.world.w || 1), s.t.w / ROAD_W)) {
      s.taken = true;
      ST.speed *= 0.6;
      sfx('bump');
      ST.shake = 0.2;
      if (ST.secStat) ST.secStat.hits++;
    }
  }
  if (ST.loop && ST.pos < 0) ST.pos += ST.trackLength;
  if (drive) for (const q of crossed) for (const s of q.sprites) {
    if (s.item && !s.taken && overlap(ST.playerX, ST.PLAYER_W, s.offset * (q.p1.world.w || 1), s.t.w / ROAD_W)) {
      s.taken = true;
      ST.items++;
      sfx('item');
      ST.flash = {
        txt: ST.items === 3 ? '3/3 EXTRA!' : 'ITEM ' + ST.items + '/3',
        t: 1.2
      };
    }
  }
  carhit: for (const q of crossed) for (const car of q.cars) {
    if (!car.ai && !car.ghost && ST.speed > car.speed && overlap(ST.playerX, ST.PLAYER_W, car.offset * (q.p1.world.w || 1), TRAFFIC_W / ROAD_W, 0.8)) {
      ST.speed = car.speed * (car.speed / ST.speed); // tráfego; batidas com oponentes ficam em race/ai
      ST.pos = car.z - ST.PLAYER_Z;
      if (ST.shake <= 0) {
        sfx('bump');
        if (ST.secStat) ST.secStat.hits++;
      }
      ST.shake = 0.25;
      if (ST.loop && ST.pos < 0) ST.pos += ST.trackLength;
      break carhit;
    }
  }
  // ---------- limite de aderência (som, fumaça, sprite de lado) ----------
  {
    const mf = ST.tele.maxF;
    ST.slip = !ST.offroad && mf > 0.05 && ST.speed > ST.MAX_SPEED * 0.25 ? clamp((Math.abs(ST.tele.outF) / mf - ST.phys.slipTh) / (1.05 - ST.phys.slipTh), 0, 1) : 0;
    if (drive && inp.brake && sp > 0.5) ST.slip = Math.max(ST.slip, 0.5 * sp);
    if (Math.abs(ST.tele.outF) > 0.05) ST.slipDir = Math.sign(ST.tele.outF);
    if (ST.cfg.tireFx && ST.slip > 0.1 && Math.random() < ST.slip * 0.8) spawnSmoke(1);
    // desgaste: proporcional à distância, muito maior derrapando, freando forte ou na grama
    if (tireActive() && drive && ST.speed > 0) {
      const st = Math.abs(ST.steer) * sp * 0.3;
      ST.tire = Math.max(0, ST.tire - dt * sp * (1 + st + ST.slip * ST.phys.tireSlip + (ST.offroad ? 1 : 0)) / tireDurNow());
    }
  }
  // ---------- grama dos pneus fora do asfalto ----------
  {
    const q = findSeg(ST.pos + ST.PLAYER_Z);
    if (!q.tunnel && ST.speed > ST.MAX_SPEED * 0.08) {
      const edge = (q.p1.world.w || 1) + 1 / 6,
        sp2 = ST.speed / ST.MAX_SPEED;
      [[ST.playerX - ST.PLAYER_W * 0.4, 0], [ST.playerX + ST.PLAYER_W * 0.4, 1]].forEach(([wx, side]) => {
        if (Math.abs(wx) > edge && !onDeck(q, wx) && !(q.pit && wx > q.pit.a - 0.06 && wx < q.pit.b + 0.06) && Math.random() < 0.5 + sp2 * 0.5) spawnGrass(side, 2 + Math.floor(sp2 * 3));
      });
    }
  }
  // ---------- faíscas do assoalho: suspensão no fim do curso em mudanças de inclinação ----------
  {
    const N = ST.segs.length,
      q = findSeg(ST.pos + ST.PLAYER_Z),
      qp = ST.segs[(q.index - 1 + N) % N];
    const k = (q.p2.world.y - q.p1.world.y - (qp.p2.world.y - qp.p1.world.y)) / SEG,
      g = (k > 0 ? k : -k * 0.6) * sp * sp;
    ST.vertK = k;
    if (ST.phys.sparkF > 0 && !ST.offroad && ST.speed > 0) {
      let n = (g - 0.008) / 0.004 * ST.phys.sparkF;
      if (n > 0) {
        n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
        if (n > 0) {
          spawnSparks(Math.min(n, 6));
          if (ST.tGlobal - ST.lastScrape > 0.15) {
            sfx('tick');
            ST.lastScrape = ST.tGlobal;
          }
        }
      } else if (sp > 0.85 && Math.random() < 0.006 * ST.phys.sparkF) spawnSparks(3);
    }
  }
  // ---------- suspensão: a carroceria comprime e estende sobre as rodas ----------
  {
    let F = ST.vertK * sp * sp * 12000 * ST.phys.susp;
    if (drive && inp.brake && ST.speed > 0) F -= 90 * ST.phys.susp;else if (drive && inp.gas && ST.speed < ST.MAX_SPEED * 0.95) F += 45 * ST.phys.susp;
    if (sp > 0.5 && !ST.offroad) F += (Math.random() - 0.5) * 120 * sp * ST.phys.susp;
    ST.suspV += (F - 120 * ST.susp - 9 * ST.suspV) * dt;
    ST.susp = clamp(ST.susp + ST.suspV * dt, -3, 3);
    const rt = clamp(-ST.tele.outF * 0.7 * ST.phys.susp, -1.5, 1.5);
    ST.roll += (rt - ST.roll) * Math.min(1, dt * 8);
    // guinada: o bico aponta para onde o volante vira e, derrapando, mais para dentro da curva
    const yt = clamp((ST.steer * 0.6 + (ST.slip > 0.1 ? ST.slipDir * ST.slip * 0.5 : 0)) * ST.phys.yaw, -1.3, 1.3);
    ST.yawV += (yt - ST.yawV) * Math.min(1, dt * 9);
    // arfagem: frear abaixa a frente, acelerar levanta
    const pt = drive && inp.brake && ST.speed > 0 ? 0.32 : drive && inp.gas && ST.speed < ST.MAX_SPEED * 0.95 ? -0.12 : 0;
    ST.pitchV += (pt * ST.phys.susp - ST.pitchV) * Math.min(1, dt * 6);
    ST.lastGas = drive && inp.gas;
    ST.brakeOn = drive && inp.brake;
  }
  // fogo do nitro: das bocas do escapamento do desenho em uso (modelo em fatias) ou do carro antigo
  const mdl = ST.cfg.stack ? curModel() : null,
    exs = mdl && mdl.exhaust.length ? mdl.exhaust : [[21, 24], [42, 24]],
    half = mdl ? mdl.w / 2 : 32;
  if (nitro.active) for (const [ex, ey] of exs) for (let n = 0; n < 3; n++) ST.parts.push({
    t: 'flame',
    x: ST.lastBX + ex + (Math.random() - 0.5) * 2,
    y: ST.lastBY + ey + 1,
    vx: (Math.random() - 0.5) * 34 + (ex < half ? -7 : 7),
    vy: 16 + Math.random() * 30,
    life: 0.12 + Math.random() * 0.1,
    max: 0.22,
    g: 5 + Math.random() * 4
  });
  // ---------- nitro ----------
  // acionamento livre enquanto o botão estiver pressionado; a recarga só começa nDelay s depois de soltar;
  // ao esgotar, espera nWait s e só volta a funcionar com nMin de carga
  const wantN = drive && inp.nitro && inp.gas && !inp.brake && !nitro.empty && nitro.tank > 0; // nitro só com o acelerador pressionado
  if (wantN && !nitro.active) sfx('nitro');
  nitro.active = wantN;
  const boostCap = ST.BASE_SPEED * (ST.speedScale * K.top + (ST.phys.nTop - ST.speedScale) * K.nBoost) * (1 + ST.phys.vac * ST.draft);
  if (nitro.active) {
    nitro.tank -= dt / (ST.phys.nDur * K.nDur);
    nitro.cool = ST.phys.nDelay;
    if (ST.speed < boostCap) ST.speed = Math.min(boostCap, ST.speed + ST.MAX_SPEED * ST.phys.nAcc * K.nAcc * (1 - 0.5 * ST.speed / boostCap) * dt);
    if (nitro.tank <= 0) {
      nitro.tank = 0;
      nitro.active = false;
      nitro.empty = true;
      nitro.wait = ST.phys.nWait;
      sfx('nitroOut');
    }
  } else {
    nitroRecharge(nitro, dt);
    // sem nitro, volta aos poucos para a velocidade máxima normal
    if (ST.speed > capN) ST.speed = Math.max(capN, ST.speed - ST.MAX_SPEED * ST.phys.nDecay * W.decay * dt);
  }
  ST.playerX = clamp(ST.playerX, -3, 3);
  ST.speed = clamp(ST.speed, 0, Math.max(capN, nitro.active ? boostCap : ST.speed));
  const k = pSeg.curve * (dz / SEG);
  ST.offs.sky += k * 0.3;
  ST.offs.mtn += k * 0.6;
  ST.offs.hill += k * 1.0;
  if (drive && ST.mode === 'test') {
    ST.lapTime += dt;
    testTrack(dt);
  }
  if (drive && !ST.loop) {
    ST.raceTime += dt;
    if (ST.pos + ST.PLAYER_Z >= ST.finishZ) {
      ST.state = 'finished';
      ST.finalTime = ST.raceTime;
      ST.resultDelay = 4;
      ST.finCam = null;
      ST.finPend = true;
      sfx(ST.finalTime <= ST.target ? 'win' : 'lose');
    }
  }
}
// parada: troca de pneus obrigatória; o combustível enche ao mesmo tempo.
// Com os pneus trocados, tocar o acelerador libera o carro (desde que o tanque não esteja vazio);
// se o tanque encher antes, o carro sai sozinho. O nitro não é reabastecido: só recarrega como na pista.
/** Ponte com guard-rail: do lado do x, o espaço entre a borda e o guard-rail é tabuleiro (sem água, sem grama). */
function onDeck(q: Segment, x: number) {
  const k = x < 0 ? 'L' : 'R', w = q.wall && q.wall[k];
  return !!w && w.style === 'rail' && !!q.ground && q.ground[k] === 'water';
}
