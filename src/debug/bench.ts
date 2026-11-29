// Medição de desempenho (P124): percorre cada seção da pista de testes com a câmera andando a velocidade constante
// e mede, por quadro, o tempo de JavaScript do desenho (render + menus + transição) e o intervalo real entre quadros.
// Roda duas vezes — canvas em CPU (willReadFrequently) e canvas na placa de vídeo — recarregando a página entre elas
// (o tipo do canvas só é escolhido ao criá-lo) e mostra as duas tabelas lado a lado.
// Abrir: Ajustes (F2) → Geral → "Medir desempenho", ou ?bench=cpu / ?bench=gpu no endereço (uma rodada só).
import { ST } from "../core/state";
import { SEG, params, gpuCanvas } from "../core/config";

type Row = { name: string; js: number; p95: number; max: number; fps: number; worst: number };
type Run = { mode: string; res: string; ua: string; rows: Row[] };
const KEY = 'finaldrive.bench';
const WARM = 0.6, MEASURE = 2.4; // segundos por seção
export const BENCH = { on: false, sec: 0, t: 0, js: [] as number[], dt: [] as number[], rows: [] as Row[], auto: false };

/** começa a rodada desta página (chamado pelo boot quando há ?bench=...) */
export function benchBoot(start: () => void) {
  const b = params.get('bench');
  if (!b) return;
  BENCH.auto = !!sessionStorage.getItem(KEY);
  setTimeout(() => {
    start();
    ST.cfg.debug = false; // o contador de cores lê a tela inteira e atrapalharia a medição
    BENCH.on = true;
    BENCH.sec = 0;
    BENCH.t = 0;
    BENCH.rows = [];
  }, 600);
}
/** as duas rodadas em sequência (botão dos Ajustes) */
export function benchBoth() {
  sessionStorage.setItem(KEY, JSON.stringify([]));
  go('cpu');
}
function go(mode: string) {
  const u = new URL(location.href);
  u.searchParams.set('abertura', '0');
  u.searchParams.set('bench', mode);
  u.searchParams.set('gpu', mode === 'gpu' ? '1' : '0');
  location.href = u.toString();
}
const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))] || 0; };
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

/** antes da simulação: põe a câmera no trecho da seção atual (sem física, sem colisão) */
export function benchStep(dt: number) {
  const s = ST.sections[BENCH.sec];
  if (!s) return;
  BENCH.t += dt;
  const len = Math.max(1, s.end - s.start - 10) * SEG, v = ST.MAX_SPEED * 0.75;
  ST.pos = s.start * SEG + ((BENCH.t * v) % len);
  ST.speed = v;
  ST.playerX = 0;
}
/** depois do desenho: guarda os tempos e passa para a próxima seção */
export function benchRecord(jsMs: number, dt: number) {
  if (BENCH.t < WARM) return;
  BENCH.js.push(jsMs);
  BENCH.dt.push(dt * 1000);
  if (BENCH.t < WARM + MEASURE) return;
  const s = ST.sections[BENCH.sec];
  BENCH.rows.push({ name: s.name, js: avg(BENCH.js), p95: pct(BENCH.js, 0.95), max: Math.max(...BENCH.js), fps: 1000 / avg(BENCH.dt), worst: Math.max(...BENCH.dt) });
  BENCH.js = [];
  BENCH.dt = [];
  BENCH.t = 0;
  BENCH.sec++;
  if (BENCH.sec >= ST.sections.length) finish();
}
function finish() {
  BENCH.on = false;
  ST.state = 'paused';
  const run: Run = { mode: gpuCanvas() ? 'GPU' : 'CPU', res: ST.W + 'x' + ST.H, ua: navigator.userAgent, rows: BENCH.rows };
  (window as unknown as { __bench: Run }).__bench = run;
  let runs: Run[] = [];
  try { runs = JSON.parse(sessionStorage.getItem(KEY) || 'null') || []; } catch (_) { runs = []; }
  if (BENCH.auto) {
    runs.push(run);
    sessionStorage.setItem(KEY, JSON.stringify(runs));
    if (runs.length < 2) { go('gpu'); return; }
    sessionStorage.removeItem(KEY);
  } else runs = [run];
  show(runs);
}
const f1 = (n: number) => n.toFixed(1).padStart(5);
function table(runs: Run[]) {
  const head = 'SEÇÃO'.padEnd(16) + runs.map(r => ` | ${r.mode}: js média  p95   pior  fps  pior quadro`).join('');
  const lines = [`Final Drive ${__VERSION__} · ${runs[0].res} · ${new Date().toLocaleString()}`, runs[0].ua, '', head];
  runs[0].rows.forEach((row, i) => {
    lines.push(row.name.slice(0, 15).padEnd(16) + runs.map(r => { const q = r.rows[i]; return q ? ` |      ${f1(q.js)} ${f1(q.p95)} ${f1(q.max)} ${f1(q.fps)} ${f1(q.worst)} ms` : ''; }).join(''));
  });
  lines.push('', 'js = tempo de JavaScript do desenho por quadro (ms); fps e pior quadro = intervalo real entre quadros (inclui a placa de vídeo e o vsync).');
  return lines.join('\n');
}
function show(runs: Run[]) {
  const txt = table(runs);
  console.log(txt);
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'fixed', inset: '4% 4%', background: '#12121cee', color: '#e8e8f0', zIndex: '99', padding: '14px', overflow: 'auto', font: '12px monospace', border: '1px solid #8060c0' });
  const pre = document.createElement('pre');
  pre.textContent = txt;
  const copy = document.createElement('button'), close = document.createElement('button');
  copy.textContent = 'COPIAR';
  close.textContent = 'FECHAR';
  copy.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(txt); copy.textContent = 'COPIADO'; };
  close.onclick = () => { box.remove(); const u = new URL(location.href); u.searchParams.delete('bench'); u.searchParams.delete('gpu'); location.href = u.toString(); };
  box.append(copy, ' ', close, pre);
  document.body.appendChild(box);
}
