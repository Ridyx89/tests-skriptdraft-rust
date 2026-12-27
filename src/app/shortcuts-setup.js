import { guardDefs } from '../feature-lock.js';
import { actions } from './toolbar-setup.js';
import { api, editor, state } from './core.js';
import { changeCase, fractionPopover, insertDate, insertLink, insertMath, insertToc, newDrawing, symbolsPopover } from './insert.js';
import { createShortcuts } from '../shortcuts.js';
import { cycleTheme, indentLess, indentMore, openSettingsUI, toggleAi } from './app-actions.js';
import { exportPdf, importDocuments, openFile, printDoc, saveCopy } from './import-export.js';
import { framePopover } from './frame.js';
import { getSettings } from '../settings.js';
import { headerFooterDialog } from './header-footer.js';
import { importFolderAsClasseur, newChapter, newClasseur, newFolder, toggleSidebar } from './library-actions.js';
import { saveNow } from './document.js';
import { topbar } from './layout.js';

export let A, E, ch, defs, shortcuts, pick;

export function comboLabel(id) {
  const d = defs.find((x) => x.id === id);
  return d ? shortcuts.comboOf(d) : '';
}

export function initShortcuts() {


  A = (id, label, keys, run) => ({ id, label, keys, run, group: 'Application' });



  E = (id, label, keys, run, group = 'Mise en forme') => ({ id, label, keys, run, group, editorOnly: true });



  ch = () => editor.chain().focus();



  defs = [
    A('new-chapter', 'Nouveau chapitre', 'Ctrl+N', () => newChapter()),
    A('new-folder', 'Nouveau dossier', 'Ctrl+Maj+N', () => newFolder()),
    A('open', 'Ouvrir / importer un fichier', 'Ctrl+O', () => openFile()),
    A('save', 'Enregistrer', 'Ctrl+S', () => saveNow(true)),
    A('save-as', 'Enregistrer une copie', 'Ctrl+Maj+S', () => saveCopy()),
    A('export-pdf', 'Exporter en PDF', 'Ctrl+E', () => exportPdf()),
    A('print', 'Imprimer', 'Ctrl+P', () => printDoc()),
    A('toggle-sidebar', 'Afficher / masquer le classeur', 'Ctrl+\\', () => toggleSidebar()),
    A('find', 'Rechercher dans le cours', 'Ctrl+F', () => state.path && actions.find(false)),
    A('replace', 'Rechercher et remplacer', 'Ctrl+H', () => state.path && actions.find(true)),
    A('settings', 'Ouvrir les paramètres', 'Ctrl+,', () => openSettingsUI()),
    A('ai', 'Assistant IA', 'Ctrl+J', () => toggleAi()),
    A('import', 'Importer un document (.txt, .docx, .pdf)', 'Ctrl+Maj+I', () => importDocuments()),
    A('annotation', 'Ajouter une annotation dans la marge', 'Ctrl+Maj+A', () => actions.addAnnotation()),
    A('header-footer', 'En-tête et pied de page', '', () => headerFooterDialog()),
    A('sheet', 'Feuille d\'écriture sombre / claire', '', () => actions.toggleSheet()),
    A('new-classeur', 'Nouveau classeur', '', () => newClasseur()),
    A('import-classeur', 'Importer un dossier comme classeur', '', () => importFolderAsClasseur()),
    A('fullscreen', 'Plein écran', 'F11', () => api.toggleFullscreen()),
    A('theme', 'Changer de thème', '', cycleTheme),
    E('bold', 'Gras', 'Ctrl+B', () => ch().toggleBold().run()),
    E('italic', 'Italique', 'Ctrl+I', () => ch().toggleItalic().run()),
    E('underline', 'Souligné', 'Ctrl+U', () => ch().toggleUnderline().run()),
    E('strike', 'Barré', '', () => ch().toggleStrike().run()),
    E('highlight', 'Surligner', 'Ctrl+Maj+H', () => ch().toggleHighlight({ color: '#fff27a' }).run()),
    E('h1', 'Titre 1', 'Ctrl+Alt+1', () => ch().toggleHeading({ level: 1 }).run()),
    E('h2', 'Titre 2', 'Ctrl+Alt+2', () => ch().toggleHeading({ level: 2 }).run()),
    E('h3', 'Titre 3', 'Ctrl+Alt+3', () => ch().toggleHeading({ level: 3 }).run()),
    E('align-left', 'Aligner à gauche', '', () => ch().setTextAlign('left').run()),
    E('align-center', 'Centrer', '', () => ch().setTextAlign('center').run()),
    E('align-right', 'Aligner à droite', '', () => ch().setTextAlign('right').run()),
    E('align-justify', 'Justifier', '', () => ch().setTextAlign('justify').run()),
    E('bullets', 'Liste à puces', 'Ctrl+Maj+L', () => ch().toggleBulletList().run()),
    E('numbered', 'Liste numérotée', 'Ctrl+Maj+O', () => ch().toggleOrderedList().run()),
    E('tasks', 'Liste à cocher', '', () => ch().toggleTaskList().run()),
    E('indent', 'Augmenter le retrait', '', indentMore),
    E('outdent', 'Diminuer le retrait', '', indentLess),
    E('upper', 'Passer en MAJUSCULES', '', () => changeCase('upper')),
    E('lower', 'Passer en minuscules', '', () => changeCase('lower')),
    E('math', 'Insérer une formule', 'Ctrl+M', () => insertMath(), 'Insertion'),
    E('fraction', 'Insérer une fraction', 'Ctrl+Maj+M', () => fractionPopover(topbar), 'Insertion'),
    E('symbols', 'Caractères spéciaux', '', () => symbolsPopover(topbar), 'Insertion'),
    E('link', 'Insérer un lien', 'Ctrl+K', () => insertLink(), 'Insertion'),
    E('drawing', 'Nouveau dessin', 'Ctrl+Maj+D', () => newDrawing('pen'), 'Insertion'),
    E('frame', 'Encadrer le bloc', 'Ctrl+Maj+B', () => framePopover(topbar), 'Insertion'),
    E('page-break', 'Saut de page', 'Ctrl+Entrée', () => ch().insertPageBreak().run(), 'Insertion'),
    E('date', 'Insérer la date', '', () => insertDate(), 'Insertion'),
    E('toc', 'Insérer un sommaire', '', () => insertToc(), 'Insertion'),
  ];



  guardDefs(defs);

  shortcuts = createShortcuts(defs, () => getSettings().shortcuts || {}, () => !!state.path && !state.readOnly && !document.querySelector('.modal-overlay') && !document.activeElement?.closest?.('.note-body, .ai-input'));



  pick = (v, list) => (list.includes(v) ? v : undefined);
}
