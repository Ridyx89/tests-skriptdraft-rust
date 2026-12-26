// Vue « Plan » : sommaire permanent du chapitre ouvert, dans la barre latérale.
import { editor } from './core.js';
import { h } from '../modal.js';
import { t } from '../i18n.js';

/** Ajoute les onglets « Matières » et « Plan » à la barre latérale. */
export function setupOutline(sidebar, editorHost) {
  const list = h('div', { id: 'outline', style: 'display:none; flex:1; overflow:auto; min-height:0; padding:14px 10px;' });
  const render = () => {
    if (list.style.display === 'none' || !editor) return;
    const items = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name !== 'heading' || !node.textContent.trim()) return;
      const b = h('button', { class: 'side-btn', style: `display:block; width:100%; height:auto; text-align:left; white-space:normal; line-height:1.45; padding:9px 10px 9px ${10 + (node.attrs.level - 1) * 20}px; margin:${node.attrs.level === 1 && items.length ? 18 : 4}px 0 0;`, title: node.textContent }, node.textContent);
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
    for (const el of plan ? [list] : sidebar.querySelectorAll(':scope > .side-title, :scope > .tree-search, :scope > #tree')) {
      el.animate([{ opacity: 0, transform: `translateX(${plan ? 24 : -24}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  };
  const files = h('button', { class: 'side-btn primary', onclick: () => show(false) }, t('Matières'));
  const outline = h('button', { class: 'side-btn', onclick: () => show(true) }, t('Plan'));
  const tabs = h('div', { style: 'display:flex; gap:10px; padding:4px 10px 8px;' }, files, outline);
  sidebar.querySelector(':scope > .side-title').before(tabs, list);

  let timer = 0;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(render, 250);
  }).observe(editorHost, { childList: true, subtree: true, characterData: true });
}
