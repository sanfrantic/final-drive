// Música, motor, efeitos e torcida (Web Audio).
import { ST, type GameState } from "../core/state";
import { clamp } from "../core/util";
import { findSeg, nitro } from "../game/world";

/** O grafo de áudio é criado inteiro em audioInit, junto com ST.ac. Esta é uma visão do mesmo ST com esses nós
 *  já existentes: só use depois de conferir ST.ac (ou um dos nós). */
type AudioReady = GameState & {
  ac: AudioContext; master: GainNode; sfxBus: GainNode; musicBus: GainNode; duckGain: GainNode; echoIn: GainNode;
  engGain: GainNode; engA: OscillatorNode; engB: OscillatorNode; engS: OscillatorNode; engLP: BiquadFilterNode; engMix: GainNode;
  screechF: BiquadFilterNode; screechG: GainNode; scrO: OscillatorNode[];
  crowdG: GainNode; crowdSmp: GainNode; noiseBuf: AudioBuffer;
  vacG: GainNode; vacF: BiquadFilterNode;
};
const AU = ST as AudioReady;

// ================= Áudio =================
// Música: music.mp3 = introdução (music_start) + trecho em loop (music_loop), emendados.
// Tocada com Web Audio (loopStart/loopEnd), o que dá uma repetição sem emenda audível.
// Como alguns navegadores não removem o silêncio que o MP3 acrescenta no início,
// o deslocamento real é medido comparando um trecho conhecido do áudio (impressão digital).
/** ns/nl = início e tamanho do laço (amostras); fp = impressão digital para achar o deslocamento real. */
export const MUSIC: { src: string; rate: number; ns: number; nl: number; k0: number; fp: number[] } = {
  src: 'music.mp3',
  rate: 44100,
  ns: 46900,
  nl: 2258036,
  k0: 91000,
  fp: [-514, -374, -265, -115, 14, -3154, -3096, -2932, -2781, -2626, -2461, -2392, -2204, -2039, -1813, -1746, -1676, -1464, -1378, -1206, -1097, -936, -740, -665, -514, -408, -197, -503, -1469, -1258, -1152, -963, -933, -1751, -1644, -1590, -1469, -1379, -1168, -45, 249, 399, 537, 748, 789, 961, 1112, 1276, 1423, 1502, 1699, 1824, 1975, 2109, 2227, 2438, 7267, 7439, 7507, 7718, 3150, 2704, 2865, 2971, 3178, 3266, 3393, 3567, 3710, 1602, 648, 753, 901, 1051, 1167, 1281, 1598, 1614, 1722, 1873, 2020, 2231, 2263, 2443, 2585, 2759, 2888, 2975, 3182, 3287, 3448, 3574, 3710, 5817, 5885, 6057, 6134, 6345, 6463, 6401, 6439, 6545, 6743, 6821, 6967, 7132, 7283, 7455, 7495, 7707, 7845, 5513, 4725, 4855, 5067, 4956, 1908, 2058, 2321, 2423, 2448, 2638, 2744, 2955, 3139, 3271, 1887, 1587, 1738, 1813, 2009, 2211, 2278, 2451, 2537, 2748, 2847, 2991, 3141, 1576, -1288, -1218, -1053, -898, -747, -583, -525, -314, -185, -35, 74, 214, 425, -2066, -2743, -2592, -2426, -2241, -2203, -955, 104, 209, 300, 420, 632, 737, 879, 948, 1160, 1311, 1419, -1787, -1692, -1480, -1400, -1247, -1097, -952, -774, -707, -424, -319, -234, -78, -2, 209, 321, 479, 588, 737, 948, 1019, 552, -631, -420, -2913, -3585, -3376, -3271, -3070, -3030, -2848, -2533, -2532, -2399, -2320, -2109, -1967, -1859, -1708, -1581, -1370, -1309, -1146, -996, -842, -673, -606, -420, -283, -133, 13, 108, 5071, 5159, 5499, 5658, 4116, 4317, 4389, 4539, 4644, 4855, 4961, 5067, 5383, 5489, 2826, 2227, 2427, 2586, 2736, 2867, 2955, 3271, 3298, 3407, 3557, 3694, 3905, 3948, 3860, 4010, 4173, 1879, -352, -156, -29, 121, -1638, -1524, -1313, -1235, -1062, -995, -785, -604, -522, -363, -257, -49, 41, 165, 341, 482, 664, 693, 904, 1054, -1633, -2058, -1947, -5115, -4996, -4883, -4733, 271, 376, 409, 588, 771, 1010, 2951, 3018, 3223, 3328, 3491, 3618, 3751, 3962, 4031, 4204, 4279, 4490, 4611, 4744, 4912, 5018, 5217, 5297, 5440, 5607, 5757, 5930, 5968, 6179, 6320, 6470, 6579, 6707, 6919, 4092, 3762, 3912, 4067, 2379, 2406, 2594, -1947, -1841, -1729, -1630, -1419, -1313, -1160, -1084, -891, -3837, -3999, -3826, -3742, -3531, -3428, -3286, -3136, -3003, -2708, -2640, -2580, -2423, -2273, -2107, -2052, -1841, -1710, -1560, -1452, -1313, 794, 876, 1007, 1157, 1322, -1505, -1832, -1635, -1529, -1318, -1224, -1107, -790, -790, -646, -579, -368, -215, -106, 67, 160, 372, 455, 607, 757, 900, 1080, 1147, 1322, 1470, 1620, 1777, 4163, 5057, 4525, 1810, 1918, 2066, 2277, 2350, 2488, 2594, 2805, 3060, 2929, 3030, 3136, 235, 2, 179, 391, 496, 631, 707, 1024, 1062, 1171, 1324, 1446, 1658, 1723, 1884, 2034, 2186, 2357, 2424, 3922, 4643, 4793, 4940, 5032, 5243, 5333, 5506, 5614, 5771, 5975, 6046, 6194, 6299, 6510, 6620, 6722, 6933, 7038, 7232, 7264, 7461, 7622, 4579, 1144, 1231, 1442, 1576, 1685, 1835, 2075, 2181, 2229, 1629, 707, 813, 967, 1042, 1235, 1364, 1515, 1653, 1763, 1974, 2055, 2227, 2294, 2502, 2688, 2768, -1827, -1721, -1511, -1420, -1299, -1088, -982, -798, -771, -560, -409, -258, -140, -32, 179, -2980, -2534, -920, -776, -565, -530, -353, -102, -37, 98, 183, 386, 491, 656, -1194, -2465, -2254, -2183, -2011, -1937, -1726, -1602, -1471]
};
// MIX = equilíbrio interno entre música e efeitos; os controles vão de 0 a 100% em cima dele.
export const MIX = {
  music: 0.30,
  sfx: 1.0,
  crowd: 0.12
};
export const vol: { master: number; music: number; sfx: number; crowd: number } = {
  master: 0.75,
  music: 1,
  sfx: 1,
  crowd: 1
};
export const DUCK = 0.25;
export function audioInit() {
  if (AU.ac) {
    if (AU.ac.state === 'suspended') AU.ac.resume();
    return;
  }
  try {
    try {
      AU.ac = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 44100
      });
    } catch (_) {
      AU.ac = new (window.AudioContext || window.webkitAudioContext)();
    }
    AU.master = AU.ac.createGain();
    AU.master.connect(AU.ac.destination);
    AU.sfxBus = AU.ac.createGain();
    AU.sfxBus.connect(AU.master);
    AU.duckGain = AU.ac.createGain();
    AU.duckGain.connect(AU.master);
    AU.musicBus = AU.ac.createGain();
    AU.musicBus.connect(AU.duckGain);
    // eco curto, típico do chip de som do SNES, só para os efeitos pontuais
    AU.echoIn = AU.ac.createGain();
    AU.echoIn.gain.value = 0.2;
    const dl = AU.ac.createDelay(0.5);
    dl.delayTime.value = 0.13;
    const fb = AU.ac.createGain();
    fb.gain.value = 0.3;
    const lp = AU.ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    AU.echoIn.connect(dl);
    dl.connect(lp);
    lp.connect(fb);
    fb.connect(dl);
    lp.connect(AU.sfxBus);
    AU.noiseBuf = AU.ac.createBuffer(1, AU.ac.sampleRate, AU.ac.sampleRate);
    {
      const ch = AU.noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    // motor: serra + quadrada levemente desafinadas + sub-oscilador triangular, filtro que abre com a rotação
    AU.engMix = AU.ac.createGain();
    AU.engLP = AU.ac.createBiquadFilter();
    AU.engLP.type = 'lowpass';
    AU.engLP.Q.value = 5;
    AU.engGain = AU.ac.createGain();
    AU.engGain.gain.value = 0;
    AU.engA = AU.ac.createOscillator();
    AU.engA.type = 'sawtooth';
    AU.engB = AU.ac.createOscillator();
    AU.engB.type = 'square';
    AU.engS = AU.ac.createOscillator();
    AU.engS.type = 'triangle';
    const gA = AU.ac.createGain();
    gA.gain.value = 0.55;
    const gB = AU.ac.createGain();
    gB.gain.value = 0.3;
    const gS = AU.ac.createGain();
    gS.gain.value = 0.6;
    AU.engA.connect(gA);
    AU.engB.connect(gB);
    AU.engS.connect(gS);
    gA.connect(AU.engMix);
    gB.connect(AU.engMix);
    gS.connect(AU.engMix);
    AU.engMix.connect(AU.engLP);
    AU.engLP.connect(AU.engGain);
    AU.engGain.connect(AU.sfxBus);
    AU.engA.start();
    AU.engB.start();
    AU.engS.start();
    // pneu cantando: dois osciladores agudos com vibrato rápido + um pouco de ruído, filtrados
    const o1 = AU.ac.createOscillator();
    o1.type = 'sawtooth';
    const o2 = AU.ac.createOscillator();
    o2.type = 'square';
    AU.scrO = [o1, o2];
    const lfo = AU.ac.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 21;
    const lg = AU.ac.createGain();
    lg.gain.value = 55;
    lfo.connect(lg);
    lg.connect(o1.frequency);
    lg.connect(o2.frequency);
    const nz = AU.ac.createBufferSource();
    nz.buffer = AU.noiseBuf;
    nz.loop = true;
    const nf = AU.ac.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 2600;
    const ng = AU.ac.createGain();
    ng.gain.value = 0.35;
    nz.connect(nf);
    nf.connect(ng);
    const sm = AU.ac.createGain();
    sm.gain.value = 0.5;
    o1.connect(sm);
    o2.connect(sm);
    ng.connect(sm);
    AU.screechF = AU.ac.createBiquadFilter();
    AU.screechF.type = 'bandpass';
    AU.screechF.Q.value = 2;
    AU.screechF.frequency.value = 1200;
    AU.screechG = AU.ac.createGain();
    AU.screechG.gain.value = 0;
    sm.connect(AU.screechF);
    AU.screechF.connect(AU.screechG);
    AU.screechG.connect(AU.sfxBus);
    o1.start();
    o2.start();
    lfo.start();
    nz.start();
    // vácuo: chiado de vento (ruído numa faixa que sobe com a força do vácuo), com leves rajadas
    {
      const src = AU.ac.createBufferSource();
      src.buffer = AU.noiseBuf;
      src.loop = true;
      AU.vacF = AU.ac.createBiquadFilter();
      AU.vacF.type = 'bandpass';
      AU.vacF.Q.value = 0.9;
      AU.vacF.frequency.value = 700;
      AU.vacG = AU.ac.createGain();
      AU.vacG.gain.value = 0;
      src.connect(AU.vacF);
      AU.vacF.connect(AU.vacG);
      AU.vacG.connect(AU.sfxBus);
      src.start(0, 0.37);
    }
    // torcida: ruído passando por três faixas de 'vozes' com volumes que oscilam ao acaso (murmúrio de multidão)
    {
      const src = AU.ac.createBufferSource();
      src.buffer = AU.noiseBuf;
      src.loop = true;
      AU.crowdG = AU.ac.createGain();
      AU.crowdG.gain.value = 0;
      const lp = AU.ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      ST.crowdBands = [[420, 1.4], [1050, 1.6], [2300, 2]].map(([f, qv]) => {
        const b = AU.ac.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = f;
        b.Q.value = qv;
        const g = AU.ac.createGain();
        g.gain.value = 0.5;
        src.connect(b);
        b.connect(g);
        g.connect(lp);
        return {
          b,
          g,
          f
        };
      });
      lp.connect(AU.crowdG);
      AU.crowdG.connect(AU.sfxBus);
      src.start();
      loadCrowd();
    }
    applySound();
    prepMusic();
  } catch (_) {
    ST.ac = null; // sem áudio neste navegador
  }
}
// som de torcida provisório (crowd.wav do Max Downforce), em loop; o murmúrio sintetizado fica de reserva
export function loadCrowd() {
  fetch('crowd.wav').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => AU.ac.decodeAudioData(b)).then(buf => {
    const src = AU.ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    AU.crowdSmp = AU.ac.createGain();
    AU.crowdSmp.gain.value = 0;
    src.connect(AU.crowdSmp);
    AU.crowdSmp.connect(AU.sfxBus);
    src.start();
  }).catch(() => {});
}
// volume da torcida pela distância até a arquibancada mais próxima (em segmentos), com ondas de empolgação
export function crowdUpdate(dt: number) {
  if (!AU.crowdG || !AU.ac) return;
  const now = AU.ac.currentTime;
  let prox = 0;
  const on = ST.stands.length && (ST.state === 'race' || ST.state === 'countdown' || ST.state === 'finished' || ST.state === 'pit');
  if (on) {
    const N = ST.segs.length,
      i = findSeg(ST.pos + ST.PLAYER_Z).index;
    let d = 1e9;
    for (const m of ST.stands) {
      const c = m + 7,
        dd = Math.abs(c - i);
      d = Math.min(d, ST.loop ? Math.min(dd, N - dd) : dd);
    }
    prox = clamp(1 - d / 200, 0, 1);
  }
  ST.crowdT -= dt;
  if (ST.crowdT <= 0) {
    ST.crowdT = 0.12 + Math.random() * 0.15;
    ST.crowdSwell = clamp(ST.crowdSwell + (Math.random() - 0.45) * 0.35, 0, 1);
    for (const q of ST.crowdBands) {
      q.g.gain.setTargetAtTime(0.25 + Math.random() * 0.75, now, 0.07);
      q.b.frequency.setTargetAtTime(q.f * (0.85 + Math.random() * 0.3), now, 0.1);
    }
  }
  const cheer = ST.state === 'countdown' || ST.goFlash > 0 || ST.state === 'finished' ? 0.5 : 0;
  const g = on ? Math.pow(prox, 1.4) * (0.16 + 0.12 * ST.crowdSwell + cheer * 0.2) + (ST.state === 'pit' ? 0.05 : 0) : 0;
  if (AU.crowdSmp) {
    AU.crowdG.gain.setTargetAtTime(0, now, 0.1);
    AU.crowdSmp.gain.setTargetAtTime(on ? (Math.pow(prox, 1.3) * (0.55 + cheer * 0.4) + (ST.state === 'pit' ? 0.12 : 0)) * MIX.crowd * vol.crowd * 2 : 0, now, 0.35);
  } else AU.crowdG.gain.setTargetAtTime(g * MIX.crowd * vol.crowd * 2, now, 0.15);
}
export function applySound() {
  if (!AU.master) return;
  AU.master.gain.value = ST.cfg.sound ? vol.master : 0;
  AU.musicBus.gain.value = ST.cfg.music ? vol.music * MIX.music : 0;
  AU.sfxBus.gain.value = vol.sfx * MIX.sfx;
}
export async function prepMusic() {
  if (!AU.ac || !ST.musicAB || ST.musicBuf) return;
  const ab = ST.musicAB;
  ST.musicAB = null;
  try {
    const buf = await AU.ac.decodeAudioData(ab);
    const r = buf.sampleRate / MUSIC.rate,
      L = buf.getChannelData(0),
      R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
    let best = 0,
      be = Infinity;
    for (let d = 0; d < 3000; d++) {
      let e = 0;
      for (let j = 0; j < MUSIC.fp.length; j++) {
        const k = Math.round((MUSIC.k0 + 2 * j) * r) + d;
        const v = (L[k] + R[k]) * 16384 - MUSIC.fp[j];
        e += v * v;
      }
      if (e < be) {
        be = e;
        best = d;
      }
    }
    ST.musicOff = best / buf.sampleRate;
    ST.musicBuf = buf;
    if (ST.musicWant) playMusic();
  } catch (_) {}
}
export function playMusic() {
  ST.musicWant = true;
  if (!AU.ac || !ST.musicBuf) return;
  stopMusic(0.05);
  const src = AU.ac.createBufferSource(),
    g = AU.ac.createGain();
  src.buffer = ST.musicBuf;
  src.loop = true;
  src.loopStart = ST.musicOff + MUSIC.ns / MUSIC.rate;
  src.loopEnd = ST.musicOff + (MUSIC.ns + MUSIC.nl) / MUSIC.rate;
  src.connect(g);
  g.connect(AU.musicBus);
  src.start(AU.ac.currentTime + 0.02, ST.musicOff);
  ST.musicSrc = {
    src,
    g
  };
}
export function stopMusic(fade = 0.5) {
  ST.musicWant = fade === 0.05 ? ST.musicWant : false;
  if (!ST.musicSrc || !AU.ac) return;
  const {
    src,
    g
  } = ST.musicSrc;
  ST.musicSrc = null;
  const t = AU.ac.currentTime;
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(0, t + fade);
  try {
    src.stop(t + fade + 0.02);
  } catch (_) {}
}
export function updateDuck() {
  if (!AU.duckGain) return;
  const want = ST.state === 'paused' || ST.settingsOpen ? DUCK : 1;
  if (want !== ST.duckNow) {
    ST.duckNow = want;
    AU.duckGain.gain.setTargetAtTime(want, AU.ac.currentTime, 0.12);
  }
}
let vacPrev = 0;
export function engineUpdate() {
  if (!AU.ac) return;
  if (AU.vacG) {
    // vácuo: o chiado acompanha a força do vácuo e a velocidade; ao entrar forte no vácuo, um 'vuuush' curto
    const on = ST.state === 'race' && ST.draft > 0.03,
      gust = 0.8 + 0.2 * Math.sin(ST.tGlobal * 19) * Math.sin(ST.tGlobal * 7.3);
    AU.vacG.gain.setTargetAtTime(on ? ST.draft * 0.075 * gust : 0, AU.ac.currentTime, 0.06);
    AU.vacF.frequency.setTargetAtTime(550 + ST.draft * 1500 + Math.min(1.3, ST.speed / ST.MAX_SPEED) * 450, AU.ac.currentTime, 0.08);
    if (on && ST.draft > 0.5 && vacPrev <= 0.5) sfx('vacuo');
    vacPrev = on ? ST.draft : 0;
  }
  const now = AU.ac.currentTime,
    running = ST.state === 'race' || ST.state === 'countdown' || ST.state === 'finished' || ST.state === 'intro';
  if (AU.screechG) {
    const on = ST.cfg.tireFx && (ST.state === 'race' || ST.state === 'finished');
    AU.screechG.gain.setTargetAtTime(on ? ST.slip * 0.1 : 0, now, 0.04);
    const f = 880 + ST.slip * 260;
    AU.scrO[0].frequency.setTargetAtTime(f, now, 0.05);
    AU.scrO[1].frequency.setTargetAtTime(f * 1.06, now, 0.05);
    AU.screechF.frequency.setTargetAtTime(1100 + ST.slip * 500, now, 0.05);
  }
  // marchas virtuais: a rotação sobe dentro de cada marcha e cai na troca, como no Top Gear
  const GE = [0, 0.16, 0.33, 0.52, 0.74, 0.97],
    v = ST.speed / ST.BASE_SPEED;
  let gi = 0;
  while (gi < 4 && v > GE[gi + 1]) gi++;
  let rpm = ST.speed < 1 ? 0.22 : 0.3 + 0.7 * (v - GE[gi]) / (GE[gi + 1] - GE[gi]);
  if (gi !== ST.lastGear && running && ST.speed > 1) {
    AU.engGain.gain.cancelScheduledValues(now);
    AU.engGain.gain.setValueAtTime(AU.engGain.gain.value, now);
    AU.engGain.gain.linearRampToValueAtTime(0.008, now + 0.05);
    ST.lastGear = gi;
  }
  const f = 58 + rpm * 118 + gi * 8,
    thr = ST.lastGas || nitro.active;
  AU.engA.frequency.setTargetAtTime(f, now, 0.03);
  AU.engB.frequency.setTargetAtTime(f * 1.012, now, 0.03);
  AU.engS.frequency.setTargetAtTime(f / 2, now, 0.03);
  AU.engLP.frequency.setTargetAtTime(350 + rpm * 1100 + (thr ? 650 : 0) + (nitro.active ? 900 : 0), now, 0.06);
  const sputter = ST.cfg.fuelOn && ST.loop && ST.fuel <= 0 ? Math.random() < 0.35 ? 0.15 : 1 : 1;
  AU.engGain.gain.setTargetAtTime(running ? (0.03 + Math.min(rpm, 1.4) * 0.025 + (thr ? 0.02 : 0)) * sputter : 0, now + 0.06, 0.08);
}
export function sfx(kind: string) {
  if (!AU.ac) return;
  const t = AU.ac.currentTime;
  const out = (n: AudioNode, echo: boolean) => {
    n.connect(AU.sfxBus);
    if (echo && AU.echoIn) n.connect(AU.echoIn);
  };
  const tone = (f: number, d: number, v = 0.1, at = 0, type: OscillatorType = 'square', f2 = 0, echo = true) => {
    const o = AU.ac.createOscillator(),
      g = AU.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t + at);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + at + d);
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.linearRampToValueAtTime(v, t + at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + at + d);
    o.connect(g);
    out(g, echo);
    o.start(t + at);
    o.stop(t + at + d + 0.03);
  };
  const noise = (d: number, v: number, type: BiquadFilterType, f1: number, f2: number, at = 0, q = 1, echo = false) => {
    const s = AU.ac.createBufferSource(),
      fl = AU.ac.createBiquadFilter(),
      g = AU.ac.createGain();
    s.buffer = AU.noiseBuf;
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f1, t + at);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + at + d);
    g.gain.setValueAtTime(v, t + at);
    g.gain.exponentialRampToValueAtTime(0.0008, t + at + d);
    s.connect(fl);
    fl.connect(g);
    out(g, echo);
    s.start(t + at, Math.random() * 0.5);
    s.stop(t + at + d + 0.03);
  };
  if (kind === 'flyby') {
    // passagem do carro saindo da tela de acerto: motor (duas serras) com efeito Doppler (agudo chegando,
    // grave indo embora), volume que cresce e some, ruído de vento e o som indo da esquerda para a direita
    const d = 1.25, mid = 0.45; // acompanha a saída do carro (0,9 s até a transição)
    const g = AU.ac.createGain(), lp = AU.ac.createBiquadFilter(), pan = AU.ac.createStereoPanner ? AU.ac.createStereoPanner() : null;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.linearRampToValueAtTime(3200, t + mid);
    lp.frequency.exponentialRampToValueAtTime(500, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + mid);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    for (const [f0, k] of [[150, 1], [151.5, 2]] as [number, number][]) {
      const o = AU.ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * k * 0.8, t);
      o.frequency.linearRampToValueAtTime(f0 * k * 1.25, t + mid - 0.05); // acelerando e chegando: sobe
      o.frequency.exponentialRampToValueAtTime(f0 * k * 0.62, t + mid + 0.25); // passou: cai de uma vez
      o.frequency.linearRampToValueAtTime(f0 * k * 0.58, t + d);
      o.connect(lp);
      o.start(t);
      o.stop(t + d + 0.05);
    }
    lp.connect(g);
    if (pan) {
      pan.pan.setValueAtTime(-0.8, t);
      pan.pan.linearRampToValueAtTime(0.9, t + d);
      g.connect(pan);
      out(pan, true);
    } else out(g, true);
    noise(d * 0.8, 0.07, 'bandpass', 600, 2400, mid - 0.35, 0.8);
    return;
  }
  if (kind === 'vacuo') {
    // 'vuuush': ruído que cresce e some, com a faixa subindo
    const s = AU.ac.createBufferSource(),
      fl = AU.ac.createBiquadFilter(),
      g = AU.ac.createGain();
    s.buffer = AU.noiseBuf;
    fl.type = 'bandpass';
    fl.Q.value = 1.4;
    fl.frequency.setValueAtTime(450, t);
    fl.frequency.exponentialRampToValueAtTime(2400, t + 0.45);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
    s.connect(fl);
    fl.connect(g);
    out(g, false);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.6);
    return;
  }
  if (kind === 'item') {
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.09, 0.07, i * 0.055));
    tone(523, 0.3, 0.08, 0, 'triangle');
  } else if (kind === 'beep') {
    tone(494, 0.14, 0.09);
    tone(247, 0.14, 0.1, 0, 'triangle');
  } else if (kind === 'go') {
    tone(988, 0.45, 0.09);
    tone(494, 0.45, 0.11, 0, 'triangle');
  } else if (kind === 'bump') {
    noise(0.035, 0.55, 'highpass', 2500, 0);
    noise(0.09, 0.5, 'bandpass', 1100, 500, 0, 1.5);
    tone(170, 0.09, 0.16, 0, 'square', 60, false);
    tone(115, 0.14, 0.42, 0, 'triangle', 45, false);
  } else if (kind === 'crash') {
    noise(0.55, 0.35, 'lowpass', 3200, 150, 0, 1, true);
    tone(120, 0.45, 0.28, 0, 'triangle', 32, false);
    tone(75, 0.2, 0.07, 0, 'square', 40, false);
  } else if (kind === 'scrape') {
    noise(0.14, 0.34, 'bandpass', 1500, 850, 0, 2);
    noise(0.14, 0.22, 'lowpass', 700, 300, 0, 1);
    noise(0.06, 0.07, 'highpass', 4200, 0, 0.01);
    tone(68 + Math.random() * 12, 0.12, 0.08, 0, 'square', 55, false);
  } else if (kind === 'pump') {
    noise(0.1, 0.16, 'lowpass', 420, 300, 0, 2);
    tone(55, 0.09, 0.05, 0, 'square', 0, false);
  } else if (kind === 'gun') {
    for (let i = 0; i < 5; i++) {
      tone(180, 0.035, 0.09, i * 0.045, 'square', 90, false);
      noise(0.03, 0.12, 'bandpass', 1800, 600, i * 0.045, 2);
    }
  } else if (kind === 'clank') {
    tone(320, 0.07, 0.12, 0, 'square', 160, false);
    noise(0.05, 0.18, 'highpass', 3000, 0);
    tone(110, 0.1, 0.15, 0, 'triangle', 60, false);
  } else if (kind === 'tick') {
    tone(150, 0.1, 0.24, 0, 'triangle', 55, false);
    noise(0.12, 0.2, 'lowpass', 1100, 260, 0, 1.2);
    noise(0.07, 0.08, 'bandpass', 700, 400, 0.02, 2);
  } else if (kind === 'nitro') {
    const d = 0.45,
      b = AU.ac.createBuffer(1, Math.floor(AU.ac.sampleRate * d), AU.ac.sampleRate),
      ch = b.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const sr = AU.ac.createBufferSource(),
      f = AU.ac.createBiquadFilter(),
      g = AU.ac.createGain();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(3000, t + d);
    sr.buffer = b;
    g.gain.value = 0.45;
    sr.connect(f);
    f.connect(g);
    g.connect(AU.sfxBus);
    sr.start();
  } else if (kind === 'nitroOut') {
    tone(523, 0.22, 0.07, 0, 'square', 262);
    tone(262, 0.3, 0.08, 0, 'triangle', 131);
  } else if (kind === 'win') {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, i === 3 ? 0.5 : 0.13, 0.08, i * 0.12));
    [392, 494, 587, 784].forEach((f, i) => tone(f, i === 3 ? 0.55 : 0.14, 0.1, i * 0.12, 'triangle'));
  } else if (kind === 'lose') {
    [523, 415, 349, 262].forEach((f, i) => tone(f, i === 3 ? 0.45 : 0.17, 0.08, i * 0.17));
    [262, 208, 175, 131].forEach((f, i) => tone(f, i === 3 ? 0.5 : 0.18, 0.1, i * 0.17, 'triangle'));
  }
}

// ================= Lógica =================
// Tipos de impacto por objeto (define a dificuldade de cada obstáculo):
// heavy = batida forte (volta ao início do trecho, 20% da velocidade) · medium = perde metade da velocidade e é empurrado para a pista · light = perde 25%
export function init() {
  ST.screechF = null;
  ST.screechG = null;
  ST.vacG = null;
  ST.vacF = null;
  ST.scrO = null;
  ST.echoIn = null;
  ST.noiseBuf = null;
  ST.engA = null;
  ST.engB = null;
  ST.engS = null;
  ST.engMix = null;
  ST.engLP = null;
  ST.ac = null;
  ST.eng = null;
  ST.engGain = null;
  ST.master = null;
  ST.musicBus = null;
  ST.duckGain = null;
  ST.sfxBus = null;
  ST.musicAB = null;
  ST.musicBuf = null;
  ST.musicOff = 0;
  ST.musicSrc = null;
  ST.musicWant = false;
  ST.duckNow = 1;
  fetch(MUSIC.src).then(r => r.ok ? r.arrayBuffer() : null).then(ab => {
    ST.musicAB = ab;
    prepMusic();
  }).catch(() => {});
  ST.crowdG = null;
  ST.crowdBands = [];
  ST.crowdT = 0;
  ST.crowdSwell = 0;
  ST.crowdSmp = null;
  ST.lastGear = 0;
}
