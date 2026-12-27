import { guardMenu } from '../feature-lock.js';
import { api, editor, state } from './core.js';
import { exportMd, exportPdf, exportTxt, exportWord, openFile, printDoc, saveCopy } from './import-export.js';
import { flat } from './library.js';
import { newChapter, toggleSidebar } from './library-actions.js';
import { openPath, saveNow } from './document.js';

export let commands;

export 





function selectAllSmart() {
  const a = document.activeElement;
  const field = a && a.closest ? a.closest('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]') : null;
  if (field) {
    if (field.classList.contains('ProseMirror') && editor) return void editor.commands.selectAll();
    if (/^(INPUT|TEXTAREA)$/.test(field.tagName)) return field.select();
    document.execCommand('selectAll');
    return;
  }
  if (document.querySelector('.modal-overlay')) return;
  if (editor && state.path) editor.chain().focus().selectAll().run();
}

export function initCommands() {


  commands = {
    'new-chapter': () => newChapter(),
    open: () => openFile(),
    save: () => saveNow(true),
    'save-as': () => saveCopy(),
    'export-pdf': () => exportPdf(),
    'export-docx': () => exportWord(),
    'export-md': () => exportMd(),
    'export-txt': () => exportTxt(),
    print: () => printDoc(),
    'toggle-sidebar': () => toggleSidebar(),
    'before-close': async () => {
      await saveNow();
      api.closeReady();
    },
  };

  commands['select-all'] = selectAllSmart;
  guardMenu(commands);

  document.addEventListener(
    'keydown',
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'a') return;
      const a = document.activeElement;
      if (a && a.closest && a.closest('input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"]')) return;
      e.preventDefault();
      selectAllSmart();
    },
    true
  );

  api.onMenu((cmd) => commands[cmd] && commands[cmd]());

  api.onOpenPath((p) => openPath(p, { external: !flat.has(p) }));

  window.addEventListener('beforeunload', () => {
    if (state.dirty) saveNow();
  });
}
