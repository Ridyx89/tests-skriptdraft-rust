// Saisie du mot de passe d'un cours, dans les fenêtres de l'application.
import { openModal, confirmModal, h } from './modal.js';

window.__skriptAsk = (message, canForget) => new Promise((resolve) => {
  const input = h('input', { class: 'input', type: 'password', autocomplete: 'off', style: 'width:100%' });
  let done = false;
  const finish = (value, close) => {
    done = true;
    resolve(value);
    close(null);
  };
  let modal = null;
  const forgot = canForget && h('button', {
    type: 'button', style: 'background:none; border:0; padding:8px 0 0; color:var(--accent); text-decoration:underline; cursor:pointer;',
    onclick: async () => {
      if (await confirmModal('Supprimer le cours', 'Sans le mot de passe, ce cours ne peut pas être récupéré. Il sera envoyé à la corbeille.', 'Supprimer le cours')) finish({ forgot: true }, modal.close);
    },
  }, 'Mot de passe oublié ?');
  modal = openModal({
    title: 'Mot de passe du cours',
    body: h('div', {}, h('p', { class: 'modal-text' }, message), input, forgot || ''),
    onClose: () => !done && resolve(null),
    actions: [
      { label: 'Annuler', run: (close) => finish(null, close) },
      { label: 'Valider', primary: true, run: (close) => finish(input.value, close) },
    ],
  });
  input.addEventListener('keydown', (e) => e.key === 'Enter' && finish(input.value, modal.close));
  setTimeout(() => input.focus(), 50);
});
