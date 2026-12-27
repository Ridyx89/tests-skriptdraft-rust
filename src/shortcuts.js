import { isBlocked, notice } from './feature-lock.js';
const NAMES = { ' ': 'Espace', arrowup: 'Haut', arrowdown: 'Bas', arrowleft: 'Gauche', arrowright: 'Droite', escape: 'Echap', enter: 'Entrée', tab: 'Tab', backspace: 'Retour', delete: 'Suppr' };

export function eventToCombo(e) {
  const k = e.key;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(k)) return null;
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Maj');
  let name;
  if (/^Digit\d$/.test(e.code)) name = e.code.slice(5);
  else if (/^[a-z]$/i.test(k) && !e.altKey) name = k.toUpperCase();
  else if (/^Key[A-Z]$/.test(e.code)) name = e.code.slice(3);
  else if (/^F\d+$/.test(e.code)) name = e.code;
  else name = NAMES[k.toLowerCase()] || (k.length === 1 ? k.toUpperCase() : k);
  parts.push(name);
  return parts.join('+');
}

export function createShortcuts(defs, getCustom, canRunEditorOnly) {
  const state = { recording: false };
  const comboOf = (d) => {
    const v = getCustom()[d.id];
    return v === undefined || v === null ? d.keys || '' : v;
  };
  const map = () => {
    const m = new Map();
    for (const d of defs) {
      const c = comboOf(d);
      if (c) m.set(c, d);
      if (d.extra && (getCustom()[d.id] == null)) for (const x of d.extra) m.set(x, d);
    }
    return m;
  };
  function onKey(e) {
    if (state.recording) return;
    const combo = eventToCombo(e);
    if (!combo || !combo.includes('+') && !/^F\d+$/.test(combo)) return;
    const d = map().get(combo);
    if (!d) return;
    if (d.editorOnly && !canRunEditorOnly()) return;
    e.preventDefault();
    e.stopPropagation();
    if (isBlocked(`shortcut:${d.id}`)) return notice();
    d.run();
  }
  document.addEventListener('keydown', onKey, true);
  return { state, comboOf, map };
}
