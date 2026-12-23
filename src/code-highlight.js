// Coloration des blocs de code : des décorations seulement, le document enregistré ne change pas.
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { common, createLowlight } from 'lowlight';

const lowlight = createLowlight(common);
const cache = new WeakMap();

/** Liste { from, to, className } relative au début du bloc. */
function ranges(node) {
  if (cache.has(node)) return cache.get(node);
  const code = node.textContent;
  const lang = node.attrs.language;
  const tree = lang && lowlight.registered(lang) ? lowlight.highlight(lang, code) : lowlight.highlightAuto(code);
  const out = [];
  let at = 0;
  const walk = (n, classes) => {
    if (n.type === 'text') {
      if (classes.length) out.push({ from: at, to: at + n.value.length, className: classes.join(' ') });
      at += n.value.length;
      return;
    }
    const next = n.properties?.className ? [...classes, ...n.properties.className] : classes;
    (n.children || []).forEach((c) => walk(c, next));
  };
  walk(tree, []);
  cache.set(node, out);
  return out;
}

function decorate(doc) {
  const list = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock') return true;
    // très longs blocs : pas de coloration, pour que la saisie reste fluide
    if (node.content.size <= 20000) {
      for (const r of ranges(node)) list.push(Decoration.inline(pos + 1 + r.from, pos + 1 + r.to, { class: r.className }));
    }
    return false;
  });
  return DecorationSet.create(doc, list);
}

const key = new PluginKey('codeHighlight');
export const CodeHighlight = Extension.create({
  name: 'codeHighlight',
  addProseMirrorPlugins: () => [
    new Plugin({
      key,
      state: {
        init: (_, { doc }) => decorate(doc),
        apply: (tr, old) => (tr.docChanged ? decorate(tr.doc) : old),
      },
      props: { decorations: (state) => key.getState(state) },
    }),
  ],
});
