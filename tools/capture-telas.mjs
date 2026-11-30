// Captura todas as telas do jogo em 426x240 (art/telas/1x) e ampliadas 4x sem suavização (art/telas/4x).
// Uso: node tools/capture-telas.mjs   (com as dependências instaladas; não precisa do npm run dev aberto)
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..'), port = 5497;
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const server = await createServer({ root, server: { port, strictPort: true }, logLevel: 'error', configFile: false, define: { __VERSION__: JSON.stringify(pkg.version) }, publicDir: root + '/public' });
await server.listen();
const browser = await chromium.launch(); const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.addInitScript(() => { localStorage.setItem('finaldrive.res', '426x240'); localStorage.setItem('finaldrive.lang', 'pt'); window.requestAnimationFrame = () => 0; Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); });
await page.goto(`http://localhost:${port}/`); await page.waitForTimeout(1500);
const shots = await page.evaluate(async () => {
  const { ST } = await import('/src/core/state.ts'); const { frame } = await import('/src/game/loop.ts');
  const RSm = await import('/src/ui/raceScreens.ts'); const MMm = await import('/src/ui/mainMenu.ts'); const su = await import('/src/ui/setupScreen.ts');
  const ai = await import('/src/race/ai.ts'); const en = await import('/src/modes/endless.ts'); const cam = await import('/src/game/camera.ts');
  const att = await import('/src/ui/attract.ts'); const pit = await import('/src/game/pit.ts'); const inp = await import('/src/input/input.ts');
  const out = []; let now = 1000; ST.last = now; const run = n => { for (let i = 0; i < n; i++) { now += 1000 / 60; frame(now); } };
  const snap = name => {
    const c = document.createElement('canvas'); c.width = ST.W * 4; c.height = ST.H * 4;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(ST.canvas, 0, 0, c.width, c.height);
    out.push([name, ST.canvas.toDataURL(), c.toDataURL()]);
  };
  const key = c => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true }));
  const safe = (name, f) => { try { f(); } catch (e) { out.push([name + '_ERRO', String(e), '']); } };
  // abertura
  safe('01', () => { run(60); snap('01_logo_estudio'); att.ATT.t = 99; run(80); snap('02_titulo_aperte_start'); });
  // menu principal
  safe('03', () => { ST.trans = null; att.ATT.phase = ''; ST.state = 'menu'; MMm.menuOpen(); MMm.MM.tab = 0; MMm.MM.sel[0] = 1; run(60); snap('03_menu_jogar');
    MMm.MM.sel[0] = 0; run(10); snap('04_menu_jogar_campanha_trancada');
    key('KeyE'); run(60); snap('05_menu_opcoes_blocos');
    const names = ['06_opcoes_perfil', '07_opcoes_unidades', '08_opcoes_som', '09_opcoes_graficos', '10_opcoes_recordes'];
    for (let i = 0; i < 5; i++) { MMm.MM.sel[1] = i; key('Enter'); run(50); snap(names[i]); key('Escape'); run(5); }
    key('KeyQ'); run(5);
  });
  // corrida única / time attack
  safe('11', () => { RSm.openGpMenu(); RSm.RS.sel = -1; run(50); snap('11_corrida_unica_circuito');
    RSm.RS.sel = 1; run(10); snap('12_corrida_unica_opcoes');
    RSm.RS.names = true; RSm.RS.nSel = 0; run(40); snap('13_corrida_unica_adversarios'); RSm.RS.names = false;
    RSm.openPrMenu(); RSm.RS.sel = -1; key('ArrowRight'); run(50); snap('14_time_attack'); key('ArrowLeft');
  });
  // acerto
  safe('15', () => { RSm.openGpMenu(); RSm.go(); run(40); snap('15_acerto_downforce');
    su.setupKey('ArrowDown'); run(15); snap('16_acerto_combustivel');
    su.setupKey('ArrowDown'); su.setupKey('ArrowDown'); run(15); snap('17_acerto_cor_principal');
    su.setupKey('ArrowDown'); su.setupKey('ArrowDown'); run(15); snap('18_acerto_pintura');
    su.setupKey('ArrowDown'); su.setupKey('ArrowDown'); run(15); snap('19_acerto_largar');
  });
  // corrida
  safe('20', () => { ST.trans = null; ai.startGp(); run(40); snap('20_corrida_introducao');
    cam.endIntro(); run(70); snap('21_corrida_largada_semaforo');
    inp.keys.gas = true; run(400); snap('22_corrida_hud'); inp.keys.gas = false;
    key('Escape'); run(20); snap('23_pausa'); key('ArrowDown'); key('ArrowDown'); key('Enter'); run(20); snap('24_pausa_som'); key('Escape'); key('Escape'); run(5);
    const gp = ST.gp; gp.finished = true; gp.finTime = 101.23; gp.best = 33.2; RSm.showGpResultsC(); run(40); snap('25_resultado_corrida_unica');
  });
  safe('26', () => { ai.startGp(true); cam.endIntro(); inp.keys.gas = true; run(300); inp.keys.gas = false; snap('26_time_attack_hud');
    pit.startPit(); run(90); snap('27_box_menu_time_attack');
  });
  safe('28', () => { ST.trans = null; en.startEndless(); run(30); snap('28_infinito_introducao'); cam.endIntro(); inp.keys.gas = true; run(400); inp.keys.gas = false; snap('29_infinito_hud');
    ST.state = 'results'; RSm.showEndlessResultsC(12345, 7, 15000, false); run(40); snap('30_resultado_infinito');
    ST.state = 'fuelout'; RSm.showFuelOut(); run(30); snap('31_sem_combustivel');
  });
  return out;
});
for (const d of ['1x', '4x']) fs.mkdirSync(path.join(root, 'art', 'telas', d), { recursive: true });
for (const [n, u1, u4] of shots) {
  if (n.endsWith('_ERRO')) { console.log(n, u1); continue; }
  fs.writeFileSync(path.join(root, 'art', 'telas', '1x', n + '.png'), Buffer.from(u1.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(root, 'art', 'telas', '4x', n + '.png'), Buffer.from(u4.split(',')[1], 'base64'));
}
console.log(shots.length + ' telas em art/telas/1x e art/telas/4x');
await browser.close(); await server.close();
