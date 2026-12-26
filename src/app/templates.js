// Modèles de documents : galerie à la création d'un chapitre + modèles personnalisés (.modeles).
import { api, editor, state } from './core.js';
import { h, openModal, promptModal, toast, confirmModal } from '../modal.js';
import { snapshot } from './document.js';
import { icon } from '../toolbar.js';

const P = (text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : undefined });
const H = (level, text) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text }] });
const LI = (text) => ({ type: 'listItem', content: [P(text)] });
const UL = (...items) => ({ type: 'bulletList', content: items.map(LI) });
const FRAME = (color, ...content) => ({ type: 'frame', attrs: { color }, content });
const cell = (text, head) => ({ type: head ? 'tableHeader' : 'tableCell', content: [P(text)] });
const TABLE = (head, rows) => ({ type: 'table', content: [{ type: 'tableRow', content: head.map((t) => cell(t, true)) }, ...rows.map((r) => ({ type: 'tableRow', content: r.map((t) => cell(t, false)) }))] });

export const BUILTIN = [
  { id: 'blank', name: 'Page vierge', desc: 'Une feuille quadrillée, rien d’autre.', thumb: ['h', 's', 's'], content: () => [P('')] },
  {
    id: 'revision', name: 'Fiche de révision', desc: 'Définitions, formules essentielles, schéma et encadré « À retenir ».', thumb: ['h', 's', 'f', 's', 's'],
    content: () => [
      P('Matière : …   •   Date : …'),
      H(2, 'Définitions'), UL('Terme 1 : …', 'Terme 2 : …'),
      H(2, 'Formules essentielles'), P(''),
      H(2, 'Schéma'), P('(insère un dessin ou une image)'),
      FRAME('#e5484d', P('À retenir : …')),
      P(''),
    ],
  },
  {
    id: 'tp', name: 'Compte-rendu de TP', desc: 'Objectif, matériel, protocole, tableau de mesures, exploitation, conclusion.', thumb: ['h', 's', 's', 'f', 's'],
    content: () => [
      P('Nom : …   •   Date : …   •   Binôme : …'),
      H(2, 'Objectif'), P(''),
      H(2, 'Matériel'), UL('…', '…'),
      H(2, 'Protocole'), { type: 'orderedList', content: [LI('…'), LI('…')] },
      H(2, 'Tableau de mesures'), TABLE(['Mesure', 'Valeur', 'Incertitude'], [['…', '…', '…'], ['…', '…', '…'], ['…', '…', '…']]),
      H(2, 'Exploitation'), P(''),
      H(2, 'Conclusion'), P(''),
    ],
  },
  {
    id: 'dissert', name: 'Plan de dissertation / commentaire', desc: 'Accroche, problématique, plan détaillé I/II/III, ouverture.', thumb: ['h', 's', 's', 's', 's'],
    content: () => [
      H(2, 'Introduction'), P('Accroche : …'), P('Présentation du sujet : …'), P('Problématique : …'), P('Annonce du plan : …'),
      H(2, 'I. Première partie'), UL('A. …', 'B. …'),
      H(2, 'II. Deuxième partie'), UL('A. …', 'B. …'),
      H(2, 'III. Troisième partie'), UL('A. …', 'B. …'),
      H(2, 'Conclusion'), P('Bilan : …'), P('Ouverture : …'),
    ],
  },
];

/** Ouvre la galerie. Renvoie null si annulé, sinon { content?, custom? }. */
export function pickTemplate() {
  return new Promise(async (resolve) => {
    let customs = [];
    try {
      customs = await api.templatesList();
    } catch (_) {}
    let chosen = 'blank';
    const gallery = h('div', { class: 'tpl-gallery' });
    const draw = () => {
      gallery.replaceChildren();
      const card = (id, name, desc, thumb, del) => {
        const c = h('button', { class: `tpl-card ${chosen === id ? 'on' : ''}`, type: 'button', 'data-id': id },
          h('div', { class: 'tpl-thumb' }, ...thumb.map((k) => h('i', { class: k }))),
          h('b', {}, name), h('small', {}, desc));
        c.onclick = () => {
          chosen = id;
          draw();
        };
        c.ondblclick = () => document.querySelector('.modal-actions .primary, .modal .btn.primary, .modal button.primary')?.click();
        if (del) {
          const x = h('span', { class: 'tpl-del', title: 'Supprimer ce modèle' }, '×');
          x.onclick = async (e) => {
            e.stopPropagation();
            if (!(await confirmModal('Supprimer ce modèle', `Le modèle « ${name} » sera supprimé.`))) return;
            await api.templateDelete(name);
            customs = customs.filter((t) => t.name !== name);
            if (chosen === id) chosen = 'blank';
            draw();
          };
          c.append(x);
        }
        gallery.append(c);
      };
      BUILTIN.forEach((t) => card(t.id, t.name, t.desc, t.thumb, false));
      customs.forEach((t) => card(`custom:${t.name}`, t.name, 'Modèle personnalisé', ['h', 's', 's', 's'], true));
      // ajout manuel : importer un fichier .skdt (ou ancien .cahier) comme modèle
      const add = h('button', { class: 'tpl-card add', type: 'button', title: 'Ajouter un modèle depuis un fichier .skdt' }, icon('Plus'), h('b', {}, 'Ajouter un modèle'), h('small', {}, 'Importer un fichier .cahier'));
      add.onclick = () => {
        const inp = h('input', { type: 'file', accept: '.skdt,.cahier,application/json', style: 'display:none' });
        inp.onchange = async () => {
          try {
            const file = inp.files[0];
            const data = JSON.parse(await file.text());
            if (!data || !data.doc || data.doc.type !== 'doc') throw new Error('fichier .skdt invalide');
            const name = file.name.replace(/\.(skdt|cahier)$/i, '').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60) || 'Modèle';
            await api.templateSave(name, { ...data, kind: 'template', title: name });
            customs = await api.templatesList();
            chosen = `custom:${name}`;
            draw();
            toast(`Modèle « ${name} » ajouté ✓`);
          } catch (e) {
            toast(`Ajout impossible : ${e.message || e}`, 'error');
          }
          inp.remove();
        };
        document.body.append(inp);
        inp.click();
      };
      gallery.append(add);
    };
    draw();
    openModal({
      title: 'Nouveau chapitre — choisir un modèle',
      body: h('div', {}, gallery, h('p', { class: 'set-note' }, 'Astuce : « Fichier › Enregistrer ce cours comme modèle » ajoute ta propre mise en page à cette galerie.')),
      wide: true,
      onClose: async (v) => {
        if (v !== 'ok') return resolve(null);
        if (chosen.startsWith('custom:')) {
          try {
            return resolve({ custom: await api.templateRead(chosen.slice(7)) });
          } catch (_) {
            toast('Modèle illisible', 'error');
            return resolve({});
          }
        }
        const b = BUILTIN.find((t) => t.id === chosen);
        resolve({ content: b ? b.content : null });
      },
      actions: [{ label: 'Annuler', run: (close) => close(null) }, { label: 'Continuer', primary: true, run: (close) => close('ok') }],
    });
  });
}

/** Applique un modèle choisi à un document neuf (créé par newDocument). */
export function applyTemplate(data, tpl, title) {
  if (!tpl) return data;
  if (tpl.custom) {
    const c = tpl.custom;
    const content = JSON.parse(JSON.stringify((c.doc && c.doc.content) || []));
    if (content[0] && content[0].type === 'heading' && content[0].attrs && content[0].attrs.level === 1) content[0].content = [{ type: 'text', text: title }];
    data.doc = { type: 'doc', content: content.length ? content : data.doc.content };
    if (c.page) data.page = { ...data.page, ...c.page };
    if (c.font) data.font = c.font;
    if (c.writing) data.writing = c.writing;
    return data;
  }
  if (tpl.content) data.doc = { type: 'doc', content: [data.doc.content[0], ...tpl.content(title)] };
  return data;
}

export async function saveAsTemplate() {
  if (!state.path) return toast('Ouvre un chapitre d’abord');
  const name = await promptModal('Nom du modèle', state.name, 'Ex : Ma fiche de cours', { fileName: true });
  if (!name) return;
  try {
    const snap = snapshot();
    await api.templateSave(name, { app: 'Seyes', kind: 'template', title: name, font: snap.font, writing: snap.writing, page: snap.page, doc: snap.doc });
    toast(`Modèle « ${name} » enregistré ✓`);
  } catch (e) {
    toast(`Enregistrement impossible : ${e.message || e}`, 'error');
  }
  void editor;
}
