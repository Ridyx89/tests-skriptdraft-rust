

import { getSettings } from './settings.js';

const LS_KEY = 'seyes:notifications';
const MAX_ITEMS = 100;
const MAX_VISIBLE = 4;
const SHOW_MS = 6500;

const T = {
  fr: {
    error: 'Erreur', success: 'Succès', info: 'Information', warning: 'Avertissement',
    ok: 'OK', hide: 'Masquer', markRead: 'Marquer comme lu', markUnread: 'Marquer comme non lu', readDone: 'Lue ✓', del: 'Supprimer',
    center: 'Centre de notifications', sort: 'Trier', selectAll: 'Tout sélectionner', unselectAll: 'Tout désélectionner', markAllRead: 'Tout marquer comme lu', clear: 'Vider',
    empty: 'Aucune notification', close: 'Fermer', cancelSel: 'Annuler la sélection',
    newest: 'Du plus récent au plus ancien', oldest: 'Du plus ancien au plus récent', unreadFirst: 'Non lues en premier', readFirst: 'Lues en premier',
    clearTitle: 'Vider le centre de notifications', clearText: 'Supprimer toutes les notifications ?',
    delSelTitle: 'Supprimer les notifications sélectionnées', delSelText: (n) => (n > 1 ? `Supprimer les ${n} notifications sélectionnées ?` : 'Supprimer la notification sélectionnée ?'),
    shortRead: 'Lu', shortUnread: 'Non lu',
    unread: (n) => (n ? `${n} non lue${n > 1 ? 's' : ''}` : 'Tout est lu'),
    selected: (n) => `${n} sélectionnée${n > 1 ? 's' : ''}`,
  },
  en: {
    error: 'Error', success: 'Success', info: 'Information', warning: 'Warning',
    ok: 'OK', hide: 'Hide', markRead: 'Mark as read', markUnread: 'Mark as unread', readDone: 'Read ✓', del: 'Delete',
    center: 'Notification center', sort: 'Sort', selectAll: 'Select all', unselectAll: 'Deselect all', markAllRead: 'Mark all as read', clear: 'Clear',
    empty: 'No notifications', close: 'Close', cancelSel: 'Clear selection',
    newest: 'Newest to oldest', oldest: 'Oldest to newest', unreadFirst: 'Unread first', readFirst: 'Read first',
    clearTitle: 'Clear the notification center', clearText: 'Delete all notifications?',
    delSelTitle: 'Delete the selected notifications', delSelText: (n) => (n > 1 ? `Delete the ${n} selected notifications?` : 'Delete the selected notification?'),
    shortRead: 'Read', shortUnread: 'Unread',
    unread: (n) => (n ? `${n} unread` : 'All read'),
    selected: (n) => `${n} selected`,
  },
  es: {
    error: 'Error', success: 'Éxito', info: 'Información', warning: 'Advertencia',
    ok: 'OK', hide: 'Ocultar', markRead: 'Marcar como leída', markUnread: 'Marcar como no leída', readDone: 'Leída ✓', del: 'Eliminar',
    center: 'Centro de notificaciones', sort: 'Ordenar', selectAll: 'Seleccionar todo', unselectAll: 'Deseleccionar todo', markAllRead: 'Marcar todo como leído', clear: 'Vaciar',
    empty: 'Ninguna notificación', close: 'Cerrar', cancelSel: 'Cancelar la selección',
    newest: 'De más reciente a más antigua', oldest: 'De más antigua a más reciente', unreadFirst: 'No leídas primero', readFirst: 'Leídas primero',
    clearTitle: 'Vaciar el centro de notificaciones', clearText: '¿Eliminar todas las notificaciones?',
    delSelTitle: 'Eliminar las notificaciones seleccionadas', delSelText: (n) => (n > 1 ? `¿Eliminar las ${n} notificaciones seleccionadas?` : '¿Eliminar la notificación seleccionada?'),
    shortRead: 'Leída', shortUnread: 'No leída',
    unread: (n) => (n ? `${n} no leída${n > 1 ? 's' : ''}` : 'Todo leído'),
    selected: (n) => `${n} seleccionada${n > 1 ? 's' : ''}`,
  },
};
const L = () => T[['en', 'es'].includes(getSettings().language) ? getSettings().language : 'fr'];

const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
};
const fmtTime = (ms) => {
  const d = new Date(ms);
  const loc = { en: 'en-GB', es: 'es-ES' }[getSettings().language] || 'fr-FR';
  return `${d.toLocaleDateString(loc)} · ${d.toLocaleTimeString(loc)}`;
};
const animOn = () => document.documentElement.dataset.anim !== 'off';
const uid = () => Math.random().toString(36).slice(2, 10);


const KINDS = ['error', 'success', 'info', 'warning'];
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
    return (Array.isArray(raw) ? raw : [])
      .filter((n) => n && typeof n.message === 'string' && KINDS.includes(n.kind))
      .map((n) => ({ id: String(n.id || uid()), kind: n.kind, message: n.message, count: Math.max(1, +n.count || 1), time: +n.time || Date.now(), read: !!n.read }))
      .slice(-MAX_ITEMS);
  } catch (_) {
    return [];
  }
}
let items = load();
const subs = new Set();
const save = () => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(items));
  } catch (_) {}
};
const emit = () => {
  save();
  subs.forEach((f) => f());
};

function classify(message, kind) {
  if (kind === 'error') return 'error';
  if (KINDS.includes(kind) && kind !== 'info') return kind;
  if (/✓|✔|\b(créée?s?|supprimée?s?|retirée?s?|importée?s?|exportée?s?|enregistrée?s?|restaurée?s?|modifié|envoyé)\b/i.test(message)) return 'success';
  if (/^(Sélectionne|Ouvre|Ajoute)\b/.test(message)) return 'warning';
  return 'info';
}

function markRead(id, read = true) {
  const it = items.find((i) => i.id === id);
  if (it && it.read !== read) {
    it.read = read;
    emit();
  }
}
function removeItems(ids) {
  const set = new Set(ids);
  items = items.filter((i) => !set.has(i.id));
  emit();
}


let stack = null;
const live = new Map(); 
const ensureStack = () => {
  if (!stack || !stack.isConnected) {
    stack = h('div', { class: 'nt-stack', 'aria-live': 'polite' });
    document.body.append(stack);
  }
  return stack;
};

function paint(c) {
  const t = L();
  const { item, parts } = c;
  parts.kind.textContent = t[item.kind];
  parts.time.textContent = fmtTime(item.time);
  parts.msg.textContent = item.message;
  parts.count.textContent = item.count > 1 ? ` (x${item.count})` : '';
  if (parts.mark) {
    parts.mark.disabled = !!item.read;
    parts.mark.textContent = item.read ? t.readDone : t.markRead;
  }
  if (parts.del) parts.del.title = t.del;
}
function arm(c, ms = SHOW_MS) {
  clearTimeout(c.timer);
  c.timer = setTimeout(() => closeCard(c.item.id), ms);
}
function closeCard(id, instant = false) {
  const c = live.get(id);
  if (!c) return;
  live.delete(id);
  clearTimeout(c.timer);
  if (instant || !animOn()) return c.el.remove();
  c.el.classList.add('leaving');
  const done = () => c.el.remove();
  c.el.addEventListener('animationend', done, { once: true });
  setTimeout(done, 450);
}

function showToast(item) {
  let c = live.get(item.id);
  if (c) {
    c.item = item;
    paint(c);
    arm(c);
    c.el.classList.remove('pulse');
    void c.el.offsetWidth;
    c.el.classList.add('pulse');
    return;
  }
  if (item.transient) for (const [k, v] of live) if (v.item.transient) closeCard(k, true);
  const t = L();
  const parts = {
    kind: h('span', { class: 'nt-kind' }),
    time: h('span', { class: 'nt-time' }),
    msg: h('span', { class: 'nt-text' }),
    count: h('span', { class: 'nt-count' }),
    mark: null,
    del: null,
  };
  c = { item, parts, timer: 0, el: null };
  const actions = h('div', { class: 'nt-actions' });
  const ok = h('button', { class: 'top-btn sm nt-ok', type: 'button' }, t.ok);
  const hide = h('button', { class: 'top-btn sm', type: 'button' }, t.hide);
  const del = h('button', { class: 'top-btn sm nt-delete', type: 'button', title: t.del }, t.del);
  parts.del = del;
  ok.onclick = () => {
    if (!item.transient) markRead(item.id);
    closeCard(item.id);
  };
  hide.onclick = () => closeCard(item.id);
  del.onclick = () => {
    if (!item.transient) removeItems([item.id]);
    closeCard(item.id);
  };
  actions.append(ok, hide);
  actions.append(del);
  if (!item.transient) {
    parts.mark = h('button', { class: 'top-btn sm', type: 'button' });
    parts.mark.onclick = () => markRead(item.id);
    actions.append(parts.mark);
  }
  c.el = h(
    'div',
    { class: `nt-card nt-${item.kind}`, role: item.kind === 'error' ? 'alert' : 'status' },
    h('div', { class: 'nt-head' }, parts.kind, parts.time),
    h('div', { class: 'nt-msg' }, parts.msg, parts.count),
    actions
  );
  c.el.addEventListener('mouseenter', () => clearTimeout(c.timer));
  c.el.addEventListener('mouseleave', () => arm(c, 2500));
  live.set(item.id, c);
  paint(c);
  ensureStack().append(c.el);
  arm(c, item.kind === 'error' ? SHOW_MS + 2500 : SHOW_MS);
  while (live.size > MAX_VISIBLE) closeCard(live.keys().next().value);
}
subs.add(() => live.forEach(paint));


export function notify(message, kind = 'info') {
  message = String(message ?? '').trim();
  if (!message) return;
  const k = classify(message, kind);
  if (/…$/.test(message)) {
    
    return showToast({ id: 'transient', transient: true, kind: k, message, count: 1, time: Date.now(), read: true });
  }
  let item = items.find((i) => i.kind === k && i.message === message);
  if (item) {
    item.count += 1;
    item.time = Date.now();
    item.read = false;
  } else {
    item = { id: uid(), kind: k, message, count: 1, time: Date.now(), read: false };
    items.push(item);
    if (items.length > MAX_ITEMS) items = items.sort((a, b) => a.time - b.time).slice(-MAX_ITEMS);
  }
  emit();
  showToast(item);
}


export function createNotificationCenter({ icon, showContextMenu, confirm }) {
  let sort = 'new';
  let open = false;
  const sel = new Set();

  const badge = h('span', { class: 'nt-badge hidden' });
  const label = h('span', {}, L().center);
  const button = h('button', { class: 'side-btn nt-btn', type: 'button', 'aria-haspopup': 'dialog' }, h('span', { class: 'nt-ico' }, icon('Bell'), badge), label);

  const title = h('strong', {});
  const sub = h('span', { class: 'nt-sub' });
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', onclick: () => api.close() }, icon('X'));
  const tool = (ico, fn) => {
    const txt = h('span', {});
    const b = h('button', { class: 'top-btn sm', type: 'button', onclick: fn }, icon(ico), txt);
    b.txt = txt;
    return b;
  };
  const sortBtn = tool('ArrowUpDown', () => {
    const t = L();
    const r = sortBtn.getBoundingClientRect();
    const pick = (v) => () => ((sort = v), render());
    showContextMenu(r.left, r.bottom + 4, [
      { title: t.sort },
      { label: t.newest, on: sort === 'new', run: pick('new') },
      { label: t.oldest, on: sort === 'old', run: pick('old') },
      { label: t.unreadFirst, on: sort === 'unread', run: pick('unread') },
      { label: t.readFirst, on: sort === 'read', run: pick('read') },
    ]);
  });
  const allBtn = tool('ListChecks', () => {
    const ids = items.map((i) => i.id);
    if (ids.length && ids.every((id) => sel.has(id))) sel.clear();
    else ids.forEach((id) => sel.add(id));
    render();
  });
  const readAllBtn = tool('CheckCheck', () => {
    items.forEach((i) => (i.read = true));
    emit();
  });
  const clearBtn = tool('Trash2', async () => {
    const t = L();
    if (!items.length) return;
    if (await confirm(t.clearTitle, t.clearText, t.clear, { enter: true })) {
      sel.clear();
      removeItems(items.map((i) => i.id));
    }
  });

  const selCount = h('span', { class: 'nt-selcount' });
  const selRead = tool('Check', () => (items.forEach((i) => sel.has(i.id) && (i.read = true)), emit()));
  const selUnread = tool('Circle', () => (items.forEach((i) => sel.has(i.id) && (i.read = false)), emit()));
  const selDel = tool('Trash2', async () => {
    const t = L();
    const ids = [...sel];
    if (!ids.length) return;
    // confirmation avant de supprimer les éléments sélectionnés
    if (!(await confirm(t.delSelTitle, t.delSelText(ids.length), t.del, { enter: true }))) return;
    sel.clear();
    removeItems(ids);
  });
  const selCancel = h('button', { class: 'icon-btn', type: 'button', onclick: () => (sel.clear(), render()) }, icon('X'));
  const selBar = h('div', { class: 'nt-selbar hidden' }, selCount, h('div', { class: 'spacer' }), selRead, selUnread, selDel, selCancel);
  const listEl = h('div', { class: 'nt-list' });

  const panel = h(
    'aside',
    { class: 'nt-panel', role: 'dialog' },
    h('div', { class: 'nt-phead' }, icon('Bell'), h('div', { class: 'nt-ptitle' }, title, sub), closeBtn),
    h('div', { class: 'nt-tools' }, sortBtn, allBtn, readAllBtn, clearBtn),
    selBar,
    listEl
  );
  document.body.append(panel);

  const sorted = () => {
    const a = [...items];
    const byNew = (x, y) => y.time - x.time;
    if (sort === 'old') return a.sort((x, y) => x.time - y.time);
    if (sort === 'unread') return a.sort((x, y) => Number(x.read) - Number(y.read) || byNew(x, y));
    if (sort === 'read') return a.sort((x, y) => Number(y.read) - Number(x.read) || byNew(x, y));
    return a.sort(byNew);
  };

  function updateBadge() {
    const n = items.filter((i) => !i.read).length;
    button.classList.toggle('has-unread', n > 0);
    badge.classList.toggle('hidden', n === 0);
    badge.classList.toggle('dot', n === 1);
    badge.textContent = n > 1 ? (n > 99 ? '99+' : String(n)) : '';
    return n;
  }
  function refreshSel() {
    const t = L();
    selBar.classList.toggle('hidden', sel.size === 0);
    selCount.textContent = String(sel.size);
    selCount.title = t.selected(sel.size);
    allBtn.txt.textContent = items.length && items.every((i) => sel.has(i.id)) ? t.unselectAll : t.selectAll;
  }

  function row(item) {
    const t = L();
    const cb = h('input', { type: 'checkbox', class: 'nt-check' });
    cb.checked = sel.has(item.id);
    cb.onchange = () => {
      cb.checked ? sel.add(item.id) : sel.delete(item.id);
      refreshSel();
    };
    const mark = h('button', { class: 'top-btn sm', type: 'button', onclick: () => markRead(item.id, !item.read) }, item.read ? t.markUnread : t.markRead);
    const del = h('button', { class: 'top-btn sm', type: 'button', onclick: () => (sel.delete(item.id), removeItems([item.id])) }, t.del);
    return h(
      'div',
      { class: `nt-item nt-${item.kind} ${item.read ? 'read' : 'unread'}` },
      cb,
      h(
        'div',
        { class: 'nt-body' },
        h('div', { class: 'nt-head' }, h('span', { class: 'nt-dot' }), h('span', { class: 'nt-kind' }, t[item.kind]), h('span', { class: 'nt-time' }, fmtTime(item.time))),
        h('div', { class: 'nt-msg' }, h('span', { class: 'nt-text' }, item.message), item.count > 1 ? h('span', { class: 'nt-count' }, ` (x${item.count})`) : null),
        h('div', { class: 'nt-actions' }, mark, del)
      )
    );
  }

  function render() {
    const t = L();
    for (const id of [...sel]) if (!items.some((i) => i.id === id)) sel.delete(id);
    const n = updateBadge();
    label.textContent = t.center;
    closeBtn.title = t.close;
    selCancel.title = t.cancelSel;
    title.textContent = t.center;
    sub.textContent = t.unread(n);
    sortBtn.txt.textContent = t.sort;
    readAllBtn.txt.textContent = t.markAllRead;
    clearBtn.txt.textContent = t.clear;
    selRead.txt.textContent = t.shortRead;
    selRead.title = t.markRead;
    selUnread.txt.textContent = t.shortUnread;
    selUnread.title = t.markUnread;
    selDel.txt.textContent = t.del;
    selDel.title = t.del;
    [allBtn, readAllBtn, clearBtn].forEach((b) => (b.disabled = !items.length));
    const list = sorted();
    listEl.replaceChildren(...(list.length ? list.map(row) : [h('div', { class: 'nt-empty' }, t.empty)]));
    refreshSel();
  }

  const outside = (e) => {
    if (panel.contains(e.target) || button.contains(e.target) || (e.target.closest && e.target.closest('.ctx, .modal-overlay'))) return;
    api.close();
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && !document.querySelector('.modal-overlay, .ctx, .popover')) {
      e.preventDefault();
      api.close();
    }
  };
  const api = {
    button,
    open() {
      if (open) return;
      open = true;
      render();
      panel.classList.add('show');
      button.classList.add('on');
      setTimeout(() => {
        document.addEventListener('mousedown', outside, true);
        document.addEventListener('keydown', onKey, true);
      });
    },
    close() {
      if (!open) return;
      open = false;
      panel.classList.remove('show');
      button.classList.remove('on');
      document.removeEventListener('mousedown', outside, true);
      document.removeEventListener('keydown', onKey, true);
    },
    toggle: () => (open ? api.close() : api.open()),
  };
  button.addEventListener('click', api.toggle);
  subs.add(() => render());
  render();
  return api;
}
