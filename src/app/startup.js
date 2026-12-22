

import { buildLayout } from './layout.js';
import { initEditor } from './editor-setup.js';
import { initPages } from './pages.js';
import { initLibrary } from './library.js';
import { initImportExport } from './import-export.js';
import { initHeaderFooter } from './header-footer.js';
import { initAppActions } from './app-actions.js';
import { initToolbar } from './toolbar-setup.js';
import { initShortcuts } from './shortcuts-setup.js';
import { initAiHost } from './ai-host.js';
import { initContextMenu } from './context-menu.js';
import { initCommands } from './commands.js';
import { initDisplay } from './display.js';
import { initPaletteCommands } from './palette-commands.js';
import { initSpellLang } from './spell-lang.js';
import { initDocTabs } from './doc-tabs.js';
import { initFeatures140 } from './features-140.js';
import { initGlobalSearch } from './gsearch.js';
import { boot } from './boot.js';

export const INITS = [
  ['layout.js', 'fenêtre, barre latérale, ruban', buildLayout],
  ['editor-setup.js', 'éditeur de texte', initEditor],
  ['pages.js', 'pages et zoom', initPages],
  ['library.js', 'classeur', initLibrary],
  ['import-export.js', 'import et export', initImportExport],
  ['header-footer.js', 'en-tête et pied de page', initHeaderFooter],
  ['app-actions.js', 'thème et connexion', initAppActions],
  ['toolbar-setup.js', 'ruban à onglets', initToolbar],
  ['shortcuts-setup.js', 'raccourcis clavier', initShortcuts],
  ['ai-host.js', 'actions de l\'assistant IA', initAiHost],
  ['context-menu.js', 'menu clic droit', initContextMenu],
  ['spell-lang.js', 'langue de correction automatique', initSpellLang],
  ['display.js', 'modes de performance, focus', initDisplay],
  ['doc-tabs.js', 'onglets de documents', initDocTabs],
  ['gsearch.js', 'recherche dans le classeur', initGlobalSearch],
  ['features-140.js', 'révision, liens, statistiques', initFeatures140],
  ['palette-commands.js', 'palette de commandes complète', initPaletteCommands],
  ['commands.js', 'commandes du menu', initCommands],
];
export { boot };
