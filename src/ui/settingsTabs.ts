// Janela de Ajustes do protótipo em abas. As linhas continuam no index.html (cada controle mantém o seu id);
// aqui elas são distribuídas pelas abas na abertura do jogo. Uma linha nova sem aba cai em "Outros".
import { $ } from "./dom";

const TABS: [string, string, string[]][] = [
  ['geral', 'Geral', ['sLang', 'sUSpeed', 'sUDist', 'sUWeight', 'sTod', 'sAuto', 'sSkipIntro', 'btnTestDbg', 'btnBench']],
  ['graficos', 'Gráficos', ['sRes', 'sColor', 'sScale', 'sHorizon', 'fFov', 'fRumble', 'sFog', 'fPosts', 'fGround', 'fGpu', 'sDebug']],
  ['som', 'Som', ['sSound', 'sMusic', 'vMaster', 'vMusic', 'vCrowd', 'vSfx']],
  ['carro', 'Carro', ['sCarModel', 'sLivery', 'fxStack', 'yaw', 'susp', 'fVibe', 'fxTire', 'slipTh', 'sparkF']],
  ['fisica', 'Física', ['fSpeed', 'pModel', 'pResp', 'pAuth', 'pFall', 'pOut', 'pGrip', 'pWall', 'fPostHit']],
  ['nitro', 'Nitro e vácuo', ['nTop', 'nAcc', 'nDur', 'nRech', 'nDelay', 'nWait', 'nMin', 'nDecay', 'vac', 'vacLen']],
  ['box', 'Combustível e box', ['fuOn', 'fuEmpty', 'fuelDur', 'fuelLift', 'tiOn', 'tireDur', 'tireSlip', 'tireLoss', 'tireT', 'pitLim']],
  ['calib', 'Calibração', []]
];
const KEY = 'finaldrive.setTab';

export function initSettingsTabs() {
  const bar = $('setTabs'), body = $('setBody');
  if (!bar || !body) return;
  const panel = body.parentElement!;
  const pages = new Map<string, HTMLElement>();
  for (const [id, name] of TABS) {
    const pg = document.createElement('div');
    pg.className = 'setPage';
    pg.dataset.tab = id;
    pg.setAttribute('role', 'tabpanel');
    body.appendChild(pg);
    pages.set(id, pg);
    const b = document.createElement('button');
    b.className = 'sec';
    b.type = 'button';
    b.textContent = name;
    b.dataset.tab = id;
    b.setAttribute('role', 'tab');
    b.onclick = () => select(id);
    bar.appendChild(b);
  }
  const rowOf = (id: string) => (document.getElementById(id)?.closest('.row') as HTMLElement | null);
  for (const [tab, , ids] of TABS) for (const id of ids) {
    const r = rowOf(id);
    if (r) pages.get(tab)!.appendChild(r);
  }
  // blocos que não são linhas: dica do nitro, botão de restaurar a física, calibração inteira
  const nitroHint = [...panel.querySelectorAll('p.small')].find(p => /Teclas C ou Shift/.test(p.textContent || ''));
  if (nitroHint) pages.get('nitro')!.prepend(nitroHint);
  const pReset = document.getElementById('pReset');
  if (pReset) pages.get('fisica')!.appendChild(pReset);
  const calib = pages.get('calib')!;
  const tunText = document.getElementById('tunText');
  if (tunText) {
    const intro = tunText.previousElementSibling?.previousElementSibling;
    if (intro && intro.tagName === 'P') calib.appendChild(intro);
    calib.appendChild(document.getElementById('tunStatus')!);
    calib.appendChild(tunText);
    for (const id of ['tunCopy', 'tunApply', 'tunReset']) { const b = document.getElementById(id); if (b) calib.appendChild(b); }
  }
  // o que sobrou solto (linhas novas sem aba) vai para "Outros"; os títulos antigos de seção saem
  const loose = [...panel.querySelectorAll(':scope > .row')] as HTMLElement[];
  if (loose.length) {
    const pg = document.createElement('div');
    pg.className = 'setPage';
    pg.dataset.tab = 'outros';
    body.appendChild(pg);
    pages.set('outros', pg);
    loose.forEach(r => pg.appendChild(r));
    const b = document.createElement('button');
    b.className = 'sec';
    b.type = 'button';
    b.textContent = 'Outros';
    b.dataset.tab = 'outros';
    b.onclick = () => select('outros');
    bar.appendChild(b);
  }
  [...panel.querySelectorAll(':scope > h1')].slice(1).forEach(h => h.remove());
  function select(id: string) {
    for (const [k, pg] of pages) pg.hidden = k !== id;
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String((b as HTMLElement).dataset.tab === id)));
    try { localStorage.setItem(KEY, id); } catch (_) { /* sem armazenamento */ }
  }
  let first = 'geral';
  try { const s = localStorage.getItem(KEY); if (s && pages.has(s)) first = s; } catch (_) { /* sem armazenamento */ }
  select(first);
}
