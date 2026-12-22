// Sélecteurs personnalisés (police, taille) dans le style du logiciel : même API que <select> (value, options, onChange).
import { h } from './modal.js';

let openMenu = null;
export function closeSelectMenu() {
  if (openMenu) {
    openMenu.remove();
    openMenu = null;
  }
}
document.addEventListener('mousedown', (e) => {
  if (openMenu && !openMenu.contains(e.target) && !(openMenu._anchor && openMenu._anchor.contains(e.target))) closeSelectMenu();
}, true);
window.addEventListener('blur', closeSelectMenu);
window.addEventListener('resize', closeSelectMenu);

/**
 * kind : 'font' (aperçu de chaque police, catégories, recherche) ou 'size' (liste + saisie libre).
 * options : [[valeur, libellé, famille?]] ou [{ group, items }] (comme le helper select du ruban).
 */
export function customSelect({ title, cls = '', options, onChange, kind = 'font', searchable = kind === 'font', numeric = kind === 'size', footer = null }) {
  let flat = [];
  let groups = [];
  const build = (opts) => {
    flat = [];
    groups = [];
    for (const o of opts) {
      if (o.group) {
        groups.push({ label: o.group, items: o.items.map(([v, l, fam]) => ({ value: String(v), label: l, family: fam })) });
      } else groups.push({ label: '', items: [{ value: String(o[0]), label: o[1], family: o[2] }] });
    }
    groups.forEach((g) => flat.push(...g.items));
  };
  build(options);
  const root = h('button', { class: `cs-btn cs-${kind} ${cls}`, type: 'button', title, 'aria-haspopup': 'listbox', 'aria-label': title });
  const text = h('span', { class: 'cs-text' });
  const caret = h('span', { class: 'cs-caret', 'aria-hidden': 'true' });
  root.append(text, caret);
  let value = flat.length ? flat[0].value : '';
  const labelOf = (v) => (flat.find((i) => i.value === v) || {}).label;
  const sync = () => {
    const it = flat.find((i) => i.value === value);
    text.textContent = it ? it.label : numeric && value ? value : flat[0] ? flat[0].label : '';
    text.style.fontFamily = kind === 'font' && it && it.family ? it.family : '';
  };
  Object.defineProperty(root, 'value', { get: () => value, set: (v) => ((value = String(v ?? '')), sync()) });
  root.options = flat.map((i) => ({ value: i.value, textContent: i.label }));
  /** Remplace la liste (ex. après l'ajout d'une police). */
  root.setOptions = (opts) => {
    build(opts);
    root.options = flat.map((i) => ({ value: i.value, textContent: i.label }));
    sync();
  };
  root.addEventListener('mousedown', (e) => e.preventDefault());

  const open = () => {
    if (openMenu && openMenu._anchor === root) return closeSelectMenu();
    closeSelectMenu();
    const menu = h('div', { class: `cs-menu cs-menu-${kind}`, role: 'listbox' });
    menu._anchor = root;
    const list = h('div', { class: 'cs-list' });
    const input = searchable ? h('input', { class: 'cs-search input', type: 'search', placeholder: kind === 'font' ? 'Rechercher une police…' : 'Rechercher…', spellcheck: 'false' }) : null;
    let custom = null;
    if (numeric) {
      custom = h('input', { class: 'cs-custom input', type: 'number', min: '1', max: '400', step: '1', placeholder: 'Autre taille…', title: 'Saisis une taille puis Entrée' });
      custom.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const v = Math.max(1, Math.min(400, Math.round(+custom.value)));
          if (Number.isFinite(v) && custom.value !== '') pick(String(v));
        }
        e.stopPropagation();
      });
    }
    const pick = (v) => {
      value = v;
      sync();
      closeSelectMenu();
      onChange(v);
    };
    const draw = () => {
      const q = input ? input.value.trim().toLocaleLowerCase() : '';
      list.replaceChildren();
      let any = false;
      for (const g of groups) {
        const items = g.items.filter((i) => !q || i.label.toLocaleLowerCase().includes(q));
        if (!items.length) continue;
        any = true;
        if (g.label) list.append(h('div', { class: 'cs-group' }, g.label));
        for (const it of items) {
          const row = h('div', { class: `cs-item ${it.value === value ? 'on' : ''}`, role: 'option', 'data-v': it.value, 'aria-selected': String(it.value === value) }, h('span', { class: 'cs-check' }, it.value === value ? '✓' : ''), h('span', { class: 'cs-label' }, it.label));
          if (kind === 'font' && it.family) row.querySelector('.cs-label').style.fontFamily = it.family;
          if (kind === 'size' && /^\d+$/.test(it.value)) row.append(h('span', { class: 'cs-pt' }, 'pt'));
          row.addEventListener('mousedown', (e) => e.preventDefault());
          row.addEventListener('click', () => pick(it.value));
          list.append(row);
        }
      }
      if (!any) list.append(h('div', { class: 'cs-empty' }, 'Aucun résultat'));
    };
    if (input) {
      input.addEventListener('input', draw);
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') closeSelectMenu();
        if (e.key === 'Enter') list.querySelector('.cs-item')?.click();
      });
      menu.append(input);
    }
    menu.append(list);
    if (custom) menu.append(custom);
    if (footer) {
      const fb = h('button', { class: 'cs-footer-btn', type: 'button' }, footer.label);
      fb.addEventListener('mousedown', (e) => e.preventDefault());
      fb.addEventListener('click', () => {
        closeSelectMenu();
        footer.onClick();
      });
      menu.append(fb);
    }
    draw();
    document.body.append(menu);
    const r = root.getBoundingClientRect();
    const w = Math.max(menu.offsetWidth, kind === 'font' ? 250 : Math.max(96, r.width));
    menu.style.minWidth = `${w}px`;
    let left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    let top = r.bottom + 6;
    const H = menu.offsetHeight;
    if (top + H > window.innerHeight - 8) top = Math.max(8, r.top - H - 6);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    openMenu = menu;
    root.classList.add('open');
    const cur = list.querySelector('.cs-item.on');
    if (cur) list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2 + cur.offsetHeight / 2);
    if (input) input.focus();
    const obs = new MutationObserver(() => {
      if (!menu.isConnected) {
        root.classList.remove('open');
        obs.disconnect();
      }
    });
    obs.observe(document.body, { childList: true });
  };
  root.addEventListener('click', open);
  sync();
  void labelOf;
  return root;
}
