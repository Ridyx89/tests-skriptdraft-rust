import { ES } from './i18n-es.js';
import { NEW } from './i18n-new.js';
import { SHAPES_I18N } from './i18n-shapes.js';
import { MORE } from './i18n-more.js';
let lang = 'fr';

const EN = {
  'Accueil': 'Home', 'Insertion': 'Insert', 'Dessin': 'Draw', 'Mise en page': 'Layout', 'Affichage': 'View',
  'Annuler': 'Undo', 'Police': 'Font', 'Paragraphe': 'Paragraph', 'Styles': 'Styles', 'Édition': 'Editing', 'Objets': 'Objects', 'Maths et symboles': 'Math & symbols',
  'Texte': 'Text', 'Document': 'Document', 'Marges et pages': 'Margins & pages', 'Formes et traits': 'Shapes & lines', 'Dessin existant': 'Existing drawing', 'Encadrer': 'Frame',
  'Feuille': 'Sheet', 'Carreaux': 'Grid', 'Espacement': 'Spacing', 'Papier': 'Paper', 'Marges': 'Margins', 'Numérotation': 'Numbering', 'Zoom': 'Zoom', 'Page': 'Page', 'Interface': 'Interface',
  'Rétablir': 'Redo', 'Importer': 'Import', 'Annotation': 'Note', 'En-tête / pied': 'Header / footer', 'Image': 'Image', 'Formule': 'Formula', 'Fraction': 'Fraction', 'Symboles': 'Symbols',
  'Lien': 'Link', 'Date': 'Date', 'Sommaire': 'Contents', 'Séparateur': 'Divider', 'Saut de page': 'Page break', 'Encadré': 'Box', 'Tableau': 'Table',
  'Format': 'Size', 'Quadrillage': 'Grid type', 'Taille': 'Size', 'Interligne': 'Line spacing', 'Paragraphes': 'Paragraphs', 'Couleur': 'Color', 'Marge': 'Margin', 'Marges visibles': 'Visible margins',
  'Marge droite': 'Right margin', 'Numéro de page': 'Page number', 'Feuille sombre': 'Dark sheet', 'Portrait': 'Portrait', 'Paysage': 'Landscape',
  'Carreaux ': 'Grid ', 'Classeur': 'Binder', 'Thème': 'Theme', 'Assistant IA': 'AI assistant', 'Plein écran': 'Full screen', 'Paramètres': 'Settings',
  'Police du cours': 'Course font', 'Police de la sélection': 'Selection font', 'Taille du texte': 'Text size', 'Auto': 'Auto',
  'Bloc encadré': 'Framed block', 'Mots encadrés': 'Boxed words', 'Nouveau dessin': 'New drawing', 'Modifier le dessin': 'Edit drawing',
  'Annuler (Ctrl+Z)': 'Undo (Ctrl+Z)', 'Rétablir (Ctrl+Y)': 'Redo (Ctrl+Y)', 'Gras': 'Bold', 'Italique': 'Italic', 'Souligné': 'Underline', 'Barré': 'Strikethrough', 'Indice': 'Subscript',
  'Surligner': 'Highlight', 'Surligneur': 'Highlighter', 'Couleur du texte': 'Text color', 'Couleur automatique': 'Automatic color', 'Effacer la mise en forme': 'Clear formatting',
  'Liste à puces': 'Bulleted list', 'Liste numérotée': 'Numbered list', 'Liste à cocher': 'Checklist', 'Augmenter le retrait': 'Increase indent', 'Diminuer le retrait': 'Decrease indent',
  'Aligner à gauche': 'Align left', 'Aligner à droite': 'Align right', 'Centrer': 'Center', 'Justifier': 'Justify', 'Rechercher…': 'Find…', 'Remplacer par…': 'Replace with…', 'Remplacer': 'Replace', 'Tout remplacer': 'Replace all',
  'Zoom arrière': 'Zoom out', 'Zoom avant': 'Zoom in', 'Taille réelle (100 %)': 'Actual size (100 %)', 'Insérer un tableau': 'Insert table', 'Insérer un lien (Ctrl+K)': 'Insert link (Ctrl+K)',
  'Insérer la date du jour': 'Insert today\'s date', 'Insérer une table des matières à partir des titres': 'Insert a table of contents from headings', 'Insérer une formule (Ctrl+M)': 'Insert formula (Ctrl+M)',
  'Caractères spéciaux': 'Special characters', 'Trait de séparation': 'Divider line', 'Saut de page (Ctrl+Entrée)': 'Page break (Ctrl+Enter)', 'Insérer un dessin': 'Insert drawing',
  'Importer un document (.txt, .docx, .pdf, .md) comme nouveau chapitre': 'Import a document (.txt, .docx, .pdf, .md) as a new chapter',
  'Poser une annotation dans une marge (ou double-clic dans la marge)': 'Add a note in a margin (or double-click in the margin)',
  'Modifier l\'en-tête, le pied de page et le numéro de page': 'Edit header, footer and page number', 'En-tête et pied de page': 'Header and footer',
  'Afficher ou masquer les marges (haut, bas, droite)': 'Show or hide margins (top, bottom, right)', 'Afficher ou masquer la marge rouge': 'Show or hide the red margin',
  'Feuille d\'écriture sombre': 'Dark writing sheet', 'Pas de connexion internet': 'No internet connection', 'Assistant IA (Ctrl+J)': 'AI assistant (Ctrl+J)',
  'Changer de thème (clair / sombre / AMOLED)': 'Change theme (light / dark / AMOLED)', 'Plein écran (F11)': 'Full screen (F11)', 'Paramètres (Ctrl+,)': 'Settings (Ctrl+,)',
  'Afficher ou masquer les carreaux à l\'écran': 'Show or hide the grid on screen', 'Afficher ou masquer le classeur (Ctrl+\\)': 'Show or hide the binder (Ctrl+\\)',
  'Format de la feuille': 'Sheet size', 'Type de quadrillage': 'Grid type', 'Taille des carreaux': 'Grid size', 'Espacement des paragraphes': 'Paragraph spacing', 'Couleur du papier': 'Paper color',
  'Taille du texte par rapport aux carreaux': 'Text size relative to the grid', 'Largeur de la marge de droite': 'Right margin width',
  'Seyès (grands carreaux)': 'Seyès (large ruled grid)', 'Petits carreaux': 'Small squares', 'Lignes': 'Lines', 'Points': 'Dots', 'Aucun': 'None', 'Blanc': 'White', 'Crème': 'Cream', 'Bleuté': 'Bluish',
  'Vert doux': 'Soft green', 'Gris clair': 'Light gray', 'Nuit': 'Night', 'Simple (1 ligne)': 'Single (1 line)', 'Double (2 lignes)': 'Double (2 lines)', '1 ligne': '1 line', 'En bas': 'Bottom', 'En haut': 'Top',
  'Matières': 'Subjects', 'Tout replier': 'Collapse all', 'Filtrer les cours…': 'Filter courses…', 'Nouveau chapitre': 'New chapter', 'Importer un document': 'Import a document',
  'Ouvrir le dossier du classeur': 'Open the binder folder', 'Mon cahier numérique': 'My digital notebook', 'Changer de classeur': 'Switch binder', 'Mon classeur': 'My binder',
  'Ajouter… (matière, dossier, chapitre, import, classeur)': 'Add… (subject, folder, chapter, import, binder)', 'Nouvelle matière': 'New subject', 'Nouveau classeur…': 'New binder…',
  'Nouveau dossier': 'New folder', 'Nouveau chapitre ici': 'New chapter here', 'Nouveau sous-dossier': 'New subfolder', 'Importer un document ici…': 'Import a document here…',
  'Importer un document (.txt, .docx, .pdf)…': 'Import a document (.txt, .docx, .pdf)…', 'Importer un document (.txt, .docx, .pdf)': 'Import a document (.txt, .docx, .pdf)', 'Importer un document…': 'Import a document…',
  'Paramètres de la matière…': 'Subject settings…', 'Paramètres du dossier…': 'Folder settings…', 'Renommer': 'Rename', 'Monter': 'Move up', 'Descendre': 'Move down',
  'Afficher dans l\'explorateur': 'Show in file explorer', 'Supprimer le dossier': 'Delete folder', 'Supprimer le chapitre': 'Delete chapter', 'Ouvrir': 'Open', 'Dossier vide': 'Empty folder',
  'Aucun résultat': 'No results', 'Nom et couleur de ce classeur…': 'Binder name and color…', 'Supprimer ce classeur…': 'Delete this binder…', 'Nom du classeur': 'Binder name',
  'Nouveau classeur': 'New binder', 'Nom et couleur du classeur': 'Binder name and color', 'Créer': 'Create', 'Enregistrer': 'Save', 'Nom': 'Name', 'Icône': 'Icon', 'Couleur ': 'Color ',
  'Réglages des nouveaux chapitres de cette matière': 'Settings for new chapters in this subject', 'Réglage général': 'General setting', 'Ces réglages ne changent pas les chapitres déjà créés.': 'These settings do not change chapters that already exist.',
  'Options': 'Options', 'Nouveau chapitre dans ce dossier': 'New chapter in this folder', 'Ouvrir / importer un fichier…': 'Open / import a file…', 'Ouvrir / importer un fichier': 'Open / import a file',
  'Fichier': 'File', 'Imprimer': 'Print', 'Imprimer…': 'Print…', 'Exporter en PDF': 'Export as PDF', 'Exporter en PDF…': 'Export as PDF…', 'Exporter en Word (.docx)…': 'Export as Word (.docx)…',
  'Exporter en Markdown (.md)…': 'Export as Markdown (.md)…', 'Exporter en texte (.txt)…': 'Export as text (.txt)…', 'Enregistrer une copie (.skdt)…': 'Save a copy (.skdt)…', 'Enregistrer une copie': 'Save a copy',
  'Paramètres…': 'Settings…', 'Nouveautés': 'What\'s new', 'Enregistré': 'Saved', 'Enregistrement…': 'Saving…', 'Modifications…': 'Changes…', 'Erreur d\'enregistrement': 'Save error',
  'Lecture seule': 'Read only', 'Fichier externe': 'External file', 'Cliquer pour renommer': 'Click to rename', 'Afficher/masquer le classeur (Ctrl+\\)': 'Show/hide the binder (Ctrl+\\)',
  'Bienvenue dans Skript Draft': 'Welcome to Skript Draft', 'Crée un dossier dans le classeur (une matière, par exemple), puis un chapitre pour commencer à écrire ton cours. Tout est enregistré automatiquement.': 'Create a folder in the binder (a subject, for example), then a chapter to start writing your course. Everything is saved automatically.',
  'Commence à écrire ton cours…': 'Start writing your course…', 'Titre du chapitre': 'Chapter title',
  'Couper': 'Cut', 'Copier': 'Copy', 'Coller': 'Paste', 'Coller sans mise en forme': 'Paste without formatting', 'Tout sélectionner': 'Select all', 'Mise en forme': 'Formatting', 'Insérer': 'Insert',
  'Orthographe': 'Spelling', 'Aucune suggestion': 'No suggestions', 'Ouvrir le lien': 'Open link', 'Retirer le lien': 'Remove link', 'Texte normal': 'Normal text', 'Titre 1': 'Heading 1', 'Titre 2': 'Heading 2', 'Titre 3': 'Heading 3',
  'Tableau 3 × 3': '3 × 3 table', 'Image…': 'Image…', 'Lien…': 'Link…', 'Date du jour': 'Today\'s date', 'Annotation dans la marge ici': 'Note in the margin here', 'Ajouter une annotation ici': 'Add a note here',
  'En-tête et pied de page…': 'Header and footer…', 'Feuille claire': 'Light sheet', 'Demander à l\'IA': 'Ask the AI', 'IA (pas de connexion internet)': 'AI (no internet connection)', 'Corriger': 'Correct',
  'Reformuler': 'Rephrase', 'Simplifier': 'Simplify', 'Résumer': 'Summarize', 'Expliquer': 'Explain', 'Traduire': 'Translate', 'Rechercher la sélection': 'Find selection', 'Dupliquer': 'Duplicate', 'Supprimer': 'Delete',
  'Ajouter une ligne au-dessus': 'Add row above', 'Ajouter une ligne en dessous': 'Add row below', 'Ajouter une colonne à gauche': 'Add column left', 'Ajouter une colonne à droite': 'Add column right',
  'Supprimer la ligne': 'Delete row', 'Supprimer la colonne': 'Delete column', 'Supprimer le tableau': 'Delete table', 'Jaune': 'Yellow', 'Rose': 'Pink', 'Bleu': 'Blue', 'Vert': 'Green', 'Violet': 'Purple', 'Orange': 'Orange', 'Sans fond': 'No background',
  'Passer en MAJUSCULES': 'UPPERCASE', 'Passer en minuscules': 'lowercase', 'Séparateur ': 'Divider ', 'Encadrer le bloc': 'Frame the block', 'Annotation…': 'Note…', 'Glisser pour déplacer': 'Drag to move',
  'Supprimer l\'annotation': 'Delete note', 'Ajouter une annotation dans la marge': 'Add a note in the margin',
  'Revenir à 100 %': 'Back to 100 %',
  'Nouvelle discussion': 'New chat', 'Fermer': 'Close', 'Envoyer': 'Send', 'Plan': 'Outline', 'Continuer': 'Continue', 'Fiche de révision': 'Study sheet', 'QCM': 'Quiz',
  'Insérer ': 'Insert ', 'Remplacer la sélection': 'Replace selection', 'Réflexion en cours…': 'Thinking…', 'Annuler les modifications de l\'IA': 'Undo AI changes', 'Langue de traduction': 'Translation language',
  'Pose une question ou donne une consigne… (Entrée pour envoyer, Maj+Entrée : nouvelle ligne)': 'Ask a question or give an instruction… (Enter to send, Shift+Enter: new line)',
  'Les réponses de l\'IA peuvent contenir des erreurs : relis toujours avant d\'apprendre.': 'AI answers can contain mistakes: always re-read before learning.',
  'Ajouter ma clé Groq gratuite': 'Add my free Groq key', 'Aucune clé API. ': 'No API key. ', 'Lecture du cours': 'Reading the course', 'Contenu inséré': 'Content inserted', 'Page modifiée': 'Page changed',
  'Chapitre ouvert': 'Chapter opened', 'Chapitre créé': 'Chapter created', 'Cours réécrit': 'Course rewritten', 'Mise en forme appliquée': 'Formatting applied',
  'Valider': 'OK', 'Appliquer': 'Apply', 'Plus tard': 'Later', 'Restaurer cette copie': 'Restore this copy', 'Ce cours est illisible': 'This course is unreadable', 'Ce cours est abîmé : restaurer une copie ?': 'This course is damaged: restore a backup?',
  'Afficher le fichier': 'Show file', 'Exporter': 'Export', 'Afficher les carreaux (le quadrillage de la page)': 'Show the grid (the page squares)', 'Afficher la marge rouge': 'Show the red margin',
  'Garder la feuille sombre (sinon la feuille est imprimée en clair)': 'Keep the dark sheet (otherwise the sheet is printed light)',
  'Sans carreaux, tu obtiens une page blanche : pratique pour imprimer économiquement ou partager.': 'Without the grid you get a blank page: handy for cheap printing or sharing.',
  'En-tête (en haut de chaque page)': 'Header (top of every page)', 'Pied de page (en bas de chaque page)': 'Footer (bottom of every page)', 'En-tête, pied de page et numéro': 'Header, footer and page number',
  'Gauche': 'Left', 'Centre': 'Center', 'Droite': 'Right', 'Position': 'Position', 'Alignement': 'Alignment', 'À gauche': 'Left', 'Au centre': 'Center', 'À droite': 'Right', 'Pas de numéro': 'No number',
  'En bas de page': 'Bottom of page', 'En haut de page': 'Top of page', 'Variables : {page} {pages} {title} {subject} {date}': 'Variables: {page} {pages} {title} {subject} {date}',
  'Adresse du lien': 'Link address', 'Sélectionner / déplacer': 'Select / move', 'Gomme': 'Eraser', 'Crayon': 'Pencil', 'Trait': 'Line', 'Flèche': 'Arrow', 'Rectangle': 'Rectangle', 'Cercle': 'Circle', 'Triangle': 'Triangle',
  'Couleur du trait': 'Stroke color', 'Épaisseur': 'Thickness', 'Fond': 'Fill', 'Grille magnétique': 'Snap to grid', 'Tout effacer': 'Clear all',
  'Général': 'General', 'Apparence': 'Appearance', 'Animations': 'Animations', 'Éditeur': 'Editor', 'Page et marges': 'Page & margins', 'Correction': 'Proofing', 'Stockage': 'Storage', 'Fenêtre': 'Window',
  'Raccourcis': 'Shortcuts', 'IA': 'AI', 'À propos': 'About', 'Langue de l\'interface': 'Interface language', 'Langue du correcteur orthographique': 'Spell-check language',
  'Le changement recharge l\'interface (ton cours est enregistré avant).': 'Changing it reloads the interface (your course is saved first).', 'Comme l\'interface': 'Same as interface',
  'Français': 'French', 'Français + English': 'French + English', 'Enregistrement automatique après': 'Autosave after', 'Clair': 'Light', 'Sombre': 'Dark', 'Système': 'System',
  'Couleur d\'accent': 'Accent color', 'Couleurs personnalisées': 'Custom colors', 'Principale': 'Primary', 'Secondaire': 'Secondary', 'Fond de l\'application': 'App background', 'Dégradé': 'Gradient', 'Uni': 'Solid',
  'Effet verre dépoli': 'Frosted glass effect', 'Léger': 'Light', 'Normal': 'Normal', 'Fort': 'Strong', 'Coins des boutons et cartes': 'Corners of buttons and cards', 'Droits': 'Sharp', 'Normaux': 'Normal', 'Très arrondis': 'Very round',
  'Ombres': 'Shadows', 'Aucune': 'None', 'Légères': 'Soft', 'Normales': 'Normal', 'Fortes': 'Strong', 'Densité': 'Density', 'Compacte': 'Compact', 'Normale': 'Normal', 'Aérée': 'Airy',
  'Taille du texte de l\'interface': 'Interface text size', 'Petit': 'Small', 'Grand': 'Large', 'Police de l\'interface': 'Interface font', 'Arrondie': 'Rounded', 'Lisible': 'Readable', 'Code': 'Code', 'Contraste': 'Contrast', 'Élevé': 'High',
  'Largeur du classeur': 'Binder width', 'Épaisseur des icônes': 'Icon thickness', 'Afficher le nom des groupes dans le ruban': 'Show group names in the ribbon', 'Boutons principaux en dégradé': 'Gradient primary buttons',
  'Discrètes': 'Subtle', 'Normales ': 'Normal ', 'Dynamiques': 'Lively', 'Rejouer l\'aperçu': 'Replay preview', 'Aperçu': 'Preview',
  'Fenêtres, menus, classeur, ruban, assistant IA, boutons… « Aucune » désactive tout (utile sur un ordinateur lent).': 'Windows, menus, binder, ribbon, AI assistant, buttons… “None” turns everything off (useful on a slow computer).',
  'Ces valeurs servent pour les nouveaux cours. Chaque cours garde ses propres réglages (onglet Mise en page).': 'These values are used for new courses. Each course keeps its own settings (Layout tab).',
  'Format de feuille': 'Sheet size', 'Orientation': 'Orientation', 'Feuille d\'écriture': 'Writing sheet', 'Claire': 'Light', 'Indépendante du thème de l\'interface : le texte noir devient blanc et inversement.': 'Independent from the interface theme: black text becomes white and vice versa.',
  'Ombre de la feuille': 'Sheet shadow', 'Feuille posée': 'Raised sheet', 'Plate': 'Flat', 'Curseur de texte': 'Text cursor', 'Accent': 'Accent', 'Encre': 'Ink',
  'Valeurs des nouveaux cours. Pour un cours déjà ouvert : onglet Mise en page ou Insertion.': 'Values for new courses. For an open course: Layout or Insert tab.',
  'Marge rouge à gauche': 'Red margin on the left', 'Marges visibles (haut, bas, droite) pour les annotations': 'Visible margins (top, bottom, right) for notes', 'Marge de droite': 'Right margin', 'Alignement du numéro': 'Number alignment', 'Format du numéro': 'Number format',
  'En-tête par défaut': 'Default header', 'Pied de page par défaut': 'Default footer', 'Correction automatique à la frappe': 'Auto-correct while typing',
  'Souligner les fautes d\'orthographe (correcteur de Windows)': 'Underline spelling mistakes (Windows spell checker)', 'Règles': 'Rules', '« ... » devient « … » (trois points collés)': '“...” becomes “…” (single ellipsis character)',
  'Majuscule au début des phrases': 'Capital letter at the start of sentences', 'Supprimer les doubles espaces': 'Remove double spaces', 'Apostrophes typographiques (’)': 'Typographic apostrophes (’)',
  'Guillemets typographiques (« » en français, “ ” en anglais)': 'Typographic quotes (« » in French, “ ” in English)', 'Espaces avant ; : ! ? (français)': 'Spaces before ; : ! ? (French)',
  'Corriger les fautes courantes (accents oubliés, « jai » → « j\'ai »…)': 'Fix common mistakes (missing accents, “teh” → “the”…)', 'Symboles : <= ≤   >= ≥   != ≠   => ⇒': 'Symbols: <= ≤   >= ≥   != ≠   => ⇒',
  'Clic droit sur un mot souligné : suggestions du correcteur. Le bouton « Corriger » de l\'assistant IA vérifie aussi la grammaire.': 'Right-click an underlined word for suggestions. The AI assistant’s “Correct” button also checks grammar.',
  'Dossier actuel': 'Current folder', 'Par défaut': 'Default', 'Changer le dossier…': 'Change folder…', 'Emplacement par défaut': 'Default location', 'Déplacer les cours ?': 'Move your courses?', 'Ne pas copier': 'Don\'t copy', 'Copier mes cours': 'Copy my courses',
  'Dossier où sont enregistrés tes cours. Par défaut : Documents\\Seyes si le programme est sur le disque C:, sinon le dossier « files » à côté du programme (et, s\'il ne contient aucun cours, Documents\\Seyes si tes cours s\'y trouvent déjà).': 'Folder where your courses are saved. Default: Documents\\Seyes if the program is on drive C:, otherwise the “files” folder next to the program (and, if it holds no courses, Documents\\Seyes when your courses are already there).',
  'Démarrer en plein écran (fenêtre agrandie)': 'Start maximized', 'Se souvenir de la taille et de la position de la fenêtre': 'Remember window size and position', 'Taille au démarrage (si non agrandie)': 'Startup size (if not maximized)',
  'Appliquer maintenant': 'Apply now', 'Agrandir': 'Maximize', 'Combinaison': 'Shortcut', 'Appuie sur les touches…': 'Press the keys…', 'Remettre par défaut': 'Reset to default', 'Supprimer le raccourci': 'Remove shortcut',
  'Clé API Groq': 'Groq API key', 'Tester la connexion': 'Test connection', 'Modèle': 'Model', 'Créativité': 'Creativity', 'Consigne personnelle (ajoutée à chaque demande)': 'Custom instruction (added to every request)',
  'L\'assistant peut modifier le cours ouvert (et l\'annuler d\'un clic)': 'The assistant can edit the open course (and you can undo it in one click)',
  'L\'assistant peut agir sur l\'application (ouvrir ou créer des chapitres, changer la page, le thème…)': 'The assistant can act on the app (open or create chapters, change page, theme…)',
  'Dossier des paramètres': 'Settings folder', 'Aucune clé enregistrée.': 'No key saved.', 'Clé enregistrée ✓': 'Key saved ✓', 'Clé supprimée': 'Key removed',
  'Cours enregistré ✓': 'Course saved ✓', 'Envoyé à la corbeille': 'Moved to the recycle bin', 'Classeur supprimé': 'Binder deleted', 'PDF exporté ✓': 'PDF exported ✓', 'Copie enregistrée ✓': 'Copy saved ✓',
  'Document importé dans le classeur ✓': 'Document imported into the binder ✓', 'Copie de secours restaurée ✓': 'Backup restored ✓', 'Emplacement modifié ✓': 'Location changed ✓', 'Copié ✓': 'Copied ✓',
  'Ouvre un chapitre d\'abord': 'Open a chapter first', 'Thème clair': 'Light theme', 'Thème sombre': 'Dark theme', 'Thème AMOLED': 'AMOLED theme',
  'Clique sur la feuille (de préférence dans une marge) pour poser l\'annotation': 'Click on the sheet (preferably in a margin) to place the note',
  'Importer un dossier comme classeur…': 'Import a folder as a binder…', 'Importer un dossier comme classeur': 'Import a folder as a binder',
  'Rétablir la taille d\'origine': 'Restore original size', 'Image insérée ✓': 'Image inserted ✓',
  'Cours Skript Draft': 'Skript Draft course', 'Document Word': 'Word document', 'Texte brut': 'Plain text', 'Hors connexion': 'Offline', 'Annotation ': 'Note ',
};


const trimKeys = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.trim(), v]));
const DICT = {
  en: { ...trimKeys(EN), ...NEW.en, ...SHAPES_I18N.en, ...MORE.en },
  es: { ...ES, ...NEW.es, ...SHAPES_I18N.es, ...MORE.es },
};

// [expression, anglais, espagnol] — chaque valeur est une chaîne avec $1, $2… ou une fonction (m, T) où T traduit un fragment.
const PLUR = (n, one, many) => (n === '1' ? one : many);
const PATTERNS = [
  [/^☰ Catégories$/, '☰ Categories', '☰ Categorías'],
  [/^Compte$/, 'Account', 'Cuenta'],
  [/^Se connecter$/, 'Sign in', 'Iniciar sesión'],
  [/^Créer mon compte$/, 'Create my account', 'Crear mi cuenta'],
  [/^Créer un compte$/, 'Create an account', 'Crear una cuenta'],
  [/^J’ai déjà un compte$/, 'I already have an account', 'Ya tengo una cuenta'],
  [/^Pseudo$/, 'Username', 'Apodo'],
  [/^Adresse e-mail$/, 'Email address', 'Correo electrónico'],
  [/^Mot de passe$/, 'Password', 'Contraseña'],
  [/^Se déconnecter$/, 'Sign out', 'Cerrar sesión'],
  [/^Un instant…$/, 'One moment…', 'Un momento…'],
  [/^Envoyer le cours ouvert vers mes appareils$/, 'Send the open lesson to my devices', 'Enviar la lección abierta a mis dispositivos'],
  [/^Envoyer le cours ouvert à cet ami$/, 'Send the open lesson to this friend', 'Enviar la lección abierta a este amigo'],
  [/^Signaler un problème$/, 'Report a problem', 'Informar de un problema'],
  [/^Titre$/, 'Title', 'Título'],
  [/^Décris le problème$/, 'Describe the problem', 'Describe el problema'],
  [/^E-mail pour la réponse \(facultatif\)$/, 'Email for the reply (optional)', 'Correo para la respuesta (opcional)'],
  [/^Envoyer$/, 'Send', 'Enviar'],
  [/^Ce cours$/, 'This lesson', 'Esta lección'],
  [/^Plus$/, 'More', 'Más'],
  [/^Protéger la sélection$/, 'Protect selection', 'Proteger la selección'],
  [/^Protéger la feuille$/, 'Protect sheet', 'Proteger la hoja'],
  [/^Mot de passe du cours$/, 'Lesson password', 'Contraseña de la lección'],
  [/^Mode simplifié$/, 'Simplified mode', 'Modo simplificado'],
  [/^Activer$/, 'Turn on', 'Activar'],
  [/^Protection activée$/, 'Protection on', 'Protección activada'],
  [/^Protection retirée$/, 'Protection removed', 'Protección retirada'],
  [/^Sélectionne d’abord du texte ou des cellules$/, 'Select some text or cells first', 'Selecciona primero texto o celdas'],
  [/^Mot de passe oublié \?$/, 'Forgot password?', '¿Olvidaste la contraseña?'],
  [/^Supprimer le cours$/, 'Delete the lesson', 'Eliminar la lección'],
  [/^Valider$/, 'Confirm', 'Aceptar'],
  [/^Écouter$/, 'Listen', 'Escuchar'],
  [/^Arrêter$/, 'Stop', 'Detener'],
  [/^Dicter$/, 'Dictate', 'Dictar'],
  [/^Terminer la dictée$/, 'Finish dictation', 'Terminar el dictado'],
  [/^Matières$/, 'Subjects', 'Asignaturas'],
  [/^Service$/, 'Service', 'Servicio'],
  [/^Service et clé$/, 'Service and key', 'Servicio y clave'],
  [/^Réponses de l’assistant$/, 'Assistant replies', 'Respuestas del asistente'],
  [/^Règle$/, 'Ruler', 'Regla'],
  [/^Équerre$/, 'Set square', 'Escuadra'],
  [/^Compas$/, 'Compass', 'Compás'],
  [/^Toutes$/, 'All', 'Todas'],
  [/^Aucun titre dans ce chapitre\.$/, 'No heading in this chapter.', 'No hay títulos en este capítulo.'],
  [/^Plan$/, 'Outline', 'Esquema'],
  [/^Supprimer ce chapitre \?$/, 'Delete this chapter?', '¿Eliminar este capítulo?'],
  [/^Supprimer ce dossier \?$/, 'Delete this folder?', '¿Eliminar esta carpeta?'],
  [/^« (.*) » sera envoyé à la corbeille de Windows \(tu pourras le récupérer\)\.$/, (m) => `“${m[1]}” will be moved to the Windows Recycle Bin (you can restore it).`, (m) => `«${m[1]}» se enviará a la Papelera de Windows (podrás recuperarlo).`],
  [/^Le dossier « (.*) »(?: et ses (\d+) chapitres?)? seront envoyés à la corbeille de Windows\.$/, (m) => `The folder “${m[1]}”${m[2] ? ` and its ${m[2]} chapter(s)` : ''} will be moved to the Windows Recycle Bin.`, (m) => `La carpeta «${m[1]}»${m[2] ? ` y sus ${m[2]} capítulo(s)` : ''} se enviará a la Papelera de Windows.`],
  [/^Page (\d+) sur (\d+)$/, 'Page $1 of $2', 'Página $1 de $2'],
  [/^(\d+) mots?$/, (m) => `${m[1]} word${PLUR(m[1], '', 's')}`, (m) => `${m[1]} palabra${PLUR(m[1], '', 's')}`],
  [/^(\d+) pages?$/, (m) => `${m[1]} page${PLUR(m[1], '', 's')}`, (m) => `${m[1]} página${PLUR(m[1], '', 's')}`],
  [/^(\d+) car\.$/, '$1 chars', '$1 car.'],
  [/^(.+) de lecture$/, '$1 read', '$1 de lectura'],
  [/^Version (.+)$/, 'Version $1', 'Versión $1'],
  [/^Nouveau chapitre — (.+)$/, 'New chapter — $1', 'Nuevo capítulo — $1'],
  [/^Nouveau sous-dossier dans « (.+) »$/, 'New subfolder in “$1”', 'Nueva subcarpeta en «$1»'],
  [/^Nouveau chapitre dans « (.+) »$/, 'New chapter in “$1”', 'Nuevo capítulo en «$1»'],
  [/^Paramètres — (.+)$/, 'Settings — $1', 'Ajustes — $1'],
  [/^Classeur « (.+) »$/, 'Binder “$1”', 'Archivador «$1»'],
  [/^Ajouter « (.+) » au dictionnaire$/, 'Add “$1” to dictionary', 'Añadir «$1» al diccionario'],
  [/^Portée : (.+) \(([\d  ,.]+) caractères\)$/, 'Scope: $1 ($2 characters)', 'Alcance: $1 ($2 caracteres)'],
  [/^Emplacement par défaut : (.+)$/, 'Default location: $1', 'Ubicación predeterminada: $1'],
  [/^(\d+) images insérées ✓$/, '$1 images inserted ✓', '$1 imágenes insertadas ✓'],
  [/^Images? impossibles? à insérer : (.+)$/, 'Could not insert image: $1', 'No se pudo insertar la imagen: $1'],
  [/^Fichiers? ignorés? \(pas une image\) : (.+)$/, 'Ignored (not an image): $1', 'Ignorado (no es una imagen): $1'],
  [/^« (.+) » importé dans le classeur ✓$/, '“$1” imported into the binder ✓', '«$1» importado en el archivador ✓'],
  [/^(\d+) documents importés dans le classeur ✓$/, '$1 documents imported into the binder ✓', '$1 documentos importados en el archivador ✓'],
  [/^Import de « (.+) » impossible : (.+)$/, 'Could not import “$1”: $2', 'No se pudo importar «$1»: $2'],
  [/^Impossible de lire « (.+) » : fichier introuvable$/, 'Cannot read “$1”: file not found', 'No se puede leer «$1»: archivo no encontrado'],
  [/^(\d+) fichier\(s\) modifié\(s\) hors connexion remis à jour dans le dossier de sauvegarde ✓$/, '$1 file(s) modified offline updated in the backup folder ✓', '$1 archivo(s) modificado(s) sin conexión actualizado(s) en la carpeta de copia ✓'],
  [/^Choisir le zoom \(50 à 200 %\) — actuellement (.+) %$/, 'Choose the zoom (50 to 200%) — currently $1 %', 'Elegir el zoom (50 a 200 %) — actualmente $1 %'],
  [/^Police « (.+) » ajoutée ✓$/, 'Font “$1” added ✓', 'Fuente «$1» añadida ✓'],
  [/^Police « (.+) » retirée ✓$/, 'Font “$1” removed ✓', 'Fuente «$1» quitada ✓'],
  [/^Impossible d’ajouter la police : (.+)$/, 'Could not add the font: $1', 'No se pudo añadir la fuente: $1'],
  [/^(\d+) caractères? sélectionnés?$/, '$1 character(s) selected', '$1 carácter(es) seleccionado(s)'],
  [/^Supprimer les (\d+) notifications sélectionnées \?$/, 'Delete the $1 selected notifications?', '¿Eliminar las $1 notificaciones seleccionadas?'],
  [/^Format non pris en charge : (.+) \(formats acceptés : (.+)\)$/, 'Unsupported format: $1 (accepted formats: $2)', 'Formato no compatible: $1 (formatos aceptados: $2)'],
  [/^Import du dossier « (.+) »…$/, 'Importing folder “$1”…', 'Importando la carpeta «$1»…'],
  [/^Import : (\d+) sur (\d+) · (.+)…$/, 'Import: $1 of $2 · $3…', 'Importación: $1 de $2 · $3…'],
  [/^Classeur « (.+) » importé : (\d+) documents? ✓$/, 'Binder “$1” imported: $2 document(s) ✓', 'Archivador «$1» importado: $2 documento(s) ✓'],
  [/^Aucun document importable \(\.md, \.txt, \.docx, \.pdf\) dans « (.+) »$/, 'No importable document (.md, .txt, .docx, .pdf) in “$1”', 'Ningún documento importable (.md, .txt, .docx, .pdf) en «$1»'],
  [/^Import du dossier « (.+) » impossible : (.+)$/, 'Could not import folder “$1”: $2', 'No se pudo importar la carpeta «$1»: $2'],
  [/^Import du dossier « (.+) » interrompu : (.+)$/, 'Folder import “$1” interrupted: $2', 'Importación de la carpeta «$1» interrumpida: $2'],
  [/^Import de « (.+) » incomplet : (.+)$/, 'Import of “$1” incomplete: $2', 'Importación de «$1» incompleta: $2'],
  [/^(\d+) fichiers? non importés? : (.+)$/, '$1 file(s) not imported: $2', '$1 archivo(s) no importado(s): $2'],
  // 1.4.0
  [/^(\d+) chapitres? citent? ce cours$/, (m) => `${m[1]} chapter${PLUR(m[1], '', 's')} cite${PLUR(m[1], 's', '')} this course`, (m) => `${m[1]} capítulo${PLUR(m[1], '', 's')} cita${PLUR(m[1], '', 'n')} este curso`],
  [/^(\d+) résultats? dans (\d+) chapitre\(s\)$/, '$1 result(s) in $2 chapter(s)', '$1 resultado(s) en $2 capítulo(s)'],
  [/^Statistiques — (.+)$/, 'Statistics — $1', 'Estadísticas — $1'],
  [/^Modèle « (.+) » (enregistré|ajouté) ✓$/, (m) => `Template “${m[1]}” ${m[2] === 'ajouté' ? 'added' : 'saved'} ✓`, (m) => `Plantilla «${m[1]}» ${m[2] === 'ajouté' ? 'añadida' : 'guardada'} ✓`],
  [/^« (.+) » est en cours d’enregistrement\. Ferme-le quand l’enregistrement est terminé pour ne rien perdre\.$/, '“$1” is being saved. Close it once saving is done so nothing is lost.', '«$1» se está guardando. Ciérralo cuando termine el guardado para no perder nada.'],
  [/^« (.+) » contient des modifications qui ne sont pas encore enregistrées\.$/, '“$1” has changes that are not saved yet.', '«$1» tiene modificaciones que aún no se han guardado.'],
  [/^(\d+) fautes?(?: • (\d+) lexique)?$/, (m) => `${m[1]} mistake${PLUR(m[1], '', 's')}${m[2] ? ` • ${m[2]} lexical` : ''}`, (m) => `${m[1]} falta${PLUR(m[1], '', 's')}${m[2] ? ` • ${m[2]} léxico` : ''}`],
  [/^(\d+) caches? de révision créés? ✓ \(Ctrl\+Z pour annuler\)$/, '$1 revision mask(s) created ✓ (Ctrl+Z to undo)', '$1 máscara(s) de repaso creada(s) ✓ (Ctrl+Z para deshacer)'],
  [/^Assemblage de (\d+) chapitres?…$/, 'Assembling $1 chapter(s)…', 'Reuniendo $1 capítulo(s)…'],
  [/^Capture impossible : (.+)$/, 'Capture failed: $1', 'No se pudo capturar: $1'],
  [/^Ajout impossible : (.+)$/, 'Could not add: $1', 'No se pudo añadir: $1'],
  [/^Profil invalide : (.+)$/, 'Invalid profile: $1', 'Perfil no válido: $1'],
  [/^Enregistrement impossible : (.+)$/, 'Could not save: $1', 'No se pudo guardar: $1'],
  [/^Export de la matière impossible : (.+)$/, 'Could not export the subject: $1', 'No se pudo exportar la asignatura: $1'],
  [/^« (.+) » est illisible : il est ignoré$/, '“$1” is unreadable: skipped', '«$1» es ilegible: se omite'],
  [/^Dossier synchronisé détecté \((.+)\) : enregistrement adapté$/, 'Synced folder detected ($1): saving adapted', 'Carpeta sincronizada detectada ($1): guardado adaptado'],
  [/^Exporter toute la matière « (.+) »$/, 'Export the whole subject “$1”', 'Exportar toda la asignatura «$1»'],
  [/^Exporter toute la matière « (.+) » en PDF$/, 'Export the whole subject “$1” as PDF', 'Exportar toda la asignatura «$1» como PDF'],
  [/^(.+) — modifier$/, (m, T) => `${T(m[1])} — edit`, (m, T) => `${T(m[1])} — editar`],
  [/^Insérer une forme : (.+)$/, (m, T) => `Insert a shape: ${T(m[1])}`, (m, T) => `Insertar una forma: ${T(m[1])}`],
  [/^Paramètre : (.+)$/, (m, T) => `Setting: ${T(m[1])}`, (m, T) => `Ajuste: ${T(m[1])}`],
  [/^Dessin : (.+)$/, (m, T) => `Drawing: ${T(m[1])}`, (m, T) => `Dibujo: ${T(m[1])}`],
  [/^Police de la sélection : (.+)$/, 'Selection font: $1', 'Fuente de la selección: $1'],
  [/^Insérer le symbole (.+)$/, 'Insert the symbol $1', 'Insertar el símbolo $1'],
  [/^Numérotation des titres : (.+)$/, (m, T) => `Heading numbering: ${T(m[1])}`, (m, T) => `Numeración de títulos: ${T(m[1])}`],
  [/^Langue de l’interface : (.+)$/, 'Interface language: $1', 'Idioma de la interfaz: $1'],
  [/^Mode de performance : (.+)$/, (m, T) => `Performance mode: ${T(m[1])}`, (m, T) => `Modo de rendimiento: ${T(m[1])}`],
  [/^Thème : (.+)$/, (m, T) => `Theme: ${T(m[1])}`, (m, T) => `Tema: ${T(m[1])}`],
  [/^Paramètres › (.+)$/, (m, T) => `Settings › ${m[1].split(' › ').map(T).join(' › ')}`, (m, T) => `Ajustes › ${m[1].split(' › ').map(T).join(' › ')}`],
  [/^Formes › (.+)$/, (m, T) => `Shapes › ${T(m[1])}`, (m, T) => `Formas › ${T(m[1])}`],
  [/^Police · (.+)$/, 'Font · $1', 'Fuente · $1'],
  [/^Symboles › (.+)$/, 'Symbols › $1', 'Símbolos › $1'],
  [/^Mode actif : (.+)\.$/, 'Active mode: $1.', 'Modo activo: $1.'],
  [/^Auto choisit selon ton matériel : (\d+) cœurs CPU, (\d+) Go de RAM \(estimation du navigateur\), GPU (.+) → niveau « (.+) ». Hors « Personnalisé », les réglages graphiques \(animations, verre dépoli, flou, opacité, Liquid Glass, fond, ombres\) sont réglés par le mode et verrouillés\.(.*)$/,
    (m, T) => `Auto picks according to your hardware: ${m[1]} CPU cores, ${m[2]} GB of RAM (browser estimate), GPU ${m[3]} → level “${T(m[4])}”. Outside “Custom”, graphics settings (animations, frosted glass, blur, opacity, Liquid Glass, background, shadows) are set by the mode and locked.${T(m[5] || '')}`,
    (m, T) => `Auto elige según tu equipo: ${m[1]} núcleos de CPU, ${m[2]} GB de RAM (estimación del navegador), GPU ${m[3]} → nivel «${T(m[4])}». Fuera de «Personalizado», los ajustes gráficos (animaciones, vidrio esmerilado, desenfoque, opacidad, Liquid Glass, fondo, sombras) los define el modo y quedan bloqueados.${T(m[5] || '')}`],
  [/^Aucun réglage ne correspond à « (.+) »\.$/, 'No setting matches “$1”.', 'Ningún ajuste coincide con «$1».'],
  [/^Version (\d+\.\d+\.\d+)$/, 'Version $1', 'Versión $1'],
  [/^Le modèle « (.+) » sera supprimé\.$/, 'The template “$1” will be deleted.', 'Se eliminará la plantilla «$1».'],
];
const SCOPE_WORDS = {
  en: { 'la sélection': 'the selection', 'tout le cours': 'the whole course' },
  es: { 'la sélection': 'la selección', 'tout le cours': 'todo el curso' },
};

const SKIP = '.ProseMirror, .ai-text, .note-body, #tree .label, .doc-name, .subject-name, .cl-name, .sub-name, textarea, [data-notr], .page, .ai-msg.user, .shape-text, .custom-caret, .set-search-in, .gs-input, .cs-search, .cs-custom';
const orig = new WeakMap();

function tr(text) {
  const raw = text;
  const trimmed = text.trim();
  if (!trimmed || lang === 'fr') return null;
  const dict = DICT[lang];
  if (dict[trimmed]) return raw.replace(trimmed, dict[trimmed]);
  const T = (x) => tr(x) ?? x;
  for (const [re, en, es] of PATTERNS) {
    const m = trimmed.match(re);
    if (m) {
      const rep = lang === 'es' ? es : en;
      let out = typeof rep === 'function' ? rep(m, T) : trimmed.replace(re, rep);
      out = out.replace(/\b(la sélection|tout le cours)\b/, (w) => SCOPE_WORDS[lang][w]);
      return raw.replace(trimmed, out);
    }
  }
  // listes séparées par « › » ou « · » : chaque fragment est traduit seul
  for (const sep of [' › ', ' · ', ' • ']) {
    if (trimmed.includes(sep)) {
      const parts = trimmed.split(sep);
      const out = parts.map(T);
      if (out.some((p, i) => p !== parts[i])) return raw.replace(trimmed, out.join(sep));
    }
  }
  return null;
}

function walk(root) {
  if (lang === 'fr' || !root) return;
  if (root.nodeType === 3) {
    if (root.parentElement && root.parentElement.closest(SKIP)) return;
    const t = tr(root.nodeValue);
    if (t != null && t !== root.nodeValue) root.nodeValue = t;
    return;
  }
  if (root.nodeType !== 1 || root.closest(SKIP) || ['SCRIPT', 'STYLE'].includes(root.tagName)) return;
  for (const attr of ['title', 'placeholder', 'aria-label']) {
    const v = root.getAttribute(attr);
    if (v) {
      const t = tr(v);
      if (t != null && t !== v) root.setAttribute(attr, t);
    }
  }
  for (const c of root.childNodes) walk(c);
}

export const getLanguage = () => lang;
/** Texte français d'origine d'un libellé affiché (utilisé par les blocages de fonctions). */
const reverse = {};
export const toFrench = (text) => {
  if (lang === 'fr') return text;
  reverse[lang] ||= new Map(Object.entries(DICT[lang]).map(([fr, out]) => [String(out).trim(), fr]));
  return reverse[lang].get(String(text).trim()) || text;
};
/** Fixe la langue sans observer le DOM (écran de chargement). */
export const setLang = (l) => {
  lang = l === 'en' || l === 'es' ? l : 'fr';
};

export const t = (fr) => (lang !== 'fr' ? tr(fr) ?? fr : fr);

export function initLanguage(l) {
  lang = l === 'en' || l === 'es' ? l : 'fr';
  document.documentElement.lang = lang;
  if (lang === 'fr') return;
  walk(document.body);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') walk(m.target);
      else if (m.type === 'attributes') walk(m.target);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
}
