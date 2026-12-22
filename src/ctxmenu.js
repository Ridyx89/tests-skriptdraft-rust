import { h } from './modal.js';
import { icon } from './toolbar.js';

let root = null;
let cleanup = null;

export function closeContextMenu() {
  if (!root) return;
  const r = root;
  root = null;
  r.classList.add('closing');
  setTimeout(() => r.remove(), 160);
  if (cleanup) cleanup();
  cleanup = null;
}

function build(items, depth, close) {
  const box = h('div', { class: `ctx ${depth ? 'ctx-sub' : ''}`, role: 'menu' });
  const buttons = [];
  for (const it of items) {
    if (!it) continue;
    if (it === '-') {
      box.append(h('div', { class: 'ctx-sep' }));
      continue;
    }
    if (it.title) {
      box.append(h('div', { class: 'ctx-title' }, it.title));
      continue;
    }
    if (it.row) {
      const row = h('div', { class: 'ctx-row' });
      for (const b of it.row) {
        const bt = h('button', { class: `ctx-ico ${b.active ? 'on' : ''}`, type: 'button', title: b.title, disabled: b.disabled ? 'true' : undefined }, b.icon ? icon(b.icon) : b.text || '');
        bt.addEventListener('mousedown', (e) => e.preventDefault());
        bt.addEventListener('click', () => {
          close();
          b.run();
        });
        if (b.color) bt.style.setProperty('--ico-c', b.color);
        row.append(bt);
      }
      box.append(row);
      continue;
    }
    const sub = it.items && it.items.length;
    const b = h(
      'button',
      { class: `ctx-item ${it.danger ? 'danger' : ''} ${it.on ? 'on' : ''}`, type: 'button', role: 'menuitem', disabled: it.disabled ? 'true' : undefined },
      it.swatch ? h('span', { class: 'ctx-swatch', style: `background:${it.swatch}` }) : it.icon ? icon(it.icon) : h('span', { class: 'ctx-noico' }),
      h('span', { class: 'ctx-label' }, it.label),
      it.kbd ? h('span', { class: 'ctx-kbd' }, it.kbd) : null,
      sub ? icon('ChevronRight') : null
    );
    b.addEventListener('mousedown', (e) => e.preventDefault());
    if (sub) {
      let subEl = null;
      const open = () => {
        if (subEl) return;
        subEl = build(it.items, depth + 1, close);
        b.classList.add('open');
        document.body.append(subEl);
        const r = b.getBoundingClientRect();
        const w = subEl.offsetWidth;
        const hh = subEl.offsetHeight;
        let left = r.right - 4;
        if (left + w > innerWidth - 6) left = Math.max(6, r.left - w + 4);
        subEl.style.left = `${left}px`;
        subEl.style.top = `${Math.max(6, Math.min(r.top - 6, innerHeight - hh - 6))}px`;
        subEl.__parentBtn = b;
        subEls.add(subEl);
      };
      const shut = () => {
        if (!subEl) return;
        subEl.remove();
        subEls.delete(subEl);
        subEl = null;
        b.classList.remove('open');
      };
      b.__open = open;
      b.__shut = shut;
      b.addEventListener('mouseenter', () => {
        box.querySelectorAll(':scope > .ctx-item.open').forEach((x) => x !== b && x.__shut && x.__shut());
        open();
      });
      b.addEventListener('click', open);
    } else {
      b.addEventListener('mouseenter', () => box.querySelectorAll(':scope > .ctx-item.open').forEach((x) => x.__shut && x.__shut()));
      b.addEventListener('click', () => {
        if (it.disabled) return;
        close();
        it.run && it.run();
      });
    }
    buttons.push(b);
    box.append(b);
  }
  box.__buttons = buttons;
  return box;
}
const subEls = new Set();


export function showContextMenu(x, y, items) {
  closeContextMenu();
  const clean = [];
  for (const it of items.filter(Boolean)) {
    if (it === '-' && (!clean.length || clean[clean.length - 1] === '-')) continue;
    clean.push(it);
  }
  while (clean.length && clean[clean.length - 1] === '-') clean.pop();
  if (!clean.length) return;

  const close = () => closeContextMenu();
  const el = build(clean, 0, close);
  root = el;
  document.body.append(el);
  const w = el.offsetWidth;
  const hh = el.offsetHeight;
  const left = Math.max(6, Math.min(x, innerWidth - w - 6));
  const top = Math.max(6, y + hh > innerHeight - 6 ? y - hh : y);
  el.style.left = `${left}px`;
  el.style.top = `${Math.max(6, top)}px`;
  el.style.transformOrigin = `${x - left}px ${y - top}px`;

  const off = (e) => {
    if (el.contains(e.target) || [...subEls].some((s) => s.contains(e.target))) return;
    close();
  };
  let idx = -1;
  const focusBtn = (list, i) => {
    list.forEach((b) => b.classList.remove('kb'));
    const b = list[i];
    if (b) {
      b.classList.add('kb');
      b.scrollIntoView({ block: 'nearest' });
    }
  };
  const key = (e) => {
    const list = el.__buttons.filter((b) => !b.disabled);
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
      focusBtn(list, idx);
    } else if (e.key === 'ArrowRight' && list[idx] && list[idx].__open) {
      e.preventDefault();
      list[idx].__open();
    } else if (e.key === 'Enter' && list[idx]) {
      e.preventDefault();
      list[idx].click();
    }
  };
  const onScroll = () => close();
  setTimeout(() => {
    document.addEventListener('mousedown', off, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    document.addEventListener('wheel', onScroll, { capture: true, passive: true });
  });
  cleanup = () => {
    document.removeEventListener('mousedown', off, true);
    document.removeEventListener('keydown', key, true);
    window.removeEventListener('blur', close);
    window.removeEventListener('resize', close);
    document.removeEventListener('wheel', onScroll, true);
    subEls.forEach((s) => s.remove());
    subEls.clear();
  };
}
