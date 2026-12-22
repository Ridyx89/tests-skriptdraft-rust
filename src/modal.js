import { notify } from './notifications.js';

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
export { h };

const modalStack = [];

export function openModal({ title, body, actions, onClose, wide = false, size = '' }) {
  const overlay = h('div', { class: 'modal-overlay' });
  const box = h('div', { class: `modal ${wide ? 'modal-wide' : ''} ${size ? `modal-${size}` : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
  const close = (val) => {
    overlay.classList.add('closing');
    setTimeout(() => overlay.remove(), 220);
    document.removeEventListener('keydown', onKey, true);
    const i = modalStack.indexOf(overlay);
    if (i >= 0) modalStack.splice(i, 1);
    onClose && onClose(val);
  };
  const enterAction = (actions || []).find((a) => a.enter);
  const onKey = (e) => {
    // Entrée valide l'action marquée « enter » (ex. « Vider » dans le centre de notifications)
    if (e.key === 'Enter' && enterAction && modalStack[modalStack.length - 1] === overlay && !(e.target.closest && e.target.closest('textarea, select, input, [contenteditable="true"]'))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      enterAction.run(close);
      return;
    }
    if (e.key === 'Escape') {
      if (modalStack[modalStack.length - 1] !== overlay) return; 
      if (document.querySelector('.cp-pop')) return; 
      e.preventDefault();
      e.stopImmediatePropagation();
      close(null);
    }
  };
  modalStack.push(overlay);
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay) close(null);
  });
  const footer = h('div', { class: 'modal-actions' });
  for (const a of actions || []) {
    footer.append(
      h('button', { class: `btn ${a.primary ? 'btn-primary' : ''} ${a.danger ? 'btn-danger' : ''} ${a.left ? 'btn-left' : ''}`, onclick: () => a.run(close) }, a.label)
    );
  }
  box.append(h('div', { class: 'modal-title' }, title), h('div', { class: 'modal-body' }, body), footer);
  overlay.append(box);
  document.body.append(overlay);
  return { close, box };
}

const FORBIDDEN_RE = /[<>:"/\\|?*\u0000-\u001F]/g;
const RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
export const FORBIDDEN_LABEL = '< > : " / \\ | ? *';


export function nameProblem(name) {
  const n = String(name || '').trim();
  if (!n) return 'Le nom ne peut pas être vide';
  if (/[<>:"/\\|?*\u0000-\u001F]/.test(n)) return `Caractères interdits : ${FORBIDDEN_LABEL}`;
  if (/[. ]$/.test(n)) return 'Le nom ne peut pas se terminer par un point ou un espace';
  if (RESERVED_RE.test(n)) return `« ${n} » est un nom réservé par Windows`;
  return '';
}

export function promptModal(title, value = '', placeholder = '', opts = {}) {
  return new Promise((resolve) => {
    const input = h('input', { class: 'input', type: 'text', value, placeholder, spellcheck: 'false' });
    if (opts.fileName) {
      input.setAttribute('maxlength', '80');
      
      input.addEventListener('beforeinput', (e) => {
        const d = e.data || '';
        const bad = d.match(FORBIDDEN_RE);
        if (bad) {
          e.preventDefault();
          toast(`Caractère interdit : ${[...new Set(bad)].join(' ')}   (interdits : ${FORBIDDEN_LABEL})`, 'error');
        }
      });
      
      input.addEventListener('input', () => {
        if (!FORBIDDEN_RE.test(input.value)) return;
        FORBIDDEN_RE.lastIndex = 0;
        const pos = input.selectionStart || 0;
        const before = input.value.slice(0, pos).replace(FORBIDDEN_RE, '').length;
        input.value = input.value.replace(FORBIDDEN_RE, '');
        input.setSelectionRange(before, before);
        toast(`Caractères interdits retirés (${FORBIDDEN_LABEL})`, 'error');
      });
    }
    const submit = (close) => {
      const v = input.value.trim();
      if (opts.fileName && v) {
        const problem = nameProblem(v);
        if (problem) {
          toast(problem, 'error');
          return input.focus();
        }
      }
      if (v) {
        close(v);
      } else if (opts.emptyAs) {
        // nom laissé vide : on prend le nom par défaut et on le signale, au lieu de ne rien faire
        toast(opts.emptyNotice || `Aucun nom saisi : « ${opts.emptyAs} » utilisé`);
        close(opts.emptyAs);
      } else input.focus();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit(m.close);
      }
    });
    const m = openModal({
      title,
      body: input,
      onClose: resolve,
      actions: [
        { label: 'Annuler', run: (close) => close(null) },
        { label: 'Valider', primary: true, run: submit },
      ],
    });
    setTimeout(() => {
      input.focus();
      input.select();
    }, 20);
  });
}

export function confirmModal(title, text, okLabel = 'Supprimer', { enter = false } = {}) {
  return new Promise((resolve) => {
    openModal({
      title,
      body: h('p', { class: 'modal-text' }, text),
      onClose: (v) => resolve(!!v),
      actions: [
        { label: 'Annuler', run: (close) => close(false) },
        { label: okLabel, danger: true, enter, run: (close) => close(true) },
      ],
    });
  });
}


export function toast(msg, kind = 'info') {
  notify(msg, kind);
}

export function field(label, control, hint) {
  const isFormCtl = control && ['INPUT', 'SELECT', 'TEXTAREA'].includes(control.tagName);
  return h(isFormCtl ? 'label' : 'div', { class: 'field' }, h('span', { class: 'field-lab' }, label), control, hint ? h('span', { class: 'field-hint' }, hint) : null);
}
