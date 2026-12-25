// Mode simplifié : ce que la 1.0.0 ne connaît pas est mis de côté à la lecture, puis rendu à l'enregistrement.
import { Node, Mark } from '@tiptap/core';

const label = (json) => (json.text || (json.content || []).map(label).join(' ')).trim();
const view = (tag) => ({ node }) => {
  const json = JSON.parse(node.attrs.json);
  const dom = document.createElement(tag);
  dom.contentEditable = 'false';
  if (json.attrs?.src) {
    const img = document.createElement('img');
    img.src = json.attrs.src;
    img.style.maxWidth = '100%';
    if (json.attrs.width) img.style.width = `${parseInt(json.attrs.width, 10)}px`;
    dom.append(img);
  } else dom.textContent = label(json) || '[élément disponible en mode classique]';
  return { dom };
};
const kept = (name, inline, tag) => Node.create({
  name, atom: true, inline, group: inline ? 'inline' : 'block',
  addAttributes: () => ({ json: { default: '{}' } }),
  parseHTML: () => [{ tag: `${tag}[data-${name.toLowerCase()}]` }],
  renderHTML: ({ node }) => [tag, { [`data-${name.toLowerCase()}`]: '', json: node.attrs.json }],
  addNodeView: () => view(tag),
});
export const KeptBlock = kept('keptBlock', false, 'div');
export const KeptInline = kept('keptInline', true, 'span');
export const KeptMark = Mark.create({
  name: 'keptMark', inclusive: false, excludes: '',
  addAttributes: () => ({ json: { default: '{}' } }),
  renderHTML: () => ['span', 0],
});

const used = (v) => v !== null && v !== undefined && v !== false && v !== '';

export function toClassic(json, schema, inline = false) {
  const type = schema.nodes[json.type];
  const extra = type && Object.keys(json.attrs || {}).some((k) => !(k in type.spec.attrs || {}) && used(json.attrs[k]));
  // inconnu, ou image / formule portant des données récentes (dessin…) : figé tel quel
  if (!type || (extra && type.isAtom)) return { type: inline || type?.isInline ? 'keptInline' : 'keptBlock', attrs: { json: JSON.stringify(json) } };
  const out = { ...json };
  if (json.marks) out.marks = json.marks.map((m) => (schema.marks[m.type] ? m : { type: 'keptMark', attrs: { json: JSON.stringify(m) } }));
  if (json.content) out.content = json.content.map((c) => toClassic(c, schema, type.inlineContent));
  return out;
}

export function fromClassic(json) {
  if (json.type === 'keptBlock' || json.type === 'keptInline') return JSON.parse(json.attrs.json);
  const out = { ...json };
  if (json.marks) out.marks = json.marks.map((m) => (m.type === 'keptMark' ? JSON.parse(m.attrs.json) : m));
  if (json.content) out.content = json.content.map(fromClassic);
  return out;
}
