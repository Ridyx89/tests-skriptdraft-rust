// Blocage des fonctionnalités décidé depuis le panel admin du site (1.5.1).
// Le catalogue (feature-catalog.json) est partagé avec le site : une clé `feat_x-<id>` bloque une fonction,
// les anciennes clés `feat_ai`, `feat_sync`, `feat_audio`, `feat_drawing`, `feat_export` bloquent tout un groupe.
// La dernière liste reçue est gardée pour rester appliquée hors connexion.
import CATALOG from './feature-catalog.json';
import { getLanguage, t, toFrench } from './i18n.js';
import { eventToCombo } from './shortcuts.js';
import { Plugin } from '@tiptap/pm/state';

const STORE = 'skript:locks';
const MESSAGE = 'Fonction bloquée par l’administrateur';
const ALL = CATALOG.categories.flatMap((c) => c.features);
const CONTROLS = 'button,[role=button],[role=menuitem],[role=option],summary,select,input,textarea,.swatch,.accent-sw,.preset-card,.status-switch,.st-click,.tpl-card,.cs-item,.glyph,.chip';
const EVENTS = [...new Set(ALL.flatMap((f) => f.e || []))];
const COMMANDS = [...new Set(ALL.flatMap((f) => (f.c || []).map((c) => c.split('=')[0])))];

const norm = (s) => String(s || '').replace(/’/g, "'").replace(/\s+/g, ' ').trim().replace(/\s*\((Ctrl|Alt|Maj|F11|Échap)[^)]*\)$/, '').replace(/…$/, '').trim();

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || '[]');
    return Array.isArray(v) ? v : [];
  } catch (_) {
    return [];
  }
};

let keys = new Set(read());
let version = 0;
let idx = build();
const listeners = new Set();

function build() {
  const x = {
    lang: getLanguage(), size: 0, exact: new Map(), prefix: [], css: [], fields: new Set(), defs: new Set(), menu: new Set(), cmd: new Map(),
    events: new Set(), api: new Set(), pal: new Set(), palPrefix: [], keys: new Set(), over: [], codes: new Set(), ir: new Set(),
  };
  const active = ALL.filter((f) => !f.fixe && (keys.has(`feat_x-${f.id}`) || (f.g && keys.has(`feat_${f.g}`))));
  // l'ancienne interface simplifiée ne sait pas bloquer : on la ferme dès qu'un blocage existe
  if (keys.size) active.push(...ALL.filter((f) => f.nom.startsWith('Mode simplifié') && !active.includes(f)));
  x.size = active.length;
  for (const f of active) {
    for (let rule of f.u || []) {
      let sel = '';
      const bar = rule.indexOf('|');
      if (bar >= 0) [sel, rule] = [rule.slice(0, bar), rule.slice(bar + 1)];
      let [label, section] = rule.split('@');
      const prefix = label.endsWith('*');
      label = label.replace(/\*$/, '').replace(/^=/, '');
      for (const variant of new Set([norm(label), norm(t(label))])) {
        const r = { sel, section, name: f.nom, label: variant };
        if (prefix) x.prefix.push(r);
        else x.exact.set(variant, [...(x.exact.get(variant) || []), r]);
      }
    }
    for (const s of f.s || []) x.css.push([s, f.nom]);
    for (const l of f.f || []) x.fields.add(norm(l)).add(norm(t(l)));
    for (const d of f.d || []) x.defs.add(d);
    for (const m of f.m || []) x.menu.add(m);
    for (const c of f.c || []) {
      const [name, arg] = c.split('=');
      x.cmd.set(name, [...(x.cmd.get(name) || []), arg ?? null]);
    }
    for (const e of f.e || []) x.events.add(e);
    for (const a of f.a || []) x.api.add(a);
    for (const p of f.p || []) p.endsWith('*') ? x.palPrefix.push(p.slice(0, -1)) : x.pal.add(p);
    for (const k of f.k || []) x.keys.add(k);
    for (const o of f.o || []) {
      const at = o.indexOf('=');
      x.over.push([o.slice(0, at).split('.'), JSON.parse(o.slice(at + 1))]);
    }
    for (const code of f.x || []) x.codes.add(code);
    for (const n of [...(f.ir || []), ...(f.n || [])]) if (!n.includes(':')) x.ir.add(n);
  }
  return x;
}

let lastNotice = 0;
export function notice() {
  if (Date.now() - lastNotice < 900 || !document.body) return;
  lastNotice = Date.now();
  const n = document.createElement('div');
  n.className = 'feat-notice';
  n.setAttribute('role', 'status');
  n.textContent = t(MESSAGE);
  document.body.append(n);
  setTimeout(() => n.remove(), 2600);
}

export const isBlocked = (code) => idx.codes.has(code);
/** Vrai (avec un message) si la fonction est bloquée : `if (blocked('date')) return;` */
export const blocked = (code) => (idx.codes.has(code) ? (notice(), true) : false);
export const isDefBlocked = (id) => idx.defs.has(id);
export const isPalBlocked = (id) => idx.pal.has(id) || idx.palPrefix.some((p) => id.startsWith(p));
export const onLocks = (fn) => listeners.add(fn);

/** Réglages vus par l'application : les fonctions bloquées sont forcées à « désactivé » sans rien écrire. */
let memo = null;
export function overlaySettings(current) {
  if (!idx.over.length) return current;
  if (memo && memo.from === current && memo.version === version) return memo.out;
  const out = structuredClone(current);
  for (const [path, value] of idx.over) {
    let o = out;
    for (const k of path.slice(0, -1)) o = o[k] = o[k] || {};
    o[path[path.length - 1]] = value;
  }
  memo = { from: current, version, out };
  return out;
}

export function guardApi(target) {
  return new Proxy({}, {
    get: (_, k) => {
      const v = target[k];
      if (typeof v !== 'function') return v;
      return (...args) => {
        const code = k === 'syncSend' ? (args[1] ? 'share-send' : 'sync-send') : k === 'syncReceive' ? (args[2] ? 'share-receive' : 'sync-receive') : '';
        if (idx.api.has(k) || idx.codes.has(code)) {
          notice();
          return Promise.reject(new Error(MESSAGE));
        }
        return v.apply(target, args);
      };
    },
  });
}

/** Actions du clavier et de la palette. */
export function guardDefs(defs) {
  for (const d of defs) {
    const run = d.run;
    d.run = (...a) => (idx.defs.has(d.id) ? notice() : run(...a));
  }
}

/** Commandes du menu natif. */
export function guardMenu(commands) {
  for (const key of Object.keys(commands)) {
    const run = commands[key];
    commands[key] = (...a) => (idx.menu.has(key) ? notice() : run(...a));
  }
}

const count = (doc, type) => {
  let n = 0;
  doc.descendants((node) => void (node.type.name === type && n++));
  return n;
};

/** Commandes de l'éditeur (ruban, menus, raccourcis, IA) et raccourcis de saisie (« - », « # », « ** »…). */
export function guardEditor(editor) {
  const raw = editor.commandManager.rawCommands;
  for (const name of COMMANDS) {
    const command = raw[name];
    if (!command) continue;
    raw[name] = (...args) => {
      const rules = idx.cmd.get(name);
      const first = args[0] && typeof args[0] === 'object' ? args[0].level : args[0];
      if (rules && rules.some((arg) => arg === null || String(first) === arg)) {
        notice();
        return () => false;
      }
      return command(...args);
    };
  }
  editor.registerPlugin(new Plugin({
    filterTransaction: (tr, state) => {
      if (!idx.ir.size || !tr.docChanged) return true;
      const rule = Object.values(tr.meta || {}).find((m) => m && m.transform && typeof m.text === 'string');
      if (!rule) return true;
      const forbidden = tr.steps.some((s) => s.mark && idx.ir.has(s.mark.type.name))
        || [...idx.ir].some((type) => state.schema.nodes[type] && count(tr.doc, type) > count(state.doc, type));
      if (!forbidden) return true;
      // on garde le texte tapé, sans la mise en forme automatique
      setTimeout(() => editor.view.dispatch(editor.view.state.tr.insertText(rule.text, rule.from, rule.to)));
      return false;
    },
  }));
}

// ───────────── Écran : griser et intercepter ─────────────
function labelsOf(el) {
  const own = [...el.childNodes].filter((n) => !n.classList || (!n.classList.contains('kbd') && !n.classList.contains('ctx-kbd'))).map((n) => n.textContent).join('');
  const sub = el.querySelector?.('.ctx-label, .cs-label')?.textContent;
  return [el.getAttribute('title'), el.getAttribute('aria-label'), own, sub].filter(Boolean).flatMap((s) => [norm(s), norm(toFrench(s))]);
}

function inSection(el, title) {
  for (let p = el, i = 0; p && i < 4; p = p.parentElement, i++) {
    if (norm(p.previousElementSibling?.textContent) === norm(t(title)) || norm(p.firstElementChild?.textContent) === norm(t(title))) return true;
  }
  return false;
}

function match(el) {
  for (const [sel, name] of idx.css) if (el.matches(sel)) return name;
  if (el.matches('.field, .chk')) {
    const lab = el.querySelector('.field-lab, .chk-txt');
    return lab && idx.fields.has(norm(lab.textContent.replace(/↺/g, ''))) ? lab.textContent : null;
  }
  if (!el.matches(CONTROLS) || el.closest('.ProseMirror')) return null;
  const names = labelsOf(el);
  const fits = (r) => (!r.sel || el.matches(r.sel)) && (!r.section || inSection(el, r.section));
  for (const n of names) {
    const hit = (idx.exact.get(n) || []).find(fits) || idx.prefix.find((r) => n.startsWith(r.label) && fits(r));
    if (hit) return hit.name;
  }
  return null;
}

const lockedAncestor = (node) => {
  for (let el = node instanceof Element ? node : node?.parentElement; el && el !== document.body; el = el.parentElement) if (match(el)) return el;
  return null;
};

const stop = (e, say) => {
  e.preventDefault();
  e.stopImmediatePropagation();
  if (say) notice();
};

for (const type of ['pointerdown', 'mousedown', 'mouseup', 'mouseover', 'mouseenter', 'click', 'dblclick', 'auxclick', 'change', 'input', 'keydown']) {
  window.addEventListener(type, (e) => {
    if (!idx.size) return;
    if (type === 'keydown') {
      const combo = eventToCombo(e);
      if (combo && idx.keys.has(combo)) return stop(e, true);
      if (e.key === 'Tab' || e.key === 'Escape') return;
    }
    if (e.target instanceof Node && lockedAncestor(e.target)) stop(e, type === 'click' || type === 'change' || type === 'keydown');
  }, true);
}
for (const name of EVENTS) window.addEventListener(name, (e) => idx.events.has(name) && stop(e, true), true);
for (const name of ['copy', 'cut']) window.addEventListener(name, (e) => idx.codes.has(name) && stop(e, true), true);

let pending = 0;
function scan() {
  pending = 0;
  const marked = new Set(document.querySelectorAll('[data-feat-locked]'));
  if (idx.size) {
    const extra = idx.css.map(([s]) => s);
    for (const el of document.querySelectorAll([CONTROLS, '.field', '.chk', ...extra].join(','))) {
      if (match(el)) {
        el.setAttribute('data-feat-locked', '');
        marked.delete(el);
      }
    }
  }
  marked.forEach((el) => el.removeAttribute('data-feat-locked'));
}
const schedule = () => (pending ||= requestAnimationFrame(scan));

function rebuild() {
  version++;
  idx = build();
  schedule();
  listeners.forEach((f) => f());
}

export function applyLocks(list) {
  const next = new Set((list || []).filter((k) => typeof k === 'string' && k.startsWith('feat_')));
  const same = next.size === keys.size && [...next].every((k) => keys.has(k));
  if (same && getLanguage() === idx.lang) return;
  keys = next;
  try {
    localStorage.setItem(STORE, JSON.stringify([...keys]));
  } catch (_) {}
  rebuild();
}

/** Au démarrage, au retour de la connexion et de la fenêtre, puis toutes les 2 minutes. */
export function startLockSync(api) {
  let last = 0;
  const refresh = async () => {
    last = Date.now();
    try {
      const r = await api.appStatus();
      if (r && Array.isArray(r.locked_features)) applyLocks(r.locked_features);
    } catch (_) {
      // hors connexion : la dernière liste reste appliquée
    }
  };
  rebuild(); // la langue est connue à ce stade
  new MutationObserver((list) => idx.size && list.some((m) => !m.target.parentElement?.closest('.ProseMirror')) && schedule())
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'class'] });
  window.addEventListener('online', refresh);
  window.addEventListener('focus', () => Date.now() - last > 30000 && refresh());
  setInterval(refresh, 120000);
  refresh();
}

if (import.meta.env?.DEV) window.__featureLock = { applyLocks };
