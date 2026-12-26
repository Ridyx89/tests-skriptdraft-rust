// Fenêtres de mot de passe d'un cours (et champ masqué réutilisé par la connexion).
import { openModal, confirmModal, h } from './modal.js';

/** Champ masqué avec un œil. Type « text » masqué en CSS : la saisie échouait dans les champs « password ». */
export function passwordField(placeholder) {
  const input = h('input', { class: 'input', type: 'text', placeholder, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', style: 'width:100%; -webkit-text-security:disc; padding-right:44px;' });
  const eye = h('button', { type: 'button', title: 'Afficher ou masquer', style: 'position:absolute; right:6px; top:50%; transform:translateY(-50%); background:none; border:0; cursor:pointer; color:var(--muted, inherit);' }, '👁');
  eye.onclick = () => {
    const hidden = input.style.webkitTextSecurity === 'disc';
    input.style.webkitTextSecurity = hidden ? 'none' : 'disc';
    eye.style.opacity = hidden ? '.45' : '1';
    input.focus();
  };
  return { input, el: h('div', { style: 'position:relative; width:100%;' }, input, eye) };
}

const RULES = [
  ['8 caractères minimum', (p) => p.length >= 8],
  ['Une majuscule', (p) => /\p{Lu}/u.test(p)],
  ['Une minuscule', (p) => /\p{Ll}/u.test(p)],
  ['Un chiffre', (p) => /\d/.test(p)],
  ['Un caractère spécial', (p) => /[^\p{L}\d]/u.test(p)],
];

/** Liste des critères, mise à jour pendant la saisie. */
export function ruleList(input) {
  const list = h('div', { style: 'font-size:13px; line-height:1.7;' });
  const update = () => list.replaceChildren(...RULES.map(([text, ok]) => h('div', { style: `color:${ok(input.value) ? '#188038' : 'var(--muted, #777)'}` }, `${ok(input.value) ? '✓' : '○'} ${text}`)));
  input.addEventListener('input', update);
  update();
  return { el: list, valid: () => RULES.every(([, ok]) => ok(input.value)) };
}

/** Nouveau mot de passe (ou changement si `change`). `check(old)` vérifie l'ancien. */
window.__skriptNewPassword = (change, check) => new Promise((resolve) => {
  const old = change && passwordField('Ancien mot de passe');
  const first = passwordField('Nouveau mot de passe');
  const second = passwordField('Confirme le nouveau mot de passe');
  const list = h('div', { style: 'font-size:13px; line-height:1.7;' });
  const error = h('p', { style: 'color:#d93025; margin:0; min-height:1.2em;' });
  const update = () => {
    const p = first.input.value;
    const rows = [...RULES.map(([text, ok]) => [text, ok(p)]), ['Les deux saisies sont identiques', !!p && p === second.input.value]];
    list.replaceChildren(...rows.map(([text, ok]) => h('div', { style: `color:${ok ? '#188038' : 'var(--muted, #777)'}` }, `${ok ? '✓' : '○'} ${text}`)));
    return rows.every((r) => r[1]);
  };
  first.input.oninput = second.input.oninput = update;
  update();
  let done = false;
  const finish = (value, close) => {
    done = true;
    resolve(value);
    close(null);
  };
  openModal({
    title: change ? 'Changer le mot de passe' : 'Protéger ce cours',
    body: h('div', { style: 'display:flex; flex-direction:column; gap:14px;' }, old ? old.el : '', first.el, second.el, list, h('p', { class: 'modal-text' }, 'Un mot de passe perdu ne peut pas être récupéré.'), error),
    onClose: () => !done && resolve(null),
    actions: [
      { label: 'Annuler', run: (close) => finish(null, close) },
      { label: 'Valider', primary: true, run: async (close) => {
        if (!update()) return (error.textContent = 'Tous les critères doivent être remplis.');
        if (old && !(await check(old.input.value))) return (error.textContent = 'Ancien mot de passe incorrect.');
        finish(first.input.value, close);
      } },
    ],
  });
  setTimeout(() => (old || first).input.focus(), 50);
});

window.__skriptAsk = (message, canForget) => new Promise((resolve) => {
  window.dispatchEvent(new Event('skript:password')); // laisse l'écran de chargement se terminer
  const field = passwordField('Mot de passe');
  let done = false;
  let modal = null;
  const finish = (value, close) => {
    done = true;
    resolve(value);
    close(null);
  };
  const forgot = canForget && h('button', {
    type: 'button', style: 'background:none; border:0; padding:10px 0 0; color:var(--accent); text-decoration:underline; cursor:pointer;',
    onclick: async () => {
      if (await confirmModal('Supprimer le cours', 'Sans le mot de passe, ce cours ne peut pas être récupéré. Il sera envoyé à la corbeille.', 'Supprimer le cours')) finish({ forgot: true }, modal.close);
    },
  }, 'Mot de passe oublié ?');
  modal = openModal({
    title: 'Cours chiffré',
    body: h('div', {}, h('p', { class: 'modal-text' }, message), field.el, forgot || ''),
    onClose: () => !done && resolve(null),
    actions: [
      { label: 'Annuler', run: (close) => finish(null, close) },
      { label: 'Valider', primary: true, run: (close) => finish(field.input.value, close) },
    ],
  });
  field.input.addEventListener('keydown', (e) => e.key === 'Enter' && finish(field.input.value, modal.close));
  setTimeout(() => field.input.focus(), 50);
});
