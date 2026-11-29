// Estado compartilhado do jogo. Todas as chaves são declaradas aqui de uma vez para o objeto manter forma fixa (acesso rápido).
// Origem de cada campo: o módulo que faz a primeira atribuição dele (veja os init* em main.ts).
import type {
  Car, Flash, GameMode, GameStateName, GpState, Palette, Particle, PitInfo, PlayerPit, Physics, Profile,
  SecResult, SecStat, Section, SegColor, Segment, Settings, Streak, TimeOfDay, TrackPlan, Transition, ZoneType,
} from "./types";

/** Formato do estado compartilhado. O comentário de cada campo diz qual módulo cuida dele. */
export interface GameState {
  /** core/config */
  ACCEL: number;
  /** core/config */
  ACCEL_NEW: number;
  /** core/config */
  BASE_SPEED: number;
  /** core/config */
  BRAKE: number;
  /** core/config */
  BRAKE_NEW: number;
  /** core/config */
  CAM_DEPTH: number;
  /** race/rules */
  CAR_LEN: number;
  /** render/palette */
  COL: Record<string, SegColor>;
  /** core/config */
  DECEL: number;
  /** core/config */
  FOV: number;
  /** game/world */
  H: number;
  /** core/config */
  LIFT_NEW: number;
  /** core/config */
  MAX_SPEED: number;
  /** core/config */
  OFF_DECEL: number;
  /** core/config */
  OFF_LIMIT: number;
  /** render/palette */
  PAL: Record<string, Palette>;
  /** core/config */
  PLAYER_W: number;
  /** core/config */
  PLAYER_Z: number;
  /** render/palette */
  P_DAY: Palette;
  /** track/build */
  RACE_Z0: number;
  /** core/config */
  RUMBLE: number;
  /** main/boot */
  SHOW_CAMPAIGN: boolean;
  /** track/plan */
  TRACKS: Record<string, TrackPlan>;
  /** game/world */
  W: number;
  /** audio/audio */
  ac: AudioContext | null;
  /** game/loop */
  acc: number;
  /** render/road */
  beamMaxY: number;
  /** modes/testTrack */
  bestLap: number;
  /** game/world */
  brakeOn: boolean;
  /** game/world */
  canvas: HTMLCanvasElement;
  /** game/world */
  cars: Car[];
  /** game/world */
  cd: number;
  /** core/config */
  cfg: Settings;
  /** game/loop */
  colors: number;
  /** audio/audio */
  crowdBands: { b: BiquadFilterNode; g: GainNode; f: number }[];
  /** audio/audio */
  crowdG: GainNode | null;
  /** render/scenery */
  crowdPatSrc: HTMLCanvasElement[][][] | null;
  /** render/scenery */
  crowdPats: (CanvasPattern | null)[][][] | null;
  /** audio/audio */
  crowdSmp: GainNode | null;
  /** audio/audio */
  crowdSwell: number;
  /** audio/audio */
  crowdT: number;
  /** game/world */
  ctx: CanvasRenderingContext2D;
  /** ui/screens */
  curScale: number;
  /** modes/testTrack */
  curSec: number;
  /** render/palette */
  cycDist: number;
  /** render/palette */
  dark: number;
  /** audio/audio */
  duckGain: GainNode | null;
  /** audio/audio */
  duckNow: number;
  /** audio/audio */
  echoIn: GainNode | null;
  /** audio/audio */
  eng: null;
  /** audio/audio */
  engA: OscillatorNode | null;
  /** audio/audio */
  engB: OscillatorNode | null;
  /** audio/audio */
  engGain: GainNode | null;
  /** audio/audio */
  engLP: BiquadFilterNode | null;
  /** audio/audio */
  engMix: GainNode | null;
  /** audio/audio */
  engS: OscillatorNode | null;
  /** modes/testTrack */
  entrySpeed: number;
  /** game/camera */
  finCam: { z: number; y: number; x: number } | null;
  /** game/camera */
  finPend: boolean;
  /** game/world */
  finalTime: number;
  /** track/build */
  finishIdx: number;
  /** track/build */
  finishZ: number;
  /** game/world */
  flash: Flash | null;
  /** game/loop */
  fps: number;
  /** game/loop */
  frameN: number;
  /** game/world */
  fuel: number;
  /** game/world */
  goFlash: number;
  /** race/rules */
  gp: GpState | null;
  /** race/rules */
  gpLine: number[];
  /** track/plan */
  gpMap: number[][] | null;
  /** game/world */
  groundNow: string;
  /** track/build */
  ideal: number;
  /** game/camera */
  introT: number;
  /** game/world */
  items: number;
  /** modes/testTrack */
  lapTime: number;
  /** game/loop */
  last: number;
  /** game/world */
  lastBX: number;
  /** game/world */
  lastBY: number;
  /** game/world */
  lastGas: boolean;
  /** audio/audio */
  lastGear: number;
  /** modes/testTrack */
  lastJump: number;
  /** modes/testTrack */
  lastLap: number;
  /** game/world */
  lastPX: number;
  /** game/world */
  lastPY: number;
  /** game/world */
  lastScrape: number;
  /** track/build */
  loop: boolean;
  /** audio/audio */
  master: GainNode | null;
  /** track/build */
  maxPos: number;
  /** track/plan */
  mmImg: HTMLCanvasElement | null;
  /** track/plan */
  mmXY: number[][] | null;
  /** track/build */
  mode: GameMode;
  /** audio/audio */
  musicAB: ArrayBuffer | null;
  /** audio/audio */
  musicBuf: AudioBuffer | null;
  /** audio/audio */
  musicBus: GainNode | null;
  /** audio/audio */
  musicOff: number;
  /** audio/audio */
  musicSrc: { src: AudioBufferSourceNode; g: GainNode } | null;
  /** audio/audio */
  musicWant: boolean;
  /** audio/audio */
  noiseBuf: AudioBuffer | null;
  /** game/world */
  offroad: boolean;
  /** game/world */
  offs: { sky: number; mtn: number; hill: number };
  /** game/world */
  outF: number;
  /** input/input */
  padPrev: Record<string, boolean>;
  /** game/world */
  parts: Particle[];
  /** game/world */
  pendingPit: number | null;
  /** track/build */
  pendingTunnels: [number, number, string][];
  /** track/build */
  pendingWidths: [number, number, number, number][];
  /** track/build */
  pendingZones: [number, number, ZoneType, number?][];
  /** core/config */
  phys: Physics;
  /** game/world */
  pit: PlayerPit | null;
  /** game/world */
  pitDone: boolean;
  /** track/build */
  pitInfo: PitInfo | null;
  /** game/world */
  pitTap: boolean;
  /** game/world */
  pitchV: number;
  /** game/world */
  playerX: number;
  /** game/world */
  pos: number;
  /** ui/screens */
  prevState: GameStateName;
  /** ui/profile */
  profile: Profile;
  /** game/world */
  raceTime: number;
  /** game/world */
  resultDelay: number;
  /** game/world */
  roll: number;
  /** audio/audio */
  scrO: OscillatorNode[] | null;
  /** game/world */
  scrapeSide: number;
  /** game/world */
  scrapeT: number;
  /** audio/audio */
  screechF: BiquadFilterNode | null;
  /** audio/audio */
  screechG: GainNode | null;
  /** modes/testTrack */
  secRes: SecResult[];
  /** modes/testTrack */
  secStat: SecStat | null;
  /** track/build */
  sections: Section[];
  /** track/build */
  segs: Segment[];
  /** ui/screens */
  settingsOpen: boolean;
  /** demonstração da abertura em andamento (piloto automático no carro do jogador) */
  demo: boolean;
  /** audio/audio */
  sfxBus: GainNode | null;
  /** game/world */
  shake: number;
  /** game/world */
  slip: number;
  /** game/world */
  slipDir: number;
  /** game/world */
  speed: number;
  /** core/config */
  speedScale: number;
  /** track/build */
  stands: number[];
  /** game/world */
  state: GameStateName;
  /** game/world */
  steer: number;
  /** game/world */
  steerDir: number;
  /** game/world */
  streaks: Streak[];
  /** game/world */
  susp: number;
  /** game/world */
  suspV: number;
  /** game/world */
  tGlobal: number;
  /** track/build */
  target: number;
  /** modes/testTrack */
  tele: { steerF: number; maxF: number; outF: number };
  /** game/world */
  testTraffic: number;
  /** game/world */
  tire: number;
  /** render/palette */
  tod: TimeOfDay;
  /** render/palette */
  todStep: number;
  /** input/input */
  touchUsed: boolean;
  /** track/build */
  trackLength: number;
  /** game/camera */
  trans: Transition | null;
  /** race/rules */
  vEnv: number[];
  /** race/rules */
  vStr: number[];
  /** game/world */
  vertK: number;
  /** render/palette */
  warm: number;
  /** game/world */
  yawV: number;
  /** game/world: força do vácuo que o jogador está pegando (0 a 1) */
  draft: number;
  /** audio/audio: chiado de vento do vácuo */
  vacG: GainNode | null;
  vacF: BiquadFilterNode | null;
}

export const ST = {
  ACCEL: undefined, // core/config
  ACCEL_NEW: undefined, // core/config
  BASE_SPEED: undefined, // core/config
  BRAKE: undefined, // core/config
  BRAKE_NEW: undefined, // core/config
  CAM_DEPTH: undefined, // core/config
  CAR_LEN: undefined, // race/rules
  COL: undefined, // render/palette
  DECEL: undefined, // core/config
  FOV: undefined, // core/config
  H: undefined, // game/world
  LIFT_NEW: undefined, // core/config
  MAX_SPEED: undefined, // core/config
  OFF_DECEL: undefined, // core/config
  OFF_LIMIT: undefined, // core/config
  PAL: undefined, // render/palette
  PLAYER_W: undefined, // core/config
  PLAYER_Z: undefined, // core/config
  P_DAY: undefined, // render/palette
  RACE_Z0: undefined, // track/build
  RUMBLE: undefined, // core/config
  SHOW_CAMPAIGN: undefined, // main/boot
  TRACKS: undefined, // track/plan
  W: undefined, // game/world
  ac: undefined, // audio/audio
  acc: undefined, // game/loop
  beamMaxY: undefined, // render/road
  bestLap: undefined, // modes/testTrack
  brakeOn: undefined, // game/world
  canvas: undefined, // game/world
  cars: undefined, // game/world
  cd: undefined, // game/world
  cfg: undefined, // core/config
  colors: undefined, // game/loop
  crowdBands: undefined, // audio/audio
  crowdG: undefined, // audio/audio
  crowdPatSrc: undefined, // render/scenery
  crowdPats: undefined, // render/scenery
  crowdSmp: undefined, // audio/audio
  crowdSwell: undefined, // audio/audio
  crowdT: undefined, // audio/audio
  ctx: undefined, // game/world
  curScale: undefined, // ui/screens
  curSec: undefined, // modes/testTrack
  cycDist: undefined, // render/palette
  dark: undefined, // render/palette
  duckGain: undefined, // audio/audio
  duckNow: undefined, // audio/audio
  echoIn: undefined, // audio/audio
  eng: undefined, // audio/audio
  engA: undefined, // audio/audio
  engB: undefined, // audio/audio
  engGain: undefined, // audio/audio
  engLP: undefined, // audio/audio
  engMix: undefined, // audio/audio
  engS: undefined, // audio/audio
  entrySpeed: undefined, // modes/testTrack
  finCam: undefined, // game/camera
  finPend: undefined, // game/camera
  finalTime: undefined, // game/world
  finishIdx: undefined, // track/build
  finishZ: undefined, // track/build
  flash: undefined, // game/world
  fps: undefined, // game/loop
  frameN: undefined, // game/loop
  fuel: undefined, // game/world
  goFlash: undefined, // game/world
  gp: undefined, // race/rules
  gpLine: undefined, // race/rules
  gpMap: undefined, // track/plan
  groundNow: undefined, // game/world
  ideal: undefined, // track/build
  introT: undefined, // game/camera
  items: undefined, // game/world
  lapTime: undefined, // modes/testTrack
  last: undefined, // game/loop
  lastBX: undefined, // game/world
  lastBY: undefined, // game/world
  lastGas: undefined, // game/world
  lastGear: undefined, // audio/audio
  lastJump: undefined, // modes/testTrack
  lastLap: undefined, // modes/testTrack
  lastPX: undefined, // game/world
  lastPY: undefined, // game/world
  lastScrape: undefined, // game/world
  loop: undefined, // track/build
  master: undefined, // audio/audio
  maxPos: undefined, // track/build
  mmImg: undefined, // track/plan
  mmXY: undefined, // track/plan
  mode: undefined, // track/build
  musicAB: undefined, // audio/audio
  musicBuf: undefined, // audio/audio
  musicBus: undefined, // audio/audio
  musicOff: undefined, // audio/audio
  musicSrc: undefined, // audio/audio
  musicWant: undefined, // audio/audio
  noiseBuf: undefined, // audio/audio
  offroad: undefined, // game/world
  offs: undefined, // game/world
  outF: undefined, // game/world
  padPrev: undefined, // input/input
  parts: undefined, // game/world
  pendingPit: undefined, // game/world
  pendingTunnels: undefined, // track/build
  pendingWidths: undefined, // track/build
  pendingZones: undefined, // track/build
  phys: undefined, // core/config
  pit: undefined, // game/world
  pitDone: undefined, // game/world
  pitInfo: undefined, // track/build
  pitTap: undefined, // game/world
  pitchV: undefined, // game/world
  playerX: undefined, // game/world
  pos: undefined, // game/world
  prevState: undefined, // ui/screens
  profile: undefined, // ui/profile
  raceTime: undefined, // game/world
  resultDelay: undefined, // game/world
  roll: undefined, // game/world
  scrO: undefined, // audio/audio
  scrapeSide: undefined, // game/world
  scrapeT: undefined, // game/world
  screechF: undefined, // audio/audio
  screechG: undefined, // audio/audio
  secRes: undefined, // modes/testTrack
  secStat: undefined, // modes/testTrack
  sections: undefined, // track/build
  segs: undefined, // track/build
  settingsOpen: undefined, // ui/screens
  demo: undefined, // ui/attract
  sfxBus: undefined, // audio/audio
  shake: undefined, // game/world
  slip: undefined, // game/world
  slipDir: undefined, // game/world
  speed: undefined, // game/world
  speedScale: undefined, // core/config
  stands: undefined, // track/build
  state: undefined, // game/world
  steer: undefined, // game/world
  steerDir: undefined, // game/world
  streaks: undefined, // game/world
  susp: undefined, // game/world
  suspV: undefined, // game/world
  tGlobal: undefined, // game/world
  target: undefined, // track/build
  tele: undefined, // modes/testTrack
  testTraffic: undefined, // game/world
  tire: undefined, // game/world
  tod: undefined, // render/palette
  todStep: undefined, // render/palette
  touchUsed: undefined, // input/input
  trackLength: undefined, // track/build
  trans: undefined, // game/camera
  vEnv: undefined, // race/rules
  vStr: undefined, // race/rules
  vertK: undefined, // game/world
  warm: undefined, // render/palette
  yawV: undefined, // game/world
  draft: undefined, // game/world
  vacG: undefined, // audio/audio
  vacF: undefined, // audio/audio
} as unknown as GameState;
