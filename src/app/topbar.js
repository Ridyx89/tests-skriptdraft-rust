// Barre du haut adaptative : quand la place manque, les onglets passent dans un menu.
import { icon, menu } from '../toolbar.js';
import { h } from '../modal.js';

export function setupTopbar(tries = 0) {
  const bar = document.querySelector('header.topbar');
  const strip = bar?.querySelector('.rb-tabs');
  if (!strip) {
    if (tries < 100) setTimeout(() => setupTopbar(tries + 1), 100);
    return;
  }
  const label = h('span', {});
  const picker = h('button', { type: 'button', class: 'top-btn rb-picker', title: 'Onglets' }, icon('Menu'), label, icon('ChevronDown'));
  const tabs = () => [...strip.querySelectorAll('.rb-tab')].filter((b) => !b.classList.contains('rb-context-tab') || b.offsetWidth || b.dataset.shown);
  picker.addEventListener('click', () => {
    bar.classList.remove('compact'); // pour lire les onglets contextuels réellement disponibles
    const items = tabs().map((b) => ({ icon: b.classList.contains('on') ? 'Check' : 'Dot', label: b.textContent, run: () => { b.click(); fit(); } }));
    bar.classList.add('compact');
    menu(picker, items);
  });
  strip.prepend(picker);

  // un élément masqué (sans cours ouvert) a un rectangle vide : il faut l'ignorer
  const rect = (sel) => {
    const r = bar.querySelector(sel)?.getBoundingClientRect();
    return r && r.width ? r : undefined;
  };
  function overlaps() {
    const shown = [...strip.children].filter((e) => e !== picker && e.offsetWidth && !e.classList.contains('rb-pill'));
    if (!shown.length) return false;
    const left = shown[0].getBoundingClientRect().left;
    const right = shown[shown.length - 1].getBoundingClientRect().right;
    const before = rect('.crumbs');
    const after = rect('.save-state') || rect('.ai-top-btn');
    const limit = bar.getBoundingClientRect().right;
    return right > (after?.left ?? limit) - 8 || left < (before?.right ?? 0) + 8 || bar.scrollWidth > bar.clientWidth + 1;
  }
  let pending = 0;
  function fit() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      bar.classList.remove('compact', 'tight', 'snug');
      // fenêtre sur tout l'écran : les onglets restent étalés, on resserre seulement les boutons
      const full = window.innerWidth >= window.screen.availWidth - 40;
      if (overlaps()) bar.classList.add(full ? 'snug' : 'compact');
      if (!full && bar.clientWidth < 640) bar.classList.add('tight');
      label.textContent = strip.querySelector('.rb-tab.on')?.textContent || 'Onglets';
    });
  }
  new ResizeObserver(fit).observe(bar);
  new MutationObserver((list) => list.some((m) => m.target !== bar && !picker.contains(m.target)) && fit())
    .observe(bar, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  fit();
}
