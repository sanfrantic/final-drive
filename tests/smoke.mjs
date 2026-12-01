// Teste de fumaça: abre o jogo já compilado (npm run build), passa pelos modos principais e falha se houver erro no console.
// Uso: npm run build && npm test   (precisa do Playwright: npm i -D playwright && npx playwright install chromium)
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4174, strictPort: true } });
const url = 'http://localhost:4174/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const wait = ms => page.waitForTimeout(ms);
const st = () => page.evaluate(() => window.__game.st);
const check = (cond, msg) => { if (!cond) { console.error('FALHOU:', msg); process.exitCode = 1; } else console.log('ok -', msg); };

await page.goto(url); await wait(600);
// abertura: logo → título (APERTE START) → menu principal
check(await st() === 'title', 'abertura começa nos logos');
await page.keyboard.press('Enter'); await wait(200);
check(await page.evaluate(() => window.__game.attract) === 'title', 'tecla pula o logo');
await page.keyboard.press('Enter'); await wait(900);
check(await st() === 'menu', 'APERTE START leva ao menu principal');
// idiomas: inglês e japonês (textos em HTML) e de volta ao português
await page.evaluate(() => window.__game.setLang('en')); await wait(400);
check(await page.evaluate(() => document.documentElement.lang) === 'en', 'idioma inglês aplica nos menus');
await page.evaluate(() => window.__game.setLang('ja')); await wait(400);
check(await page.evaluate(() => document.documentElement.lang) === 'ja', 'idioma japonês aplica nos menus');
await page.evaluate(() => window.__game.setLang('pt')); await wait(400);
check(await page.evaluate(() => document.documentElement.lang) === 'pt-BR', 'volta ao português');
// OPÇÕES > CONTROLES: troca a 1ª tecla de acelerar por J, confere que J acelera e restaura o padrão
await page.keyboard.press('KeyE'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await wait(100);
await page.keyboard.press('Enter'); await page.keyboard.press('KeyJ'); await wait(50);
await page.keyboard.down('KeyJ'); await wait(50);
const gasJ = await page.evaluate(() => window.__game.binds.kb.gas[0] === 'KeyJ' && !!window.__game.keys.gas);
await page.keyboard.up('KeyJ');
for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter'); await wait(50);
check(gasJ && await page.evaluate(() => window.__game.binds.kb.gas[0] === 'ArrowUp'), 'CONTROLES: remapear acelerar e restaurar o padrão');
await page.keyboard.press('Escape'); await page.keyboard.press('KeyQ'); await wait(100);
await page.keyboard.press('Enter'); await wait(200);
check(await st() === 'gpmenu', 'Enter abre a corrida única (canvas)');
await page.keyboard.press('Escape'); await wait(100);
check(await st() === 'menu', 'Esc volta da corrida única ao menu');
// treino livre: fecha uma volta
await page.evaluate(() => window.__game.menuGo('practice')); await wait(100);
for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter'); await wait(200);
check(await st() === 'setup', 'treino abre a tela de acerto');
await page.keyboard.press('ArrowRight'); await wait(50);
check(await page.evaluate(() => JSON.parse(localStorage.getItem('finaldrive.profile')).setup.down) === 1, 'acerto muda e fica salvo');
await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await wait(2700);
check(await st() === 'intro' || await st() === 'countdown' || await st() === 'race', 'acerto sai para a pista com a passagem do carro');
await page.evaluate(() => { const g = window.__game, L = g.trackLength; g.keys.gas = true; g.gp.prog = L - 60 * 200; g.posv = ((L - 60 * 200 - g.PLAYER_Z_()) % L + L) % L; g.gp.lastPos = g.posv; });
await wait(5000);
check(await page.evaluate(() => window.__game.gp.lapsDone) >= 1, 'treino livre conta voltas');
await page.keyboard.press('Escape'); await wait(100);
check(await page.evaluate(() => window.__game.dlg) === 'pause' && await st() === 'paused', 'Esc abre a pausa no canvas');
check(await page.evaluate(() => window.__game.pauseFrozen), 'pausa reaproveita o fundo guardado');
await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await wait(200);
check(await st() === 'menu', 'pausa > MENU volta ao menu');
// corrida única no Oito
await page.evaluate(() => { window.__uiMenu = window.__game.uiCols.ui; }); // cores da interface no menu
await page.evaluate(() => { window.__game.menuGo('gp'); window.__game.raceSet('oito', 5); window.__game.raceGo(); }); await wait(100);
await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await wait(2500);
await page.keyboard.press('Enter'); await wait(3800);
check(await st() === 'race', 'corrida única no Oito larga');
check(await page.evaluate(() => window.__game.cars.length) === 5, 'cinco oponentes no grid');
check(/^oito:/.test(await page.evaluate(() => window.__game.ambient)), 'Oito usa o ambiente próprio');
check(await page.evaluate(() => { const [w, r, ui] = window.__game.curbs.split(' '); return r !== ui && ui === '#d83838'; }), 'zebras do Oito mudam, o vermelho da interface não');
check(await page.evaluate(() => { const c = window.__game.uiCols; return c.ui !== c.game && c.ui === window.__uiMenu; }), 'interface com cores fixas no Oito ao entardecer');
await page.keyboard.press('Escape'); await wait(100); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await wait(200);
// qualificação: volta lançada, grid e largada
await page.evaluate(() => { window.__game.menuGo('gp'); window.__game.raceSet('nuuvem', 5, true); window.__game.raceGo(); }); await wait(100);
await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await wait(2500);
check(await page.evaluate(() => !!(window.__game.gp && window.__game.gp.quali)) && await st() === 'race', 'qualificação começa (volta lançada)');
await wait(2600);
await page.evaluate(() => { const g = window.__game, L = g.trackLength; g.keys.gas = true; g.gp.prog = 2 * L - 40 * 200; g.posv = ((L - 40 * 200 - g.PLAYER_Z_()) % L + L) % L; g.gp.lastPos = g.posv; });
await wait(4500);
check(await page.evaluate(() => window.__game.dlg) === 'quali', 'qualificação mostra o grid');
check(await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('finaldrive.records') || '{}'); return !!(r.qLap && r.qLap.nuuvem > 0) && !(r.gpLap && r.gpLap.nuuvem); }), 'volta da qualificação vai para o recorde próprio');
await page.evaluate(() => { window.__game.keys.gas = false; });
await page.keyboard.press('Enter'); await wait(300);
check(await page.evaluate(() => window.__game.cars.length) === 5 && !(await page.evaluate(() => window.__game.gp.quali)), 'larga com o grid da qualificação');
await page.keyboard.press('Escape'); await wait(100); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await wait(200);
// modo infinito
await page.evaluate(() => window.__game.menuGo('endless')); await wait(200); await page.keyboard.press('Enter'); await wait(3800);
check(await st() === 'race', 'modo infinito larga');
check(/^neutral:/.test(await page.evaluate(() => window.__game.ambient)), 'infinito volta ao ambiente neutro');
await page.keyboard.press('Escape'); await wait(100); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await wait(300);
check(await st() === 'menu', 'modo infinito volta ao menu');
// pista de testes
await page.evaluate(() => window.__game.menuGo('test')); await wait(300);
check(await st() === 'race', 'pista de testes abre');
check(errors.length === 0, 'sem erros no console' + (errors.length ? ': ' + errors[0] : ''));
await browser.close(); await server.close();
