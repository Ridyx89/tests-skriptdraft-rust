// Petites boîtes de dialogue (Electron n'a pas de prompt() natif)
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

export function openModal({ title, body, actions, onClose, wide = false }) {
  const overlay = h('div', { class: 'modal-overlay' });
  const box = h('div', { class: `modal ${wide ? 'modal-wide' : ''}`, role: 'dialog' });
  const close = (val) => {
    overlay.classList.add('closing');
    setTimeout(() => overlay.remove(), 120);
    document.removeEventListener('keydown', onKey, true);
    onClose && onClose(val);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(null);
    }
  };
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

export function promptModal(title, value = '', placeholder = '') {
  return new Promise((resolve) => {
    const input = h('input', { class: 'input', type: 'text', value, placeholder, spellcheck: 'false' });
    const submit = (close) => {
      const v = input.value.trim();
      if (v) {
        close(v);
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

export function confirmModal(title, text, okLabel = 'Supprimer') {
  return new Promise((resolve) => {
    openModal({
      title,
      body: h('p', { class: 'modal-text' }, text),
      onClose: (v) => resolve(!!v),
      actions: [
        { label: 'Annuler', run: (close) => close(false) },
        { label: okLabel, danger: true, run: (close) => close(true) },
      ],
    });
  });
}

let toastTimer;
export function toast(msg, kind = 'info') {
  let el = document.querySelector('.toast');
  if (!el) {
    el = h('div', { class: 'toast' });
    document.body.append(el);
  }
  el.textContent = msg;
  el.dataset.kind = kind;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

