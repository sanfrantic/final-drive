// Escolha do idioma: aplica os textos das telas HTML (atributos data-i18n) e refaz os sprites com texto (pórticos).
import { I18N, LANGS, LANG_NAME, t, type Lang } from "../core/i18n";
import { rebuildSprites } from "../render/indexed";

const KEY = 'finaldrive.lang';
/** Primeiro idioma: o salvo; senão o do navegador (japonês, português; o resto vai para inglês). */
export function initLang() {
  let l: string | null = null;
  try { l = localStorage.getItem(KEY); } catch (_) {}
  if (!l || !LANGS.includes(l as Lang)) {
    const nav = (navigator.language || 'pt').toLowerCase();
    l = nav.startsWith('ja') ? 'ja' : nav.startsWith('pt') ? 'pt' : 'en';
  }
  I18N.lang = l as Lang;
  applyHtml();
}
export function setLang(l: Lang) {
  if (l === I18N.lang) return;
  I18N.lang = l;
  try { localStorage.setItem(KEY, l); } catch (_) {}
  applyHtml();
  // pórticos de largada, chegada e checkpoint têm texto: refaz a captura dos sprites
  rebuildSprites();
}
/** Troca os textos marcados no HTML e atualiza os seletores de idioma. */
export function applyHtml() {
  document.documentElement.lang = I18N.lang === 'ja' ? 'ja' : I18N.lang === 'en' ? 'en' : 'pt-BR';
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n!); });
  document.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh!); });
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria!)));
  document.querySelectorAll<HTMLButtonElement>('.langBtn').forEach(b => {
    const on = b.dataset.lang === I18N.lang;
    b.classList.toggle('sec', !on);
    b.setAttribute('aria-pressed', String(on));
  });
  const sel = document.getElementById('sLang') as HTMLSelectElement | null;
  if (sel) sel.value = I18N.lang;
}
export function init() {
  // botões do menu principal e seletor em Ajustes
  const box = document.getElementById('mLang');
  if (box) for (const l of LANGS) {
    const b = document.createElement('button');
    b.className = 'langBtn';
    b.dataset.lang = l;
    b.textContent = LANG_NAME[l];
    b.style.cssText = 'margin:0;padding:6px 10px;min-height:0;font-size:12px';
    b.onclick = () => setLang(l);
    box.appendChild(b);
  }
  const sel = document.getElementById('sLang') as HTMLSelectElement | null;
  if (sel) {
    for (const l of LANGS) { const o = document.createElement('option'); o.value = l; o.textContent = LANG_NAME[l]; sel.appendChild(o); }
    sel.onchange = () => setLang(sel.value as Lang);
  }
  applyHtml();
}
