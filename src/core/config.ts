// Configuração geral: parâmetros da URL, constantes de velocidade/câmera e física padrão.
import type { Physics } from "./types";
import { ST } from "./state";

// ================= Configuração =================
export const params = new URLSearchParams(location.search);
export const STEP = 1 / 60;
export const SEG = 200;
export const LANES = 3;
export const ROAD_W = 1100;
export const CAM_H = 1000;
export const DRAW_DIST = 260;
export const CENTRIFUGAL = 0.3;
export const KMH_BASE = 290;
export function recalcConsts() {
  ST.CAM_DEPTH = 1 / Math.tan(ST.FOV / 2 * Math.PI / 180);
  ST.PLAYER_Z = CAM_H * ST.CAM_DEPTH;
  ST.MAX_SPEED = ST.BASE_SPEED * ST.speedScale;
  ST.ACCEL = ST.MAX_SPEED / 5;
  ST.BRAKE = -ST.MAX_SPEED;
  ST.DECEL = -ST.MAX_SPEED / 5;
  ST.OFF_DECEL = -ST.MAX_SPEED / 2;
  ST.OFF_LIMIT = ST.MAX_SPEED / 4;
  ST.ACCEL_NEW = ST.MAX_SPEED / 3.5;
  ST.BRAKE_NEW = -ST.MAX_SPEED / 1.3;
  ST.LIFT_NEW = -ST.MAX_SPEED / 9;
}
export const CAR_WORLD = 333;
// Física nova: volante analógico com rampa; centrífuga cresce com o quadrado da velocidade;
// aliviar ou frear dá aderência extra (estilo Top Gear).
export const PHYS_DEF: Physics = {
  resp: 16,
  auth: 2,
  fall: 0.1,
  out: 0.5,
  grip: 0.6,
  wallDrag: 0.25,
  nTop: 1.45,
  nAcc: 0.33,
  nDur: 4,
  nRech: 10,
  nWait: 2,
  nMin: 0.3,
  vac: 0.08, // vácuo: +8% na velocidade máxima (também com nitro) bem atrás de outro carro
  vacLen: 14, // alcance do vácuo em segmentos (~0,2 s na velocidade máxima)
  nDelay: 2, // espera depois de soltar o nitro até a recarga começar (impede recarregar entre toques)
  nDecay: 0.05,
  slipTh: 0.8,
  sparkF: 1,
  susp: 1,
  yaw: 1,
  fuelDur: 300,
  fuelLift: 0.05,
  pitLim: 120,
  tireDur: 300,
  tireSlip: 1.25,
  tireLoss: 0.25,
  tireT: 2.4
};
export function init() {
  ST.cfg = {
    music: true,
    fuelOn: true,
    tireOn: true,
    fuelEmpty: 'limp',
    stack: true,
    tireFx: true,
    posts: true,
    vibe: true,
    res: '320x180',
    color: 'snes',
    model: 'new',
    scale: 'auto',
    fog: false,
    autoGas: true,
    sound: true,
    debug: params.get('debug') === '1'
  };
  ST.BASE_SPEED = SEG / STEP;
  ST.speedScale = 1.15;
  ST.FOV = 110;
  // 100% = 290 km/h no velocímetro
  // Sensação de velocidade (ajustável em Ajustes): velocidade real, campo de visão, tamanho das faixas
  ST.RUMBLE = 2;
  recalcConsts();
  ST.PLAYER_W = CAR_WORLD / ROAD_W;
  ST.phys = Object.assign({}, PHYS_DEF);
}
