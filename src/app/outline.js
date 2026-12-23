// Vue « Plan » : sommaire permanent du chapitre ouvert, dans la barre latérale.
import { editor } from './core.js';
import { h } from '../modal.js';
import { t } from '../i18n.js';

/** Ajoute les onglets « Matières » et « Plan » à la barre latérale. */
export function setupOutline(sidebar, editorHost) {
  const list = h('div', { id: 'outline', style: 'display:none; flex:1; overflow:auto; min-height:0; padding:4px 8px;' });
  const render = () => {
    if (list.style.display === 'none' || !editor) return;
    const items = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name !== 'heading' || !node.textContent.trim()) return;
      const b = h('button', { class: 'side-btn', style: `padding-left:${8 + (node.attrs.level - 1) * 14}px; text-align:left;`, title: node.textContent }, node.textContent);
      b.onclick = () => {
        editor.commands.setTextSelection(pos + 1);
        editor.view.nodeDOM(pos)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      };
      items.push(b);
    });
    list.replaceChildren(...(items.length ? items : [h('p', { class: 'set-note' }, t('Aucun titre dans ce chapitre.'))]));
  };
  const show = (plan) => {
    for (const el of sidebar.querySelectorAll(':scope > .side-title, :scope > .tree-search, :scope > #tree')) el.style.display = plan ? 'none' : '';
    list.style.display = plan ? 'block' : 'none';
    files.classList.toggle('primary', !plan);
    outline.classList.toggle('primary', plan);
    render();
  };
  const files = h('button', { class: 'side-btn primary', onclick: () => show(false) }, t('Matières'));
  const outline = h('button', { class: 'side-btn', onclick: () => show(true) }, t('Plan'));
  const tabs = h('div', { style: 'display:flex; gap:6px; padding:0 8px;' }, files, outline);
  sidebar.querySelector(':scope > .side-title').before(tabs, list);

  let timer = 0;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(render, 250);
  }).observe(editorHost, { childList: true, subtree: true, characterData: true });
}
