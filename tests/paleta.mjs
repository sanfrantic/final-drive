import { createServer } from '../node_modules/vite/dist/node/index.js';
import { chromium } from '../node_modules/playwright/index.mjs';
const root = new URL('..', import.meta.url).pathname, port = 5415;
const server = await createServer({ root, server: { port, strictPort: true }, logLevel: 'error', configFile: false, publicDir: root + '/public' });
await server.listen();
const browser = await chromium.launch(); const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await page.goto(`http://localhost:${port}/?abertura=0`); await page.waitForTimeout(2500);
console.log(await page.evaluate(async () => {
  const { ST } = await import('/src/core/state.ts');
  const S = await import('/src/render/sprites.ts'); const pal = await import('/src/render/palette.ts'); const I = await import('/src/render/indexed.ts');
  const flat = (bank) => { const m = {}; const walk = (o, p) => { if (o instanceof HTMLCanvasElement) m[p] = o; else if (Array.isArray(o)) o.forEach((x, i) => walk(x, p + '.' + i)); }; for (const k in bank) walk(bank[k], k); return m; };
  const data = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const out = [];
  const cases = [['day', 0, 0], ['dusk', 0.3, 1], ['night', 1, 0]];
  const mix = (a, b, u) => { const o = {}; for (const k in ST.P_DAY) o[k] = pal.mixHex(ST.PAL[a][k], ST.PAL[b][k], u); return o; };
  const list = [...cases.map(([m, d, w]) => [m, ST.PAL[m], d, w]), ['day→dusk 0.4', mix('day', 'dusk', 0.4), 0.12, 0.4], ['dusk→night 0.7', mix('dusk', 'night', 0.7), 0.79, 0.3]];
  for (const [name, P, d, w] of list) {
    const t0 = performance.now(); pal.setPalette(P, d, w); const ms = performance.now() - t0;
    const A = flat(S.IMG);
    const ref = {}; const g = S.spriteStages(ref); while (!g.next().done);
    const B = flat(ref);
    let bad = 0, badPx = 0, total = 0; const ex = [];
    for (const k in B) { if (!A[k]) { ex.push('falta ' + k); continue; } if (k.startsWith('crowdMip')) continue; const a = data(A[k]), b = data(B[k]); let n = 0, mx = 0; for (let i = 0; i < a.length; i++) { const dd = Math.abs(a[i] - b[i]); if (dd > 0) n++; if (dd > mx) mx = dd; } total++; if (n) { bad++; badPx += n; if (ex.length < 6) ex.push(k + ":" + n + " max " + mx); } }
    out.push({ name, ms: ms.toFixed(2), comparados: total, diferentes: bad, badPx, ex });
  }
  let t = performance.now(); for (let i = 0; i < 20; i++) pal.setPalette(ST.PAL.night, 1, 0); const per = (performance.now() - t) / 20;
  t = performance.now(); for (let i = 0; i < 20; i++) I.recolorSprites(); const rec = (performance.now() - t) / 20;
  return JSON.stringify({ stats: I.idxStats(), out, setPalette_ms: per.toFixed(2), recolor_ms: rec.toFixed(2) }, null, 1);
}));
await browser.close(); await server.close();
