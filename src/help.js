// Paramètres > Aide : FAQ rapide rangée par catégories et sous-catégories, avec recherche (1.5.1b3).
import { h } from './modal.js';

export const FAQ = [
  ['Mes cours et fichiers', [
    ['Enregistrement et stockage', [
      ['Où sont enregistrés mes cours ?', 'Dans « Documents/Skript Draft », ou dans le dossier choisi dans Paramètres > Stockage. Une copie de sécurité reste dans Documents.'],
      ['Comment enregistrer ?', 'L’enregistrement est automatique. Ctrl+S (⌘S sur Mac) force un enregistrement immédiat.'],
      ['Comment retrouver une ancienne version ?', 'Utilise « Restaurer une version précédente » sur le cours concerné : l’application garde des copies de secours.'],
    ]],
    ['Import et export', [
      ['Quels fichiers puis-je importer ?', 'Les documents .docx, .pdf, .txt et .md, ainsi que les cours .skdt et .cahier.'],
      ['Comment exporter en PDF ?', 'Bouton « PDF » en haut à droite. Sous macOS et Linux, choisis « Enregistrer au format PDF » dans la fenêtre d’impression.'],
      ['Comment exporter en Word ?', 'Menu « Fichier » > « Exporter en Word (.docx) ».'],
    ]],
  ]],
  ['Écrire et mettre en page', [
    ['Texte', [
      ['Comment créer un titre ?', 'Choisis « Titre 1 » à « Titre 3 » dans les styles, ou tape # suivi d’un espace en début de ligne.'],
      ['Comment chercher dans tout le classeur ?', 'Appuie sur Ctrl+Maj+F.'],
      ['Comment retrouver une commande ?', 'Appuie sur Alt+Q et tape son nom.'],
    ]],
    ['Images, dessins et formes', [
      ['Comment rogner une image, un dessin ou une forme ?', 'Clic droit sur l’objet > Rogner, puis tire les 8 poignées.'],
      ['Puis-je annuler un rognage ?', 'Oui avec Ctrl+Z. Pour un dessin ou une forme, clic droit > « Annuler le rognage » le fait aussi plus tard. Une image rognée perd la partie retirée.'],
      ['Comment dessiner ?', 'Ouvre l’onglet « Dessin » ou appuie sur Ctrl+Maj+D.'],
    ]],
  ]],
  ['Réviser', [
    ['Caches et mode révision', [
      ['Comment masquer un passage à apprendre ?', 'Sélectionne-le puis clique sur « Masquer pour réviser ».'],
      ['Comment tout révéler ?', 'Utilise « Tout révéler » dans la barre du bas.'],
    ]],
  ]],
  ['Compte, sécurité et IA', [
    ['Compte', [
      ['À quoi sert le compte ?', 'À envoyer des cours entre tes appareils et à des amis. L’application fonctionne sans compte.'],
      ['Où changer mon pseudo ?', 'Sur le site, depuis « Gérer le compte ».'],
    ]],
    ['Mots de passe', [
      ['J’ai oublié le mot de passe d’un cours', 'Il ne peut pas être récupéré : un cours protégé est chiffré.'],
      ['Pourquoi mon mot de passe est-il refusé après plusieurs essais ?', 'Après trois essais manqués, rouvre l’application pour réessayer.'],
    ]],
    ['Assistant IA', [
      ['Comment activer l’assistant IA ?', 'Dans Paramètres > IA, choisis Groq, Gemini ou OpenRouter et colle ta clé API.'],
    ]],
  ]],
  ['Dépannage', [
    ['Fonctions et affichage', [
      ['Pourquoi une fonction est-elle grisée ?', 'Elle a été bloquée par l’administrateur du site.'],
      ['Comment changer de thème ?', 'Dans Paramètres > Apparence, ou avec le bouton de thème de l’onglet « Affichage ».'],
    ]],
  ]],
];

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();

/** Bloc dépliable : le glissement et le fondu sont faits en CSS, à l'ouverture comme à la fermeture. */
function fold(className, title, ...content) {
  const head = h('button', { type: 'button', class: 'acc-head', 'aria-expanded': 'false' }, h('span', {}, title), h('i', { class: 'acc-arrow', 'aria-hidden': 'true' }));
  const el = h('div', { class: `acc ${className}` }, head, h('div', { class: 'acc-body' }, h('div', { class: 'acc-clip' }, h('div', { class: 'acc-pad' }, ...content))));
  el.open = (on) => {
    el.classList.toggle('open', on);
    head.setAttribute('aria-expanded', String(on));
  };
  head.addEventListener('click', () => el.open(!el.classList.contains('open')));
  return el;
}

const searchBox = (label) => h('input', { type: 'search', class: 'input help-search', placeholder: label, 'aria-label': label });

/** Filtre une liste de catégories ; renvoie le nombre de questions gardées. */
function filter(categories, query) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  let total = 0;
  for (const cat of categories) {
    let inCat = 0;
    for (const sub of cat.querySelectorAll('.help-sub')) {
      let inSub = 0;
      for (const q of sub.querySelectorAll('.help-q')) {
        // la question, la réponse et les noms de rubrique comptent
        const text = norm(`${cat.firstChild.textContent} ${sub.firstChild.textContent} ${q.textContent}`);
        const show = words.every((w) => text.includes(w));
        q.hidden = !show;
        if (show) inSub++;
      }
      sub.hidden = !inSub;
      if (words.length) sub.open(inSub > 0);
      inCat += inSub;
    }
    cat.hidden = words.length > 0 && !inCat && !cat.dataset.searching;
    if (words.length && inCat) cat.open(true);
    total += inCat;
  }
  return total;
}

export function quickFaq() {
  const empty = h('p', { class: 'set-note', hidden: true }, 'Aucune question ne correspond.');
  const categories = FAQ.map(([name, subs]) => {
    const local = searchBox(`Rechercher dans « ${name} »`);
    const none = h('p', { class: 'set-note', hidden: true }, 'Aucune question ne correspond.');
    const cat = fold('help-cat', name, local, none,
      ...subs.map(([sub, items]) => fold('help-sub', sub, ...items.map(([q, a]) => fold('help-q', q, h('p', { class: 'help-a' }, a))))));
    local.addEventListener('input', () => {
      cat.dataset.searching = local.value ? '1' : '';
      none.hidden = filter([cat], local.value) > 0;
      if (!local.value) cat.querySelectorAll('.help-sub').forEach((s) => s.open(false));
    });
    return cat;
  });
  const global = searchBox('Rechercher dans toute la FAQ');
  global.addEventListener('input', () => {
    categories.forEach((cat) => {
      const local = cat.querySelector('.help-search');
      local.value = '';
      local.hidden = !!global.value;
      cat.dataset.searching = '';
      cat.querySelector('.acc-pad > .set-note').hidden = true;
    });
    empty.hidden = filter(categories, global.value) > 0;
    if (!global.value) categories.forEach((cat) => [cat, ...cat.querySelectorAll('.acc')].forEach((x) => x.open(false)));
  });
  return h('div', { class: 'help-faq' }, global, empty, ...categories);
}
