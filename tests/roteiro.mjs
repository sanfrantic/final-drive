// Roteiro determinístico: o laço do jogo é chamado à mão (60 passos por segundo), Math.random é fixo e as teclas
// são eventos sintéticos. Passa por corrida única (com paradas dos oponentes), Oito à noite com chegada e resultado,
// treino livre, pista de testes com box do jogador e a campanha guardada. Grava hashes dos quadros e números do estado.
// Serve para refatorações: o jogo tem que continuar igual quadro a quadro.
//   node tests/roteiro.mjs <pasta do projeto> > a.json      (uma vez com a versão antiga, outra com a nova)
//   node tests/roteiro.mjs --compare a.json b.json
import { createServer } from 'vite';
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
if (process.argv[2] === '--compare') {
  const [a, b] = process.argv.slice(3).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  const d = a.res.map((x, i) => JSON.stringify(x) === JSON.stringify(b.res[i]) ? -1 : i).filter(i => i >= 0);
  for (const i of d.slice(0, 3)) console.log('DIFERENTE', JSON.stringify(a.res[i]), '\n          ', JSON.stringify(b.res[i]));
  console.log(a.res.length + ' pontos comparados, ' + d.length + ' diferentes' + (a.res.length !== b.res.length ? ' (tamanhos diferentes!)' : ''));
  console.log('erros no console:', a.errs.length + b.errs.length);
  process.exit(d.length || a.res.length !== b.res.length || a.errs.length || b.errs.length ? 1 : 0);
}
const root = path.resolve(process.argv[2] || '.'), port = +process.argv[3] || 5301;
const server = await createServer({ root, server: { port, strictPort: true }, logLevel: 'error', configFile: false, publicDir: root + '/public' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(() => { let s = 12345; Math.random = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; }; window.requestAnimationFrame = () => 0; });
await page.goto(`http://localhost:${port}/?abertura=0`); await page.waitForTimeout(2500);
const res = await page.evaluate(async () => {
  const { ST } = await import('/src/core/state.ts');
  const { frame } = await import('/src/game/loop.ts');
  const { rc } = await import('/src/race/rules.ts');
  const { startGp } = await import('/src/race/ai.ts');
  const { applyTOD } = await import('/src/render/palette.ts');
  const out = [];
  let now = 1000; ST.last = now; ST.acc = 0;
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code }));
  const hash = () => { const a = ST.ctx.getImageData(0, 0, ST.W, ST.H).data; let h = 0; for (let i = 0; i < a.length; i += 3) h = (Math.imul(h, 31) + a[i]) | 0; return h; };
  const state = () => ({ st: ST.state, pos: +ST.pos.toFixed(2), x: +ST.playerX.toFixed(4), v: +ST.speed.toFixed(2), fuel: +ST.fuel.toFixed(4), tire: +ST.tire.toFixed(4), cars: ST.cars.map(c => +c.z.toFixed(1) + '/' + c.offset.toFixed(3)).join(' '), gp: ST.gp && [ST.gp.place, Math.round(ST.gp.prog), ST.gp.lapsDone] });
  const run = (n, label, every = 30, script = null) => { for (let i = 0; i < n; i++) { if (script) script(i); now += 1000 / 60; frame(now); if (i % every === every - 1) out.push([label + i, hash(), state()]); } };
  // 1. corrida única no Nuuvem, 8 oponentes, combustível e pneus acelerados para forçar paradas
  rc.track = 'nuuvem'; rc.opp = 8; rc.laps = 2; rc.fuelMul = 4; rc.tireMul = 4; rc.diff = 'dificil'; rc.elastic = 'forte';
  startGp(); run(240, 'intro');
  key('ArrowUp', true);
  run(60 * 90, 'gp', 60, i => { const ph = i % 600; key('ArrowRight', ph > 120 && ph < 160); key('ArrowLeft', ph > 380 && ph < 410); key('ShiftLeft', ph > 200 && ph < 260); });
  key('ArrowUp', false); key('ArrowRight', false); key('ArrowLeft', false); key('ShiftLeft', false);
  // 2. Oito à noite, 5 oponentes
  applyTOD('night');
  rc.track = 'oito'; rc.opp = 5; rc.laps = 1; rc.fuelMul = 1; rc.tireMul = 1;
  startGp(); run(240, 'intro8'); key('ArrowUp', true);
  run(60 * 20, 'oito', 60, i => { key('ArrowLeft', i % 500 > 300 && i % 500 < 330); });
  // pula para perto do fim da corrida para ver chegada, câmera fixa e resultado
  { const L = ST.trackLength; const d = rc.laps * L - 1500 - ST.gp.prog; ST.gp.prog += d; ST.pos = (ST.pos + d) % L; ST.gp.lastPos = ST.pos; }
  run(60 * 14, 'chegada', 30);
  key('ArrowUp', false);
  // 3. treino livre ao entardecer
  applyTOD('dusk'); rc.track = 'nuuvem'; startGp(true); key('ArrowUp', true);
  run(60 * 30, 'treino', 60);
  key('ArrowUp', false);
  // 4. pista de testes: tráfego, box do jogador (tecla B) e volta à pista
  const scr = await import('/src/ui/screens.ts');
  applyTOD('day'); scr.startTest(); key('ArrowUp', true);
  run(60 * 20, 'teste', 60);
  key('KeyB', true); key('KeyB', false);
  run(60 * 3, 'boxsec', 30);
  const pit = await import('/src/game/pit.ts');
  ST.fuel = 0.3; ST.tire = 0.2; pit.startPit();
  run(60 * 12, 'box', 20);
  key('ArrowUp', false);
  // 5. campanha antiga (guardada no código)
  scr.setMode('race'); key('ArrowUp', true); run(60 * 25, 'campanha', 60); key('ArrowUp', false);
  return out;
});
console.log(JSON.stringify({ errs, res }));
await browser.close(); await server.close();
