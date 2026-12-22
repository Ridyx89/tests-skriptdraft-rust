// Affichage : modes de performance et mode focus (document seul).
import { getSettings, onSettings, updateSettings } from '../settings.js';
import { PERF_KEYS, presetFor } from '../perf.js';
import { h } from '../modal.js';
import { icon } from '../toolbar.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Écrit dans les réglages les valeurs du mode de performance choisi (sauf « Personnalisé »). */
export async function applyPerfMode() {
  const s = getSettings();
  if (s.perfMode === 'custom') return;
  const preset = presetFor(s.perfMode);
  if (!preset) return;
  const patch = {};
  for (const k of PERF_KEYS) if (!same(s[k], preset[k])) patch[k] = preset[k];
  if (Object.keys(patch).length) await updateSettings(patch);
}

export function initDisplay() {
  const exit = h('button', { class: 'zen-exit', type: 'button', title: 'Quitter le mode focus', 'aria-label': 'Quitter le mode focus' }, icon('Minimize2'));
  exit.onclick = () => updateSettings({ zen: false });
  document.body.append(exit);
  let last = getSettings().perfMode;
  onSettings((s) => {
    if (s.perfMode !== last) {
      last = s.perfMode;
      applyPerfMode();
    }
  });
  window.addEventListener('seyes:zen-toggle', () => updateSettings({ zen: !getSettings().zen }));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && getSettings().zen && !document.querySelector('.modal-overlay')) updateSettings({ zen: false });
  });
}
