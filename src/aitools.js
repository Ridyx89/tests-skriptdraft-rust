import { DOMSerializer } from '@tiptap/pm/model';
import { exportMarkdown, markdownToHtml } from './io.js';

export const TOOLS = [
  ['read_document', "Lit le cours ouvert. Chaque bloc est numéroté [n] (à utiliser avec replace_block / delete_block).", {}],
  ['read_selection', 'Lit le texte actuellement sélectionné par l\'utilisateur.', {}],
  ['insert_content', 'Insère du contenu (Markdown : titres, **gras**, *italique*, listes, tableaux, `code`, formules $...$) dans le cours.', { markdown: 'string', where: "'cursor' | 'start' | 'end' (défaut : cursor)" }],
  ['replace_selection', 'Remplace la sélection par du Markdown.', { markdown: 'string' }],
  ['replace_block', 'Remplace le bloc numéro index (voir read_document) par du Markdown.', { index: 'integer', markdown: 'string' }],
  ['delete_block', 'Supprime le bloc numéro index.', { index: 'integer' }],
  ['replace_document', 'Remplace tout le cours par du Markdown. À n\'utiliser que si on te le demande clairement.', { markdown: 'string' }],
  ['find_replace', 'Remplace du texte dans tout le cours.', { find: 'string', replace: 'string' }],
  ['format_selection', 'Met en forme la sélection.', { bold: 'boolean?', italic: 'boolean?', underline: 'boolean?', highlight: 'couleur hex?', color: 'couleur hex?', heading: '0 (texte), 1, 2 ou 3', align: "'left'|'center'|'right'|'justify'" }],
  ['set_page_settings', 'Change la page du cours (tous les champs sont facultatifs).', { grid: "'seyes'|'small'|'lines'|'dots'|'none'", size: "'A3'|'A4'|'A5'|'A6'|'B5'|'Letter'|'Legal'", orientation: "'portrait'|'landscape'", lineMm: 'integer 4..14', paper: "'white'|'cream'|'blue'|'green'|'gray'|'night'", sheet: "'light'|'dark'", font: 'id de police', numPos: "'top'|'bottom'|'none'" }],
  ['list_library', 'Liste les classeurs, matières et chapitres.', {}],
  ['open_chapter', 'Ouvre un chapitre par son nom.', { name: 'string' }],
  ['create_chapter', 'Crée un chapitre (et l\'ouvre). Le contenu Markdown est facultatif.', { name: 'string', folder: 'nom de la matière (facultatif)', markdown: 'string?' }],
  ['create_folder', 'Crée une matière / un dossier.', { name: 'string' }],
  ['set_theme', 'Change le thème de l\'interface.', { mode: "'light'|'dark'|'amoled'" }],
  ['export_document', 'Exporte le cours.', { format: "'pdf'|'docx'|'md'|'txt'" }],
];
const MODIFY = new Set(['insert_content', 'replace_selection', 'replace_block', 'delete_block', 'replace_document', 'find_replace', 'format_selection', 'set_page_settings']);
export const isModifying = (name) => MODIFY.has(name);

export function toolSpecs(settings) {
  const canEdit = settings.ai.canEdit !== false;
  const canAct = settings.ai.canAct !== false;
  const readOnly = new Set(['read_document', 'read_selection', 'list_library']);
  return TOOLS.filter(([n]) => readOnly.has(n) || (MODIFY.has(n) ? canEdit : canAct)).map(([name, description, params]) => {
    const properties = {};
    const required = [];
    for (const [k, v] of Object.entries(params)) {
      const opt = String(v).endsWith('?');
      const t = String(v).startsWith('integer') ? 'integer' : String(v).startsWith('boolean') ? 'boolean' : 'string';
      properties[k] = { type: t, description: String(v).replace(/\?$/, '') };
      if (!opt && !/défaut|facultatif|^'/.test(String(v)) && !['grid', 'size', 'orientation', 'lineMm', 'paper', 'sheet', 'font', 'numPos', 'heading', 'align', 'highlight', 'color'].includes(k)) required.push(k);
    }
    return { type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } };
  });
}

const blockMd = (view, node) => {
  const frag = DOMSerializer.fromSchema(view.state.schema).serializeNode(node);
  const box = document.createElement('div');
  box.append(frag);
  return exportMarkdown(box.innerHTML).trim();
};

export async function runTool(name, args, ctx) {
  const { editor, host } = ctx;
  const a = args || {};
  try {
    switch (name) {
      case 'read_document': {
        const out = [];
        editor.state.doc.forEach((node, _o, i) => out.push(`[${i}] ${blockMd(editor.view, node) || '(bloc vide)'}`));
        const text = out.join('\n\n');
        return text.length > 24000 ? text.slice(0, 24000) + '\n…(tronqué)' : text || '(cours vide)';
      }
      case 'read_selection': {
        const { from, to, empty } = editor.state.selection;
        return empty ? '(aucune sélection)' : editor.state.doc.textBetween(from, to, '\n', ' ');
      }
      case 'insert_content': {
        const html = markdownToHtml(String(a.markdown || ''));
        const where = a.where === 'start' ? 1 : a.where === 'end' ? editor.state.doc.content.size : editor.state.selection.to;
        editor.chain().focus().insertContentAt(where, html).run();
        return 'Contenu inséré.';
      }
      case 'replace_selection': {
        const { from, to, empty } = editor.state.selection;
        if (empty) return 'Erreur : aucune sélection. Utilise insert_content ou replace_block.';
        editor.chain().focus().insertContentAt({ from, to }, markdownToHtml(String(a.markdown || ''))).run();
        return 'Sélection remplacée.';
      }
      case 'replace_block':
      case 'delete_block': {
        const idx = Math.floor(+a.index);
        const doc = editor.state.doc;
        if (!(idx >= 0 && idx < doc.childCount)) return `Erreur : bloc ${a.index} inexistant (0 à ${doc.childCount - 1}).`;
        let pos = 0;
        for (let i = 0; i < idx; i++) pos += doc.child(i).nodeSize;
        const range = { from: pos, to: pos + doc.child(idx).nodeSize };
        if (name === 'delete_block') editor.chain().focus().deleteRange(range).run();
        else editor.chain().focus().insertContentAt(range, markdownToHtml(String(a.markdown || ''))).run();
        return name === 'delete_block' ? 'Bloc supprimé.' : 'Bloc remplacé.';
      }
      case 'replace_document':
        editor.chain().focus().setContent(markdownToHtml(String(a.markdown || ''))).run();
        return 'Cours remplacé.';
      case 'find_replace': {
        const find = String(a.find || '');
        if (!find) return 'Erreur : texte à chercher vide.';
        const jobs = [];
        editor.state.doc.descendants((node, pos) => {
          if (!node.isText) return;
          let i = 0;
          while ((i = node.text.indexOf(find, i)) >= 0) {
            jobs.push({ from: pos + i, to: pos + i + find.length });
            i += find.length;
          }
        });
        const tr = editor.state.tr;
        for (const j of jobs.reverse()) tr.insertText(String(a.replace ?? ''), j.from, j.to);
        editor.view.dispatch(tr);
        return `${jobs.length} remplacement(s).`;
      }
      case 'format_selection': {
        const c = editor.chain().focus();
        if (typeof a.bold === 'boolean') a.bold ? c.setBold() : c.unsetBold();
        if (typeof a.italic === 'boolean') a.italic ? c.setItalic() : c.unsetItalic();
        if (typeof a.underline === 'boolean') a.underline ? c.setUnderline() : c.unsetUnderline();
        if (a.highlight) c.setHighlight({ color: a.highlight });
        if (a.color) c.setColor(a.color);
        if (a.heading !== undefined && a.heading !== null) +a.heading ? c.setHeading({ level: +a.heading }) : c.setParagraph();
        if (a.align) c.setTextAlign(a.align);
        c.run();
        return 'Mise en forme appliquée.';
      }
      case 'set_page_settings':
        return host.setPageSettings(a);
      case 'list_library':
        return host.listLibrary();
      case 'open_chapter':
        return await host.openChapter(String(a.name || ''));
      case 'create_chapter':
        return await host.createChapter(String(a.name || ''), a.folder ? String(a.folder) : '', a.markdown ? String(a.markdown) : '');
      case 'create_folder':
        return await host.createFolder(String(a.name || ''));
      case 'set_theme':
        return host.setTheme(String(a.mode || 'light'));
      case 'export_document':
        return host.exportDoc(String(a.format || 'pdf'));
      default:
        return `Outil inconnu : ${name}`;
    }
  } catch (e) {
    return `Erreur : ${e.message || e}`;
  }
}
