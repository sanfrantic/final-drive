// Tipos do jogo: pista, carros, corrida, planta dos circuitos e configurações.
// Este arquivo só declara formatos; não gera código no build.

// ---------- estados e modos ----------
/** Tela/fase atual do jogo. */
export type GameStateName =
  | 'menu' | 'gpmenu' | 'prmenu' | 'intro' | 'countdown' | 'race' | 'pit'
  | 'paused' | 'finished' | 'fuelout' | 'results' | 'setup'
  /** abertura: logos e tela de título (ui/attract.ts) */
  | 'title';
/** race = campanha antiga (A→B); gp = corrida única e treino livre; test = pista de testes. */
export type GameMode = 'race' | 'gp' | 'test' | 'endless';
/** Horário: fixo (dia, entardecer, noite) ou mudando ao longo da corrida (cycle = dia → entardecer → noite). */
export type TimeOfDay = 'day' | 'dusk' | 'night' | 'cycle' | 'day2dusk' | 'dusk2night' | 'night2day' | 'endless';
/** -1 = esquerda, 1 = direita. */
export type Side = -1 | 1;
export type SideKey = 'L' | 'R';
/** Os dois lados da pista, para percorrer: [chave, sinal]. */
export const SIDES: readonly [SideKey, Side][] = [['L', -1], ['R', 1]];

// ---------- pista ----------
/** sea = praia: areia até um pouco depois da pista e mar mais adiante. */
export type GroundType = 'grass' | 'gravel' | 'water' | 'sea';
/** Cor do chão fora da pista (sem valor = grama). */
export type Biome = 'sand' | 'dirt';
/** plain = muro de concreto sem faixas de patrocínio (modo infinito). */
export type WallStyle = 'rail' | 'wall' | 'rock' | 'plain' | 'canyon' | 'falls' | 'runoff';
export type ZoneType =
  | 'width' | 'tunnel' | 'gravel' | 'water' | 'bridge' | 'highbridge'
  | 'overpass' | 'wall' | 'rock' | 'plain' | 'canyon' | 'falls' | 'canopy';

export interface Vec3 { x: number; y: number; z: number }
/** Ponta de um segmento: posição no mundo, na câmera e na tela (preenchidas a cada quadro). */
export interface SegPoint {
  world: { x?: number; y: number; z: number; w: number };
  /** preenchidos por project() a cada quadro (começam vazios) */
  camera: Vec3;
  screen: { scale: number; x: number; y: number; w: number; wb: number };
}
export interface SegColor {
  road: string | null;
  grass: string;
  rumble: string;
  lane: string | null;
  check?: boolean;
}
/** Definição de um tipo de objeto do cenário (tabela T em render/sprites). */
export interface SpriteDef {
  w: number;
  /** fração da largura que colide (ausente = sem colisão lateral) */
  col?: number;
  noCol?: boolean;
  post?: boolean;
  /** batida nos postes: 'none' desliga a colisão */
  impact?: 'none' | 'light' | 'medium' | 'heavy';
  img?: HTMLCanvasElement;
}
/** Um objeto posto num segmento. */
export interface SpriteInst {
  t: SpriteDef;
  /** posição lateral em larguras da pista (1 = borda) */
  offset: number;
  cx?: number;
  item?: boolean;
  taken?: boolean;
  onRoad?: boolean;
  /** última batida (evita contar a mesma batida várias vezes) */
  hitT?: number;
}
export interface WallPiece { style: WallStyle; k: number }
export interface PitLane { a: number; b: number; walled: boolean; mL: number; mR: number }
export interface StandPiece { side: number; k: number; len: number }
export interface CablePiece { b: number; fa: number; fb: number; hTop: number; hEnd: number; sd: number }
/** Dados do cruzamento da pista em 8 (índices dos segmentos de baixo e de cima). */
export interface CrossInfo { under: number; over: number; dX: number; dZ: number; dXu: number }

export interface Segment {
  index: number;
  lanes: number;
  p1: SegPoint;
  p2: SegPoint;
  curve: number;
  sprites: SpriteInst[];
  cars: Car[];
  color: SegColor;
  /** altura de corte (colinas escondem o que vem atrás) */
  clip: number;
  fog: number;
  /** quadro em que foi projetado pela última vez */
  pf?: number;
  lit?: number;
  litSide?: number;
  tunnel?: boolean;
  tunnelStart?: boolean;
  /** galeria (túnel aberto de um lado): lado aberto, -1 esquerda, 1 direita */
  gallery?: number;
  /** túnel de árvores: copas fechando por cima da pista */
  canopy?: boolean;
  /** encosta afastada da pista (atrás da mureta): 'rock' = pedra com cascata, 'sand' = arenito do cânion */
  cliff?: Partial<Record<SideKey, 'rock' | 'sand'>>;
  /** colunas visíveis da encosta neste quadro (índice em VIS de render/scenery.ts; [esquerda, direita], -1 = sem) */
  cliffVis?: [number, number];
  facade?: string;
  shadow?: boolean;
  /** borda da sombra (penumbra): metade das linhas na cor da sombra */
  shadeEdge?: boolean;
  /** marcas de freada no asfalto (posição lateral do carro que freou, em larguras de pista) */
  skid?: number;
  ground?: Partial<Record<SideKey, GroundType>>;
  wall?: Partial<Record<SideKey, WallPiece>>;
  deep?: number;
  pylon?: boolean;
  cab?: CablePiece[];
  overpass?: boolean;
  overpassBack?: number;
  cross?: CrossInfo;
  /** no segmento antes do viaduto do 8: dados para desenhar os carros passando por cima */
  ovCross?: CrossInfo;
  pit?: PitLane;
  garage?: number;
  garageEnd?: boolean;
  stand?: StandPiece;
  /** cor do chão fora da pista (areia, terra); sem valor = grama */
  biome?: Biome;
}
export interface Section { name: string; start: number; end: number }
export interface PitInfo { entry: number; exit: number; lane: number; fork: number }

// ---------- carros ----------
/** Nitro (jogador e oponentes). wait = espera depois de esgotar; cool = espera depois de cada uso antes de a recarga começar. */
export interface NitroState { tank: number; active: boolean; empty: boolean; wait: number; cool: number }
/** Parada do oponente: in = entrando, stop = parado na vaga, out = saindo. */
export interface AiPit { ph: 'in' | 'stop' | 'out'; wait: number }
/** Tráfego da campanha antiga e da pista de testes. */
export interface TrafficCar {
  z: number;
  offset: number;
  speed: number;
  /** índice da cor */
  ci: number;
  pct: number;
  img?: HTMLCanvasElement;
  ai?: false;
  /** fantasma do treino livre: translúcido e sem colisão */
  ghost?: boolean;
}
/** Oponente da corrida única. */
export interface Rival {
  /** inclinação sentida (gravidade gradual) */
  gs?: number;
  ai: true;
  z: number;
  offset: number;
  speed: number;
  ci: number;
  pct: number;
  img?: HTMLCanvasElement;
  name: string;
  /** ritmo: fração da velocidade máxima */
  pace: number;
  cornerK: number;
  accK: number;
  /** preferência lateral no traçado */
  bias: number;
  /** distância percorrida desde a largada */
  prog: number;
  lapsDone: number;
  lapStart: number;
  best: number;
  last?: number;
  finished: boolean;
  time: number;
  stops: number;
  fuel: number;
  tire: number;
  fuelLap: number;
  fuelAtLap: number;
  pit: AiPit | null;
  /** tempo de reação restante (largada, depois de batidas) */
  react: number;
  dodgeX: number;
  dodgeT: number;
  n: NitroState;
  /** vontade de usar nitro */
  aggr: number;
  /** instante em que passou por cada divisa de setor (índice global: volta × setores + setor) */
  secT: number[];
  /** depois de bater por trás, espera este tempo antes de acelerar de novo */
  bumpT: number;
  /** força do vácuo que está pegando (0 a 1) */
  draft: number;
}
/** Carro que não é o jogador (os dois tipos dividem a mesma lista e os mesmos segmentos). */
export type Car = TrafficCar | Rival;

// ---------- corrida única ----------
export interface RaceConfig {
  laps: number;
  opp: number;
  diff: string;
  elastic: string;
  fuelOn: boolean;
  fuelMul: number;
  tireOn: boolean;
  tireMul: number;
  track: string;
  /** horário da corrida */
  tod: TimeOfDay;
  /** volta lançada de qualificação antes da corrida (false = larga em último) */
  quali: boolean;
}
/** Opções do treino livre. start: 0 = largada, 1 = setor 2, 2 = setor 3. */
export interface PracticeConfig { start: number; ghost: boolean; fuelOn: boolean; tireOn: boolean; nitroLap: boolean }
/** Linha da classificação: c = carro (null para o jogador). */
export interface Standing { c: Rival | null; prog: number; fin: boolean; t?: number; ai: boolean }
export interface GpState {
  prog: number;
  lastPos: number;
  time: number;
  lapsDone: number;
  lapStart: number;
  best: number;
  last: number;
  finished: boolean;
  finTime?: number;
  finishOrder: unknown[];
  stops: number;
  place: number;
  prevPlace: number;
  started: boolean;
  practice: boolean;
  order?: Standing[];
  /** divisas de setor dentro da volta, em distância desde a linha (a primeira é a própria linha, 0) */
  secB: number[];
  /** instante em que o jogador passou por cada divisa (mesmo índice global dos oponentes) */
  secT: number[];
  /** diferenças mostradas na tela por alguns segundos depois de cada divisa; self = contra a própria melhor volta (treino) */
  split: { ahead: SplitInfo | null; behind: SplitInfo | null; self: SplitInfo | null };
  /** tempos acumulados em cada divisa (índice 1..setores) na volta em andamento e na melhor volta */
  curSplits: number[];
  bestSplits: number[] | null;
  /** treino começado no meio da pista: a volta até a linha não vale (não conta tempo nem fantasma) */
  partial: boolean;
  /** volta lançada de qualificação (corrida única): sem oponentes na pista, uma volta só (race/quali.ts) */
  quali?: boolean;
}
/** Diferença de tempo medida numa divisa de setor: g em segundos, t = tempo restante na tela. */
export interface SplitInfo { name: string; g: number; t: number }

// ---------- planta dos circuitos ----------
/** [x, y, raio, altura, raio final opcional] em segmentos. */
export type PlanVertex = [number, number, number, number, number?] | number[];
/** Âncora de trecho: [vértice, deslocamento em segmentos]. */
export type PlanAnchor = [number, number] | number[];
export interface PlanZone {
  type: ZoneType;
  a: PlanAnchor;
  b?: PlanAnchor;
  /** -1 esquerda, 1 direita, 0/ausente os dois */
  side?: number;
  val?: number;
  style?: string;
}
export interface PlanStands { v: number; side: number; before: number; count: number }
export interface TrackPlan {
  name?: string;
  scale: number;
  pts: PlanVertex[];
  hairpin?: number;
  zones: PlanZone[];
  stands?: PlanStands[];
  /** fim de cada setor, em fração da volta (até 3 setores; padrão [1/3, 2/3]). Não aparece na pista. */
  sectors?: number[];
  /** relevo "rampa + platô": a partir de a = [vértice, deslocamento], sobe por 'up' segmentos até a inclinação máxima
   *  'slope' (%), fica plano por 'hold' segmentos e desce por 'down' até a altura que a pista já tinha ali. */
  ramps?: { a: [number, number]; up: number; slope: number; hold: number; down: number }[];
}

// ---------- jogador e efeitos ----------
export interface PlayerPit {
  /** treino livre: escolha no box (null = menu aberto; 'fuel' = só combustível; 'full' = pneus e combustível; 'none' = sair) */
  choice?: 'fuel' | 'full' | 'none' | null;
  menuSel?: number;
  t: number;
  fuel0: number;
  tire0: number;
  T0: number;
  T1: number;
  tiresT: number;
  fillT: number;
  goT: number | null;
  gasHeld: boolean;
  wheel: number;
  /** pneus trocados e combustível acima de zero: já pode sair */
  ready: boolean;
  /** instante em que o carro começa a sair (vale quando goT não é null) */
  leaveT: number;
  exiting: boolean;
}
interface ParticleBase {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** tempo restante e tempo total (s) */
  life: number;
  max: number;
  /** gravidade (px/s²) */
  grav?: number;
}
/** Partículas de efeito em coordenadas de tela: fumaça dos pneus, chama do nitro, grama e faíscas. */
export type Particle =
  | (ParticleBase & { t: 'smoke'; seed: number; g: number })
  | (ParticleBase & { t: 'flame'; g: number })
  | (ParticleBase & { t: 'grass'; grav: number; c: string; sz: number })
  | (ParticleBase & { t: 'spark' });
export interface Streak { a: number; r: number; v: number; len: number }
export interface Flash { txt: string; t: number }
export interface Transition { t: number; dur: number; phase: 'close' | 'open'; onMid: () => void }
export interface SecStat { t: number; vmin: number; xmax: number; off: number; hits: number }
export interface SecResult { last?: SecStat; best?: SecStat }

// ---------- configuração ----------
export interface Settings {
  music: boolean;
  fuelOn: boolean;
  tireOn: boolean;
  fuelEmpty: string;
  stack: boolean;
  tireFx: boolean;
  posts: boolean;
  /** textura leve no chão e no asfalto (render/groundTex.ts) */
  groundTex: boolean;
  vibe: boolean;
  res: string;
  color: string;
  model: 'new' | 'old' | string;
  scale: string;
  fog: boolean;
  autoGas: boolean;
  sound: boolean;
  debug: boolean;
  [extra: string]: unknown;
}
export interface Physics {
  resp: number; auth: number; fall: number; out: number; grip: number; wallDrag: number;
  nTop: number; nAcc: number; nDur: number; nRech: number; nWait: number; nMin: number; nDecay: number; nDelay: number;
  /** vácuo: ganho na velocidade máxima atrás de outro carro (0,08 = +8%) e alcance em segmentos */
  vac: number; vacLen: number;
  /** vácuo: fração do alcance em força total, desalinhamento aceito, rapidez de entrada e saída (por segundo) */
  vacCheio: number; vacLargura: number; vacSubida: number; vacQueda: number;
  slipTh: number; sparkF: number; susp: number; yaw: number;
  fuelDur: number; fuelLift: number; pitLim: number;
  tireDur: number; tireSlip: number; tireLoss: number; tireT: number;
  [extra: string]: number;
}
/** Acerto do carro: cada ajuste de -2 a +2 (0 = padrão). */
export interface CarSetup { down: number; fuel: number; nitro: number }
/** color/color2: índices em CAR_COLORS (cor principal e secundária); setup: acerto do carro. */
/** name/surname: nome e sobrenome do jogador. */
export interface Profile { name: string; surname: string; color: number; color2: number; rivals: string[]; setup: CarSetup }
/** Paleta: nome da cor → '#rrggbb'. */
export type Palette = Record<string, string>;
