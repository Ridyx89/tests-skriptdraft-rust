import { blocked } from '../feature-lock.js';
import { insertImageFiles, PAGE } from '../editor.js';
import { closePopover, icon, popover } from '../toolbar.js';
import { confirmModal, h, promptModal, toast } from '../modal.js';
import { editor } from './core.js';
import katex from 'katex';
import { openDrawing } from '../drawing.js';
import { openMathDialog } from '../math-dialog.js';

export function pickImage() {
  if (blocked('pick-image')) return;
  const input = h('input', { type: 'file', accept: 'image/*', multiple: 'true' });
  input.addEventListener('change', async () => {
    const files = [...input.files];
    if (!files.length) return;
    
    const notImages = files.filter((f) => !(f.type || '').startsWith('image/'));
    if (notImages.length) toast(`Fichier${notImages.length > 1 ? 's' : ''} ignoré${notImages.length > 1 ? 's' : ''} (pas une image) : ${notImages.slice(0, 3).map((f) => f.name).join(', ')}`, 'warning');
    await insertImageFiles(editor, files);
  });
  input.click();
}

export async function insertMath(prefill) {
  if (blocked('math-new')) return;
  const { from, to, empty } = editor.state.selection;
  const selected = empty ? '' : editor.state.doc.textBetween(from, to, ' ');
  const res = await openMathDialog({ latex: prefill || selected, block: false });
  editor.commands.focus();
  if (!res || res.delete) return;
  const chain = editor.chain().focus();
  if (!empty) chain.deleteSelection();
  if (res.block) chain.insertBlockMath({ latex: res.latex });
  else chain.insertInlineMath({ latex: res.latex });
  chain.run();
}

export async function editMath({ latex, pos, block }) {
  if (blocked('math-edit')) return;
  const res = await openMathDialog({ latex, block, editing: true });
  if (!res) return editor.chain().focus().setTextSelection(Math.min(pos + 1, editor.state.doc.content.size)).run();
  const chain = editor.chain().setNodeSelection(pos);
  if (res.delete) {
    chain.deleteSelection().focus().run();
    return;
  }
  if (res.block === block) {
    if (block) chain.updateBlockMath({ latex: res.latex, pos });
    else chain.updateInlineMath({ latex: res.latex, pos });
    chain.setTextSelection(pos + 1);
  } else {
    chain.deleteSelection();
    if (res.block) chain.insertBlockMath({ latex: res.latex });
    else chain.insertInlineMath({ latex: res.latex });
  }
  chain.focus().run();
}

export const linePx = () => (PAGE.LINE * 96) / 25.4;

export async function newDrawing(tool) {
  if (blocked('drawing-new')) return;
  const res = await openDrawing({ tool, linePx: linePx() });
  editor.commands.focus();
  if (res && !res.delete) editor.chain().focus().insertDrawing({ svg: res.svg, w: res.w, h: res.h }).run();
}

export async function editDrawingAt(pos) {
  if (blocked('drawing-edit')) return;
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== 'drawing') return;
  const res = await openDrawing({ svg: node.attrs.svg, w: node.attrs.w, h: node.attrs.h, linePx: linePx(), editing: true, tool: 'select' });
  if (!res) return;
  const chain = editor.chain().setNodeSelection(pos);
  if (res.delete) chain.deleteSelection().focus().run();
  else {
    // le dessin est recadré sur son contenu : on garde l'échelle d'affichage choisie par l'utilisateur
    const k = node.attrs.dw && node.attrs.w ? node.attrs.dw / node.attrs.w : null;
    const next = { ...node.attrs, crop: null, svg: res.svg, w: res.w, h: res.h, dw: k ? Math.round(res.w * k) : null, dh: k && node.attrs.dh ? Math.round(res.h * k) : null };
    chain.command(({ tr }) => (tr.setNodeMarkup(pos, undefined, next), true)).focus().run();
  }
}

export const editDrawing = () => {
  const sel = editor.state.selection;
  if (sel.node && sel.node.type.name === 'drawing') editDrawingAt(sel.from);
  else toast('Sélectionne d\'abord un dessin (clic dessus)');
};

export function fractionPopover(anchor) {
  if (blocked('fraction')) return;
  const top = h('input', { class: 'input sm', placeholder: 'Haut (numérateur)', spellcheck: 'false' });
  const bottom = h('input', { class: 'input sm', placeholder: 'Bas (dénominateur)', spellcheck: 'false' });
  const prev = h('div', { class: 'frac-preview' });
  let asBlock = false;
  const neg = h('input', { type: 'checkbox' });
  const negLab = h('label', { class: 'chk', title: 'Ajoute un signe − devant la barre de fraction' }, neg, 'Signe − devant la barre');
  const latex = () => `${neg.checked ? '-' : ''}\\frac{${top.value.trim() || '\\phantom{x}'}}{${bottom.value.trim() || '\\phantom{x}'}}`;
  const render = () => katex.render(latex(), prev, { throwOnError: false, displayMode: true });
  top.oninput = bottom.oninput = neg.onchange = render;
  const seg = h('div', { class: 'seg-group' });
  const a = h('button', { class: 'seg on', type: 'button' }, 'Dans la ligne');
  const b = h('button', { class: 'seg', type: 'button' }, 'Centrée');
  a.onclick = () => ((asBlock = false), a.classList.add('on'), b.classList.remove('on'));
  b.onclick = () => ((asBlock = true), b.classList.add('on'), a.classList.remove('on'));
  seg.append(a, b);
  const ok = h('button', { class: 'top-btn primary', type: 'button' }, 'Insérer la fraction');
  const go = () => {
    closePopover();
    const c = editor.chain().focus();
    if (asBlock) c.insertBlockMath({ latex: latex() }).run();
    else c.insertInlineMath({ latex: latex() }).run();
  };
  ok.onclick = go;
  [top, bottom].forEach((i) => i.addEventListener('keydown', (e) => e.key === 'Enter' && go()));
  const box = h('div', { class: 'frac-pop' }, h('div', { class: 'pop-title' }, 'Fraction'), top, h('div', { class: 'frac-bar' }), bottom, negLab, prev, seg, ok);
  popover(anchor, box);
  render();
  top.focus();
}

export const SYMBOLS = {
  Maths: ['÷', '⁄', '∕', '―', '─', '×', '±', '∓', '≤', '≥', '≠', '≈', '≡', '∞', '√', '∛', '∑', '∏', '∫', '∂', '∇', '∈', '∉', '⊂', '⊃', '∪', '∩', '∅', '∀', '∃', '∴', '∵', '°', '′', '″', '‰', '½', '⅓', '¼', '¾', '⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉', 'ℝ', 'ℕ', 'ℤ', 'ℚ', 'ℂ', '∥', '⊥', '∠', '△'],
  Grec: ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ', 'λ', 'μ', 'π', 'ρ', 'σ', 'τ', 'φ', 'χ', 'ψ', 'ω', 'Γ', 'Δ', 'Θ', 'Λ', 'Π', 'Σ', 'Φ', 'Ψ', 'Ω'],
  Flèches: ['→', '←', '↑', '↓', '↔', '⇒', '⇐', '⇔', '↦', '↗', '↘', '↙', '↖', '⟶', '⟵', '⇄', '↩', '↪', '➜', '➤'],
  Texte: ['«', '»', '“', '”', '‘', '’', '…', '–', '—', '•', '·', '§', '¶', '©', '®', '™', '€', '£', '$', '¥', '¢', '№', '†', '‡', '¿', '¡', 'œ', 'Œ', 'æ', 'Æ', 'ç', 'Ç'],
  Divers: ['✓', '✗', '✔', '✘', '★', '☆', '♥', '♦', '♣', '♠', '☀', '☁', '☂', '⚠', '⚡', '✎', '✂', '☎', '✉', '♪', '☺', '☹', '⚑', '⚙', '⌛', '⏰'],
};

export function symbolsPopover(anchor) {
  const grid = h('div', { class: 'glyph-grid big' });
  const tabs = h('div', { class: 'seg-group wrap' });
  const show = (cat) => {
    tabs.querySelectorAll('.seg').forEach((b) => b.classList.toggle('on', b.textContent === cat));
    grid.replaceChildren(
      ...SYMBOLS[cat].map((ch) => {
        const g = h('button', { class: 'glyph', type: 'button', title: ch }, ch);
        g.addEventListener('mousedown', (e) => e.preventDefault());
        g.onclick = () => editor.chain().focus().insertContent(ch).run();
        return g;
      })
    );
  };
  for (const cat of Object.keys(SYMBOLS)) tabs.append(h('button', { class: 'seg', type: 'button', onclick: () => show(cat) }, cat));
  const frac = h('button', { class: 'top-btn', type: 'button' }, icon('Divide'), 'Fraction (haut / bas au choix)…');
  frac.onclick = () => fractionPopover(anchor);
  popover(anchor, h('div', { class: 'sym-pop' }, h('div', { class: 'pop-title' }, 'Caractères spéciaux'), frac, tabs, grid));
  show('Maths');
}

export async function insertLink() {
  if (editor.isActive('link')) {
    const href = editor.getAttributes('link').href || '';
    const ok = await confirmModal('Lien', `Adresse : ${href}`, 'Retirer le lien');
    if (ok) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    return;
  }
  const url = await promptModal('Adresse du lien', 'https://', 'https://…');
  if (!url) return;
  const href = /^[a-z]+:/i.test(url) ? url : `https://${url}`;
  const { empty } = editor.state.selection;
  if (empty) editor.chain().focus().insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href } }] }).run();
  else editor.chain().focus().setLink({ href }).run();
}

export function insertDate() {
  if (blocked('date')) return;
  const t = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  editor.chain().focus().insertContent(t.charAt(0).toUpperCase() + t.slice(1)).run();
}

export function insertToc() {
  if (blocked('toc')) return;
  if (editor.schema.nodes.tableOfContents) {
    editor.chain().focus().insertContent([{ type: 'tableOfContents' }, { type: 'paragraph' }]).run();
    return;
  }
  const items = [];
  editor.state.doc.forEach((n) => n.type.name === 'heading' && n.textContent.trim() && items.push({ level: n.attrs.level, text: n.textContent.trim() }));
  if (!items.length) return toast('Ajoute des titres (Titre 1, 2, 3) pour créer un sommaire');
  const content = [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Sommaire' }] }, ...items.map((i) => ({ type: 'paragraph', attrs: { indent: i.level - 1 }, content: [{ type: 'text', text: i.text }] })), { type: 'paragraph' }];
  editor.chain().focus().insertContent(content).run();
}

export function changeCase(mode) {
  if (blocked(`case:${mode}`)) return;
  const { from, to, empty } = editor.state.selection;
  if (empty) return toast('Sélectionne du texte d\'abord');
  const conv = (t) => {
    if (mode === 'upper') return t.toUpperCase();
    if (mode === 'lower') return t.toLowerCase();
    if (mode === 'title') return t.toLowerCase().replace(/(^|[\s'’\-(«"])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase());
    return t.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_m, a, b) => a + b.toUpperCase());
  };
  const jobs = [];
  editor.state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.isText) {
      const s = Math.max(from, pos);
      const e = Math.min(to, pos + node.nodeSize);
      jobs.push({ s, e, text: conv(node.text.slice(s - pos, e - pos)), marks: node.marks });
    }
  });
  const tr = editor.state.tr;
  for (const j of jobs.reverse()) tr.replaceWith(j.s, j.e, editor.schema.text(j.text, j.marks));
  editor.view.dispatch(tr);
  editor.commands.focus();
}

export let painterMarks = null;
export let painterLocked = false;
let painterBtn = null;
let painterHooked = false;

const applyPainter = (from, to) => {
  if (!painterMarks || from === to) return;
  editor.chain().focus().command(({ tr, state }) => {
    state.doc.nodesBetween(from, to, (node, pos) => node.isText && tr.removeMark(Math.max(from, pos), Math.min(to, pos + node.nodeSize)));
    for (const m of painterMarks) tr.addMark(from, to, m);
    return true;
  }).run();
};

const releasePainter = () => {
  painterMarks = null;
  painterLocked = false;
  if (painterBtn) painterBtn.classList.remove('painting', 'locked');
};

export function formatPainter(btn) {
  painterBtn = btn;
  const { from, to, empty, $from } = editor.state.selection;
  if (painterLocked) return releasePainter();
  if (!painterMarks) {
    painterMarks = empty ? [...($from.marks() || [])] : [...editor.state.doc.resolve(from + 1).marks()];
    btn.classList.add('painting');
    toast('Mise en forme copiée : sélectionne un autre texte puis clique à nouveau sur le pinceau (double-clic = pinceau verrouillé)');
    return;
  }
  if (!empty) applyPainter(from, to);
  releasePainter();
}

/** Double-clic sur le pinceau : verrouille la mise en forme pour l'appliquer en rafale (Échap pour arrêter). */
export function lockPainter(btn) {
  painterBtn = btn;
  const { from, empty, $from } = editor.state.selection;
  if (!painterMarks) painterMarks = empty ? [...($from.marks() || [])] : [...editor.state.doc.resolve(from + 1).marks()];
  painterLocked = true;
  btn.classList.add('painting', 'locked');
  toast('Pinceau verrouillé : sélectionne autant de passages que tu veux (Échap ou nouveau clic pour arrêter)');
  if (painterHooked) return;
  painterHooked = true;
  editor.view.dom.addEventListener('mouseup', () => {
    if (!painterLocked) return;
    setTimeout(() => {
      const { from: f, to: t, empty: e } = editor.state.selection;
      if (!e) applyPainter(f, t);
    }, 0);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (painterLocked || painterMarks)) releasePainter();
  });
}
