import { blocked } from '../feature-lock.js';
import { ai, appInfo, editor, spellPanel, state, toolbar } from './core.js';
import { closeDoc, openPath, saveNow } from './document.js';
import { defs, shortcuts } from './shortcuts-setup.js';
import { flat, refreshLibrary } from './library.js';
import { getSettings, updateSettings } from '../settings.js';
import { openSettings } from '../settings-ui.js';
import { toast } from '../modal.js';
import { listIndentRoom } from '../extensions.js';

export const cycleTheme = () => {
  if (blocked('theme')) return;
  const order = ['light', 'dark', 'amoled'];
  const next = order[(order.indexOf(getSettings().mode) + 1) % order.length];
  updateSettings({ mode: next });
  toast({ light: 'Thème clair', dark: 'Thème sombre', amoled: 'Thème AMOLED' }[next]);
};

export const indentMore = () => {
  if (blocked('indent')) return;
  if ((editor.isActive('taskItem') || editor.isActive('listItem')) && !listIndentRoom(editor.view)) return;
  const c = editor.chain().focus();
  if (editor.isActive('taskItem')) c.sinkListItem('taskItem').run();
  else if (editor.isActive('listItem')) c.sinkListItem('listItem').run();
  else c.indentBlock().run();
};

export const indentLess = () => {
  if (blocked('outdent')) return;
  const c = editor.chain().focus();
  if (editor.isActive('taskItem')) c.liftListItem('taskItem').run();
  else if (editor.isActive('listItem')) c.liftListItem('listItem').run();
  else c.outdentBlock().run();
};

export function openSettingsUI(tab, initialSearch = '') {
  openSettings({
    initialSearch,
    defs,
    shortcuts,
    appInfo,
    initialTab: tab || 'general',
    onAiKeyChange: () => ai.loadModels(),
    onStorageChange: async () => {
      await saveNow();
      closeDoc();
      state.targetDir = null;
      await refreshLibrary();
      const all = [...flat.values()].filter((x) => x.node.type === 'file').map((x) => x.node.path);
      if (all.length) await openPath(all[0]);
    },
  });
}

export function toggleAi() {
  if (!navigator.onLine && !ai.el.classList.contains('show')) return toast('Pas de connexion internet', 'error');
  if (spellPanel && (spellPanel.el.classList.contains('show') || spellPanel.el.classList.contains('closing'))) spellPanel.close(true);
  ai.toggle();
}

export function applyOnline() {
  const on = navigator.onLine;
  toolbar && toolbar.setOnline(on);
  ai && ai.setOnline(on);
}

export function initAppActions() {
  window.addEventListener('online', applyOnline);

  window.addEventListener('offline', applyOnline);
}
