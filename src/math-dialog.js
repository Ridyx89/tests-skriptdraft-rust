import katex from 'katex';
import { openModal, h } from './modal.js';

const PALETTE = [
  ['\\frac{a}{b}', '\\frac{}{}', 3, 'Fraction'],
  ['x^{n}', '^{}', 1, 'Puissance'],
  ['x_{i}', '_{}', 1, 'Indice'],
  ['\\sqrt{x}', '\\sqrt{}', 1, 'Racine carrée'],
  ['\\sqrt[n]{x}', '\\sqrt[]{}', 3, 'Racine n-ième'],
  ['\\vec{u}', '\\vec{}', 1, 'Vecteur'],
  ['\\overrightarrow{AB}', '\\overrightarrow{}', 1, 'Vecteur AB'],
  ['\\pi', '\\pi ', 0, 'Pi'],
  ['\\Delta', '\\Delta ', 0, 'Delta'],
  ['\\alpha', '\\alpha ', 0, 'Alpha'],
  ['\\theta', '\\theta ', 0, 'Thêta'],
  ['\\times', '\\times ', 0, 'Multiplié'],
  ['\\div', '\\div ', 0, 'Divisé'],
  ['\\pm', '\\pm ', 0, 'Plus ou moins'],
  ['\\leq', '\\leq ', 0, 'Inférieur ou égal'],
  ['\\geq', '\\geq ', 0, 'Supérieur ou égal'],
  ['\\neq', '\\neq ', 0, 'Différent'],
  ['\\approx', '\\approx ', 0, 'Environ'],
  ['\\infty', '\\infty ', 0, 'Infini'],
  ['\\to', '\\to ', 0, 'Flèche'],
  ['\\Rightarrow', '\\Rightarrow ', 0, 'Implique'],
  ['\\Leftrightarrow', '\\Leftrightarrow ', 0, 'Équivaut'],
  ['\\in', '\\in ', 0, 'Appartient'],
  ['\\mathbb{R}', '\\mathbb{R}', 0, 'Réels'],
  ['\\sum_{i=1}^{n}', '\\sum_{i=1}^{n} ', 0, 'Somme'],
  ['\\int_{a}^{b}', '\\int_{a}^{b} ', 0, 'Intégrale'],
  ['\\lim_{x \\to 0}', '\\lim_{x \\to } ', 2, 'Limite'],
  ['(\\,)', '\\left(  \\right)', 8, 'Parenthèses'],
  ['\\begin{cases}a\\\\b\\end{cases}', '\\begin{cases}  \\\\  \\end{cases}', 17, 'Système'],
  ['\\overline{AB}', '\\overline{}', 1, 'Trait au-dessus'],
  ['\\widehat{ABC}', '\\widehat{}', 1, 'Angle (chapeau)'],
  ['\\binom{n}{k}', '\\binom{}{}', 3, 'Combinaison'],
  ['\\left|x\\right|', '\\left|  \\right|', 8, 'Valeur absolue'],
  ['\\sin', '\\sin ', 0, 'Sinus'],
  ['\\cos', '\\cos ', 0, 'Cosinus'],
  ['\\tan', '\\tan ', 0, 'Tangente'],
  ['\\ln', '\\ln ', 0, 'Logarithme népérien'],
  ['\\exp', '\\exp ', 0, 'Exponentielle'],
  ['\\cup', '\\cup ', 0, 'Union'],
  ['\\cap', '\\cap ', 0, 'Intersection'],
  ['\\emptyset', '\\emptyset ', 0, 'Ensemble vide'],
  ['\\forall', '\\forall ', 0, 'Pour tout'],
  ['\\exists', '\\exists ', 0, 'Il existe'],
  ['\\perp', '\\perp ', 0, 'Perpendiculaire'],
  ['\\parallel', '\\parallel ', 0, 'Parallèle'],
  ['\\ce{}', '\\text{}', 1, 'Texte normal'],
];

export function openMathDialog({ latex = '', block = false, editing = false }) {
  return new Promise((resolve) => {
    let isBlock = block;
    const ta = h('textarea', { class: 'input math-input', rows: '3', spellcheck: 'false', placeholder: 'Ex : \\frac{1}{2} x^2 + \\sqrt{3}' });
    ta.value = latex;
    const preview = h('div', { class: 'math-preview' });
    const err = h('div', { class: 'math-error' });

    const render = () => {
      const src = ta.value.trim();
      err.textContent = '';
      if (!src) {
        preview.innerHTML = '<span class="math-empty">L\'aperçu de ta formule s\'affichera ici</span>';
        return;
      }
      try {
        katex.render(src, preview, { displayMode: true, throwOnError: true, strict: false, maxSize: 20, maxExpand: 1000 });
      } catch (e) {
        katex.render(src, preview, { displayMode: true, throwOnError: false, strict: false, maxSize: 20, maxExpand: 1000 });
        err.textContent = 'Formule incomplète : ' + String(e.message || e).replace('KaTeX parse error: ', '');
      }
    };
    ta.addEventListener('input', render);

    const pal = h('div', { class: 'math-palette' });
    for (const [label, code, back, title] of PALETTE) {
      const b = h('button', { class: 'math-key', title, type: 'button' });
      if (label === '\\ce{}') b.textContent = 'abc';
      else katex.render(label, b, { throwOnError: false });
      b.addEventListener('click', () => {
        const s = ta.selectionStart;
        const e = ta.selectionEnd;
        const sel = ta.value.slice(s, e);
        let ins = code;
        let caret = s + code.length - back;
        if (sel && back > 0) {
          ins = code.slice(0, code.length - back) + sel + code.slice(code.length - back);
          caret = s + ins.length - (back > 1 ? 1 : 0);
        }
        ta.setRangeText(ins, s, e, 'end');
        ta.selectionStart = ta.selectionEnd = Math.min(caret, ta.value.length);
        ta.focus();
        render();
      });
      pal.append(b);
    }

    const fTop = h('input', { class: 'input sm', placeholder: 'Haut', spellcheck: 'false' });
    const fBot = h('input', { class: 'input sm', placeholder: 'Bas', spellcheck: 'false' });
    const fNeg = h('input', { type: 'checkbox' });
    const fBtn = h('button', { class: 'top-btn sm', type: 'button', title: 'Insère \\frac{haut}{bas} à la position du curseur' }, 'Insérer');
    fBtn.onclick = () => {
      const s = ta.selectionStart;
      const e = ta.selectionEnd;
      ta.setRangeText(`${fNeg.checked ? '-' : ''}\\frac{${fTop.value.trim()}}{${fBot.value.trim()}}`, s, e, 'end');
      ta.focus();
      render();
    };
    const fracRow = h('div', { class: 'frac-row' }, h('span', { class: 'frac-lab' }, 'Fraction :'), h('label', { class: 'chk', title: 'Signe − devant la barre de fraction' }, fNeg, '−'), h('div', { class: 'frac-mini' }, fTop, h('div', { class: 'frac-mini-bar' }), fBot), fBtn);

    const modeInline = h('button', { class: 'seg', type: 'button' }, 'Dans la ligne');
    const modeBlock = h('button', { class: 'seg', type: 'button' }, 'Centrée (bloc)');
    const syncMode = () => {
      modeInline.classList.toggle('on', !isBlock);
      modeBlock.classList.toggle('on', isBlock);
    };
    modeInline.onclick = () => {
      isBlock = false;
      syncMode();
    };
    modeBlock.onclick = () => {
      isBlock = true;
      syncMode();
    };
    syncMode();

    const help = h(
      'div',
      { class: 'math-help' },
      'Astuce : sélectionne un morceau de formule puis clique sur un bouton pour l\'entourer. ',
      h('kbd', {}, 'Ctrl'),
      ' + ',
      h('kbd', {}, 'Entrée'),
      ' pour valider.'
    );

    const body = h('div', { class: 'math-dialog' }, h('div', { class: 'seg-group' }, modeInline, modeBlock), pal, fracRow, ta, preview, err, help);

    const submit = (close) => {
      const v = ta.value.trim();
      if (!v) return ta.focus();
      close({ latex: v, block: isBlock });
    };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        submit(m.close);
      }
    });

    const actions = [];
    if (editing) actions.push({ label: 'Supprimer', danger: true, left: true, run: (close) => close({ delete: true }) });
    actions.push({ label: 'Annuler', run: (close) => close(null) }, { label: editing ? 'Mettre à jour' : 'Insérer', primary: true, run: submit });

    const m = openModal({ title: editing ? 'Modifier la formule' : 'Insérer une formule', body, wide: true, onClose: resolve, actions });
    render();
    setTimeout(() => {
      ta.focus();
      ta.selectionStart = ta.selectionEnd = ta.value.length;
    }, 30);
  });
}
