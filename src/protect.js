// Protection de cellules, de blocs ou de toute la feuille contre les modifications accidentelles.
import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

const lockedNodes = (doc) => {
  const out = [];
  doc.descendants((node) => {
    if (node.attrs.locked) out.push(node);
  });
  return out;
};
export const sheetLocked = (doc) => doc.childCount > 0 && Array.from({ length: doc.childCount }, (_, i) => doc.child(i)).every((n) => n.attrs.locked);

/** Vrai si chaque élément protégé se retrouve intact après la modification. */
export function keepsLocked(before, after) {
  if (sheetLocked(before)) return false;
  const rest = lockedNodes(after);
  return lockedNodes(before).every((node) => {
    const i = rest.findIndex((other) => other.eq(node));
    if (i < 0) return false;
    rest.splice(i, 1);
    return true;
  });
}

export const Protect = Extension.create({
  name: 'protect',
  addGlobalAttributes() {
    const types = this.extensions.filter((e) => e.type === 'node' && !['doc', 'text'].includes(e.name)).map((e) => e.name);
    return [{
      types,
      attributes: {
        locked: {
          default: null,
          keepOnSplit: false,
          parseHTML: (el) => el.getAttribute('data-locked'),
          renderHTML: (a) => (a.locked ? { 'data-locked': 'true' } : {}),
        },
      },
    }];
  },
  addProseMirrorPlugins: () => [
    new Plugin({ filterTransaction: (tr, state) => !tr.docChanged || !!tr.getMeta('protect') || keepsLocked(state.doc, tr.doc) }),
  ],
});

/** Protège ou libère : "selection" (cellules ou blocs) ou "sheet" (toute la feuille). */
export function toggleProtection(editor, scope) {
  const { state, view } = editor;
  const { selection, doc } = state;
  const targets = new Map();
  if (scope === 'sheet') {
    doc.forEach((node, pos) => targets.set(pos, node));
    // libérer la feuille enlève aussi toutes les protections de détail
    if (sheetLocked(doc)) doc.descendants((node, pos) => void (node.attrs.locked && targets.set(pos, node)));
  } else if (selection.forEachCell) {
    selection.forEachCell((node, pos) => targets.set(pos, node));
  } else {
    const { $from } = selection;
    let d = $from.depth;
    while (d > 0 && !['tableCell', 'tableHeader'].includes($from.node(d).type.name)) d--;
    if (d) targets.set($from.before(d), $from.node(d));
    else doc.forEach((node, pos) => pos <= selection.to && pos + node.nodeSize >= selection.from && targets.set(pos, node));
  }
  const lock = ![...targets.values()].every((n) => n.attrs.locked);
  const tr = state.tr.setMeta('protect', true);
  targets.forEach((node, pos) => {
    if (!node.isText && 'locked' in node.attrs) tr.setNodeMarkup(pos, undefined, { ...node.attrs, locked: lock ? 'true' : null });
  });
  view.dispatch(tr);
  return lock;
}
