// Configuração geral: parâmetros da URL, constantes de velocidade/câmera e física padrão.
import type { Physics } from "./types";
import { ST } from "./state";
import { T, TUNING_FILE } from "./tuning";

// ================= Configuração =================
export const params = new URLSearchParams(location.search);
export const STEP = 1 / 60;
export const SEG = 200;
export const LANES = 3;
export const ROAD_W = 1100;
/** Altura da câmera. 800 (era 1000): o mundo aparece 25% maior, na escala do carro de 80x40 (antes 64x32). */
export const CAM_H = 800;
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
/** Física padrão: vem de src/data/tuning.json > fisica (os controles de Ajustes partem daqui). */
export const PHYS_DEF: Physics = { ...TUNING_FILE.fisica } as Physics;
export function init() {
  ST.cfg = {
    music: true,
    fuelOn: true,
    tireOn: true,
    fuelEmpty: 'limp',
    stack: true,
    tireFx: true,
    posts: true,
    groundTex: true,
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
  ST.phys = Object.assign({}, PHYS_DEF, T.fisica) as Physics;
}
