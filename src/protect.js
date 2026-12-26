// Protection contre les modifications accidentelles : une marque sur le texte (aucun effet sur la mise en page).
import { Extension, Mark } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

const scan = (doc) => {
  const runs = [];
  let sheet = false;
  doc.descendants((node) => {
    if (node.attrs.locked) runs.push(JSON.stringify(node.toJSON()));
    if (!node.isTextblock) return true;
    let run = '';
    node.forEach((child) => {
      const mark = child.marks.find((m) => m.type.name === 'lock');
      if (mark) {
        sheet ||= !!mark.attrs.sheet;
        run += child.text || JSON.stringify(child.toJSON());
      } else if (run) {
        runs.push(run);
        run = '';
      }
    });
    if (run) runs.push(run);
    return !!node.attrs.locked;
  });
  return { runs, sheet };
};

/** Vrai si chaque passage protégé se retrouve intact. */
export function keepsLocked(before, after) {
  const old = scan(before);
  if (old.sheet) return false;
  const rest = scan(after).runs;
  return old.runs.every((run) => {
    const i = rest.indexOf(run);
    if (i >= 0) rest.splice(i, 1);
    return i >= 0;
  });
}

export const LockMark = Mark.create({
  name: 'lock',
  inclusive: false,
  addAttributes: () => ({ sheet: { default: false } }),
  parseHTML: () => [{ tag: 'span[data-locked]' }],
  renderHTML: () => ['span', { 'data-locked': 'true' }, 0],
});

export const Protect = Extension.create({
  name: 'protect',
  addExtensions: () => [LockMark],
  addGlobalAttributes: () => [{ types: ['tableCell', 'tableHeader', 'codeBlock'], attributes: { locked: { default: null, keepOnSplit: false, renderHTML: (a) => (a.locked ? { 'data-locked': 'true' } : {}) } } }],
  addProseMirrorPlugins: () => [new Plugin({ filterTransaction: (tr, state) => !tr.docChanged || !!tr.getMeta('protect') || keepsLocked(state.doc, tr.doc) })],
});

/** "selection" (texte sélectionné ou cellules) ou "sheet". Renvoie true si protégé, null si rien n'est sélectionné. */
export function toggleProtection(editor, scope) {
  const { state, view } = editor;
  const { selection, doc, schema } = state;
  const type = schema.marks.lock;
  const tr = state.tr.setMeta('protect', true);
  let lock;
  const setNode = (node, pos, on) => tr.setNodeMarkup(pos, undefined, { ...node.attrs, locked: on ? 'true' : null });
  if (scope === 'sheet') {
    lock = !scan(doc).sheet;
    tr.removeMark(0, doc.content.size, type);
    if (lock) tr.addMark(0, doc.content.size, type.create({ sheet: true }));
    doc.descendants((node, pos) => { if ('locked' in node.attrs && (node.type.name === 'codeBlock' || !lock)) setNode(node, pos, lock); });
  } else if (selection.forEachCell) {
    const cells = [];
    selection.forEachCell((node, pos) => cells.push([node, pos]));
    lock = !cells.every(([node]) => node.attrs.locked);
    cells.forEach(([node, pos]) => setNode(node, pos, lock));
  } else {
    if (selection.empty) return null;
    lock = !doc.rangeHasMark(selection.from, selection.to, type);
    if (lock) tr.addMark(selection.from, selection.to, type.create());
    else tr.removeMark(selection.from, selection.to, type);
  }
  view.dispatch(tr);
  return lock;
}
