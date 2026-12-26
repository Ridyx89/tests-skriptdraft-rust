






export const BOOT_STEPS = 5;

const $ = (id) => document.getElementById(id);
const root = $('splash');
const el = { fill: $('sp-fill'), pct: $('sp-pct'), file: $('sp-file'), desc: $('sp-desc'), log: $('sp-log'), err: $('sp-err') };
const TXT = { fr: { ready: 'Prêt', fail: 'Le démarrage a échoué', sub: 'Mon cahier numérique', start: 'Démarrage…' }, en: { ready: 'Ready', fail: 'Startup failed', sub: 'My digital notebook', start: 'Starting…' }, es: { ready: 'Listo', fail: 'Error al iniciar', sub: 'Mi cuaderno digital', start: 'Iniciando…' } };
import { setLang, t as tr } from './i18n.js';

const CREEP_SHARE = 0.85; 
const CREEP_EASE = 0.02; 
const CATCH_UP = 0.18; 

let lang = 'fr';
let total = 1;
let done = 0;
let busy = 0; 
let creep = 0; 
let shown = 0; 
let raf = 0;
let finished = false;
let left = false;


(function applyLastTheme() {
  if (!root) return;
  try {
    const t = JSON.parse(localStorage.getItem('seyes:splash') || 'null');
    if (!t) return;
    if (['light', 'dark', 'amoled'].includes(t.mode)) root.dataset.mode = t.mode;
    if (/^#[0-9a-f]{6}$/i.test(t.accent || '')) root.style.setProperty('--a', t.accent);
    if (/^#[0-9a-f]{6}$/i.test(t.accent2 || '')) root.style.setProperty('--b', t.accent2);
    if (t.lang === 'en' || t.lang === 'es') {
      lang = t.lang;
      setLang(lang);
      const sub = root.querySelector('.sp-sub');
      if (sub) sub.textContent = TXT[lang].sub;
      if (el.file) el.file.textContent = TXT[lang].start;
    }
  } catch (_) {}
})();

const reducedMotion = () => document.documentElement.dataset.anim === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;

function leave() {
  if (!root || left) return;
  left = true;
  root.classList.add('sp-done'); 
  const instant = reducedMotion();
  setTimeout(() => {
    root.classList.add('sp-out');
    setTimeout(() => root.remove(), instant ? 0 : 420);
  }, instant ? 0 : 320);
}

function tick() {
  raf = 0;
  if (!root || left) return;
  const still = reducedMotion();
  const step = 100 / total;
  const creepMax = busy > 0 && !finished ? step * CREEP_SHARE : 0;
  creep = still ? 0 : creep + (creepMax - creep) * CREEP_EASE;
  const goal = finished ? 100 : Math.min(99, (done / total) * 100 + creep);
  if (goal > shown) shown = still ? goal : Math.min(goal, shown + Math.max((goal - shown) * CATCH_UP, 0.05));
  if (el.fill) el.fill.style.width = `${shown.toFixed(2)}%`;
  if (el.pct) el.pct.textContent = `${finished && shown >= 99.95 ? 100 : Math.min(99, Math.floor(shown + 0.5))} %`;
  if (finished && shown >= 99.95) return void leave();
  raf = requestAnimationFrame(tick);
}
const kick = () => {
  if (root && !raf && !left) raf = requestAnimationFrame(tick);
};
const message = (e) => String((e && (e.stack || e.message)) || e || 'erreur inconnue').split('\n').slice(0, 6).join('\n');

export const splash = {
  
  plan(n) {
    total = Math.max(1, n | 0);
    kick();
  },
  
  begin(file, desc = '') {
    if (!root || finished) return;
    busy++;
    el.file.textContent = tr(file);
    el.desc.textContent = desc ? `· ${tr(desc)}` : '';
    kick();
  },
  
  end(file) {
    if (!root || finished) return;
    busy = Math.max(0, busy - 1);
    done = Math.min(total, done + 1);
    creep = 0; 
    if (file) {
      const li = document.createElement('li');
      li.textContent = tr(file);
      el.log.append(li);
      while (el.log.children.length > 4) el.log.firstChild.remove();
    }
    kick();
  },
  fail(file, err) {
    console.error(`[démarrage] ${file}`, err);
    if (!root) return;
    busy = 0;
    root.classList.add('sp-error');
    el.file.textContent = tr(file);
    el.desc.textContent = `· ${TXT[lang].fail}`;
    el.err.textContent = message(err);
  },
  finish() {
    if (!root || finished) return;
    finished = true;
    busy = 0;
    done = total;
    el.file.textContent = TXT[lang].ready;
    el.desc.textContent = '';
    kick();
    
    setTimeout(() => {
      shown = 100;
      if (el.fill) el.fill.style.width = '100%';
      if (el.pct) el.pct.textContent = '100 %';
      leave();
    }, 1600);
  },
};
