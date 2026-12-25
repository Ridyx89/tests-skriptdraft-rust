# Skript Draft— mon cahier numérique (V1.5.0)

Traitement de texte pour écrire ses cours sur une page à carreaux (Seyès), avec ruban à onglets, dessin vectoriel, formules mathématiques, annotations dans les marges et assistant IA.

## Installer
- `SkriptDraft-Setup-1.4.1.exe` : installateur Windows (raccourci bureau + menu Démarrer, ouverture par double-clic sur les fichiers `.skdt` ; les anciens `.cahier` sont convertis en `.skdt` au lancement, seule l'extension change).
- `SkriptDraft-Portable-1.4.1.exe` : version portable sans installation.

Windows peut afficher « Windows a protégé votre ordinateur » (l'application n'est pas signée) : cliquer sur **Informations complémentaires → Exécuter quand même**.

### Stockage des cours et paramètres
- **Cours** : enregistrés par défaut dans `Documents\Skript Draft\…\<Chapitre>.skdt` si l'exécutable est sur le disque `C:`, sinon dans un dossier `files` créé à côté du `.exe`. L'emplacement est modifiable dans **Paramètres > Stockage** (avec copie possible des cours existants).
- **Premier lancement hors du disque `C:`** : l'application cherche d'abord des cours (`.skdt`) dans le dossier `files` à côté du `.exe`, puis dans `Documents\Skript Draft` (ou les anciens `Documents\Seyes` / `Documents\Skript`), et utilise le premier endroit où elle en trouve. Sans cours nulle part, elle garde `files`. Cette recherche n'a pas lieu si un emplacement a été choisi dans les paramètres.
- **Importer un dossier comme classeur** (menu **+** ou menu du classeur) : choisis un dossier du disque ; un nouveau classeur est créé dans l'espace de stockage avec la même arborescence (dossiers, fichiers `.md`, `.txt`, `.docx` et `.pdf` convertis en cours `.skdt` ; les autres types de fichiers, les éléments cachés et `node_modules` sont ignorés). Le dossier d'origine n'est jamais modifié : les changements ne touchent que la copie.
- **Classeurs et matières** : les classeurs supplémentaires sont rangés dans `.classeurs\` à l'intérieur du dossier de stockage ; les réglages propres à une matière sont enregistrés dans `.skript-folder.json` et l'ordre d'affichage dans `.skript-order.json`.
- **Copie de sécurité** : même si le dossier de sauvegarde est ailleurs que sur `C:`, une copie des cours est toujours conservée dans `Documents\Skript Draft`, sans demander l'avis de l'utilisateur. Si le dossier choisi est introuvable (clé USB éjectée, lecteur déconnecté), l'application se lance normalement avec cette copie ; les fichiers modifiés sont remis à jour dès que le dossier redevient disponible.
- **Suppression** : corbeille Windows ; si elle refuse, l'élément est déplacé dans `.corbeille` (dossier caché du dossier des cours).
- **Dossier trop large** (`C:\Users\<toi>`, racine d'un lecteur, AppData) : les cours sont rangés dans un sous-dossier `Skript Draft`.
- **Paramètres et clé API** : stockés dans `%APPDATA%\Skript Draft\settings.json` (ou, si tu viens d'une version antérieure, dans le dossier `%APPDATA%\Seyes` / `%APPDATA%\Skript` le plus récent, qui reste utilisé) (accessible via **Paramètres > À propos > Dossier des paramètres**) ; la clé API Groq est dans `groq.key` (même dossier), chiffrée via le coffre système Windows (`safeStorage`).
- **Apparence** : plusieurs fonds sont disponibles dans **Paramètres > Apparence** ; une image locale peut être sélectionnée comme fond et reste à son emplacement d’origine.

## Nouveautés de la 1.5.0

- **Comptes Skript Apps** (Paramètres > Compte) : connexion ou inscription, envoi d’un cours vers ses appareils ou à un ami.
- **Mode simplifié** reprenant l’interface de Seyes 1.0.0.
- **Onglet Plan**, blocs de code en couleur, **Écouter** et **Dicter** (clé Groq) dans l’onglet Accueil.
- **Dessin** : crayon lissé, pression du stylet, règle, équerre et compas.
- **Protection** d’une sélection ou d’une feuille, **mot de passe** (AES-256) et historique complet (menu « Ce cours »).
- **IA** : Groq, Gemini ou OpenRouter. Détection des mises à jour et signalement de bugs.

Un mot de passe perdu ne peut pas être récupéré.

## Compiler la version Rust (Tauri)

Sur GitHub : **Actions > Build Windows > Run workflow** produit le setup et le portable. Le dossier `build` doit contenir `icon.png`.

## Nouveautés de la 1.4.1

### Corrections et ajustements

- Fenêtre de modification d’une forme élargie : plus rien ne dépasse.
- Formes « traits » : bleu clair en mode sombre, bleu foncé en mode clair.
- Images, dessins et formes : toujours entièrement sur une seule page, quel que soit l’habillage.
- Puces : Tab décale en début de puce et insère une tabulation ailleurs, sans jamais sélectionner l’interface.
- Puces : alternance disque, cercle, carré sur tous les niveaux.
- Boutons de profil et de réinitialisation : dégradé animé au survol.
- Vignette de la zone de texte : « T » lisible en mode clair et sombre.
- Aperçu en direct : glissement à l’apparition et à la disparition ; lignes discrètes derrière le texte sur feuille sombre.
- Couleur de curseur personnalisée : le sélecteur apparaît et disparaît immédiatement.
- Double-clic dans une zone vide de la page pour y écrire.
- Remplacements automatiques regroupés dans l’onglet Correction, sans doublons.
- Nouvelle matière et nouveau classeur sans nom : nom par défaut.
- Sélecteur de couleur : 6 couleurs récentes en bas.

### Fonctionnalités

- **Formes** : poignées jaunes d'ajustement (arrondis, pointes, épaisseurs, étoiles, queues de bulles) sur environ 70 formes ; **export Word** des formes (en images, texte compris) avec habillage et ordre des plans.
- **Correction orthographique réelle** dans le volet (dictionnaires Hunspell fr / en / es via `nspell`, dans un worker) avec suggestions, « Aller à » et « Détails ».
- **Un seul dossier de données « Skript Draft »** : les anciens dossiers « Skript », « Seyes » et « Skript-old » sont fusionnés puis mis à la corbeille après vérification (aucune suppression définitive).
- **Installeur** : bannières « Skript Draft » (BMP 24 bits 164×314 et 150×57). **Écran de chargement** en français, anglais ou espagnol.
- **Interface** : second bouton du mode révision, favoris jusqu'à 20 (icônes légèrement plus petites), aperçu en direct fidèle (format, taille du texte, Seyès ≠ petits carreaux), Liquid Glass retiré (verre dépoli d'origine uniquement), tous les textes traduits en anglais et en espagnol.
- **Fichiers `.skdt`** : l'extension des cours passe de `.cahier` à `.skdt` (conversion automatique au lancement ; seule l'extension change, la structure interne reste identique).
- **Sauvegarde de sécurité** dans `Documents\Skript Draft`, toujours présente quel que soit le dossier choisi : l'application ne plante plus au lancement si ce dossier est absent (clé USB éjectée), et met à jour les fichiers modifiés quand il redevient disponible.
- **Polices** : ajout de n'importe quelle police Windows (Verdana, Segoe UI…) à partir d'un fichier de police.
- **Zoom** : un clic sur le pourcentage ouvre une fenêtre pour saisir un zoom de 50 à 200 % (décimales avec « , » ou « . »), avec mise à jour de la barre d'outils et de la barre inférieure. **Barre inférieure** : nombre de caractères sélectionnés (espaces inclus).
- **Couleurs** : les 6 dernières couleurs utilisées dans les sélecteurs de texte, de surlignage et de bordures.
- **Animations** : fondu + glissement au changement d'onglet des paramètres et à l'entrée / sortie du mode focus. **Corbeille** : confirmation dans le centre de notifications. **Nouveau chapitre sans nom** : nommé « Nouveau chapitre » avec notification.
- **Papier « Nuit »** : même rendu que « Feuille sombre » (texte inversé automatiquement). **Images** : réduites à la hauteur d'une page si elles sont plus hautes.
- **Corrections** : feuille sombre (curseur personnalisé seul et plus visible, texte et lignes dans le bon mode et au bon plan, y compris à la création d'une matière), espace avant la ponctuation (après un chiffre, et plus d'espace en anglais / espagnol), flèches (trait) et double flèche (trait), poignées jaunes maintenues, palette de commandes (défilement conservé à l'ajout d'un favori), décalage du filtre d'onglet après un changement de langue, aperçu en direct identique à la feuille (clair et sombre), puces alternant entre trois styles et décalage bloqué près de la marge droite, images jamais à cheval entre deux pages.
- **Dépendances** : après mise à jour, lancer `npm install` (nouveaux paquets `nspell`, `dictionary-fr`, `dictionary-en`, `dictionary-es`).

### Windows : application bloquée au lancement

Un exécutable **non signé** peut être bloqué par la « Protection intelligente des applications » (Smart App Control) ou par certains antivirus. Aucune option de code ne remplace une signature. Pour distribuer sans blocage : signer l'installeur et l'exécutable avec un certificat de signature de code (variables d'environnement `CSC_LINK` et `CSC_KEY_PASSWORD` : electron-builder signe alors automatiquement) ; préférer l'installeur à la version portable (qui s'extrait à chaque lancement, ce que les antivirus surveillent) ; en attendant, clic droit sur le fichier › Propriétés › « Débloquer », ou exclure le dossier d'installation de l'antivirus.

## Nouveautés de la 1.4.0

- **Onglets de documents** : un clic ouvre un chapitre en aperçu (italique), un double-clic ou la moindre modification l'épingle ; restauration au redémarrage ; message de confirmation avant de fermer un document non enregistré.
- **Formes comme dans Word** (Insertion › Formes) : 160 formes en 7 catégories — formes de base (34, dont la zone de texte), traits (19), flèches (27), bulles et légendes (17), symboles (15), organigrammes (28), étoiles et bannières (20) — avec texte, 8 poignées de redimensionnement et rotation.
- **Images, dessins et formes** (clic droit ou onglet Objet) : habillage du texte (aligné, encadré, adapté, au travers, haut et bas, derrière, devant), plan (premier plan, avancer, reculer, second plan), style et cadre (14 effets, intensité et couleur) et lien.
- **Dessins** : 8 poignées, recadrage automatique sur le tracé, **traceur de fonctions** (jusqu'à 4 courbes, asymptotes gérées) ; **tableaux** redimensionnables avec bordures et alignement vertical.
- **Révision active** : textes masquables, mode interrogation, caches créés par l'IA ; **mode focus** (document seul) et **modes de performance** (Auto, Performance, Graphismes, Personnalisé).
- **Liens `[[ ]]`**, rétroliens, **export « Pack Cours »**, **sommaire dynamique**, numérotation automatique des titres, **ordinaux** (1er, 2e, 2ème… en exposant).
- **Recherche dans tout le classeur** (Ctrl+Maj+F), **palette de commandes exhaustive** (Alt+Q), **modèles de documents** (trois par ligne, ajout manuel), statistiques et chronomètre de rédaction, capture d'écran, pinceau verrouillable, historique du presse-papiers.
- **Correction** : correcteur lexical (jamais dans les guillemets), cartes compactes avec « Aller à » et « Détails », langue du correcteur « Automatique », **espagnol** (interface, correction, saisie automatique).
- **Paramètres repensés** : ouverture sur Général, sous-sections dépliables dans la barre latérale, recherche instantanée, aperçu en direct (bouton en haut), réinitialisation par réglage, profils `.json`, thèmes prédéfinis, curseur de texte réellement personnalisable.
- **Pagination** : 54 contrôles convergents (avec retour arrière) garantissent qu'aucun texte ne reste entre deux pages (`window.__paginationReport()` dans la console des outils de développement affiche le bilan).
- **Sauvegardes** : versions horodatées dans `.historique` (1, 3, 5 ou 10) ; les modèles personnalisés sont rangés dans `.modeles` (dossier de stockage).

## Raccourcis par défaut (modifiables : Paramètres > Raccourcis)

| Raccourci | Action |
|---|---|
| Ctrl+B / I / U | Gras / italique / souligné |
| Ctrl+Maj+H | Surligner |
| Ctrl+Alt+1/2/3 | Titre 1 / 2 / 3 |
| Ctrl+M | Formule de maths (LaTeX / KaTeX) |
| Ctrl+Maj+M | Fraction (numérateur / dénominateur au choix) |
| Ctrl+K | Lien |
| Ctrl+Maj+D | Nouveau dessin |
| Ctrl+Maj+B | Encadrer le bloc |
| Ctrl+Maj+L / Ctrl+Maj+O | Liste à puces / liste numérotée |
| Ctrl+Entrée | Saut de page |
| Tab / Maj+Tab | Tabulation / retrait dans les listes |
| Ctrl+F / Ctrl+H | Rechercher / remplacer |
| Ctrl+N / Ctrl+Maj+N | Nouveau chapitre / nouvelle matière (ou sous-dossier) |
| Ctrl+S / Ctrl+Maj+S | Enregistrer / enregistrer une copie |
| Ctrl+E / Ctrl+P | Exporter en PDF / imprimer |
| Ctrl+\ | Afficher ou masquer le classeur |
| Ctrl+Tab / Ctrl+Maj+Tab | Onglet suivant / précédent |
| Ctrl+W | Fermer l'onglet actif |
| Ctrl+Maj+F | Rechercher dans tout le classeur |
| Ctrl+Maj+V | Historique du presse-papiers |
| [[ | Lien vers un autre chapitre |
| Échap | Quitter le pinceau verrouillé, le mode révision ou le mode focus |
| Alt+Q / Ctrl+Maj+P | Palette de commandes (toutes les fonctions et tous les réglages) |
| Ctrl+J | Assistant IA |
| Ctrl+Maj+I | Importer un document (`.txt`, `.docx`, `.pdf`, `.md`) |
| Ctrl+Maj+A | Ajouter une annotation dans la marge |
| Ctrl+, | Paramètres |
| F11 | Plein écran |

**Saisie automatique** : taper `I.` `I)` `1.` `1)` `a.` `a)` `A.` `->` ou `•` suivi d'un espace au début d'une ligne crée automatiquement la liste correspondante.

## Modifier le code
Prérequis : [Node.js](https://nodejs.org) (version LTS).

```bash
npm install
npm start
npm run dev
npm run dist
```

### Structure du projet
> Règle du dossier `src/app/` : un module ne contient que des déclarations (fonctions, constantes). Tout ce qui s'exécute au démarrage (création de l'interface, écouteurs d'événements) est dans une fonction `init…()` appelée par `src/main.js`, ce qui évite les problèmes d'ordre de chargement entre modules.

- `electron/main.cjs` : processus principal Electron (fenêtre, menus, gestion sécurisée des fichiers `.skdt`, classeurs, paramètres, clé IA chiffrée, appels API Groq)
- `electron/preload.cjs` : pont IPC sécurisé (`contextBridge`) entre l'interface et Windows
- `src/main.js` : point d'entrée. Il charge le CSS et le code étape par étape derrière l'écran de chargement (`src/splash.js`, dont le HTML est dans `index.html`), puis appelle dans l'ordre les étapes de démarrage listées dans `src/app/startup.js`
- `src/app/` : le code de l'interface, découpé par fonctionnalité
  - `core.js` : état partagé (`state`), accès à l'API Electron, références de l'éditeur / du ruban / de l'IA
  - `layout.js` : construction de la fenêtre (barre latérale, ruban, feuille, barre d'état) — `buildLayout()`
  - `pages.js` : rendu des pages, calibrage de la grille, look du cours, zoom, barre d'état
  - `document.js` : ouverture, enregistrement, récupération et fermeture d'un cours
  - `library.js` : arbre du classeur (données, rendu, glisser-déposer, menus)
  - `library-actions.js` : créer / renommer / supprimer, classeurs (dont l'import d'un dossier comme classeur), réglages des matières
  - `insert.js` : insertions (image, formule, dessin, fraction, symboles, lien, date, sommaire), casse, pinceau
  - `frame.js` : encadrés · `spacing.js` : interligne et espacement · `header-footer.js` : en-tête et pied de page
  - `import-export.js` : import de documents (`fileToCahier` convertit un document en cours), export PDF / Word / Markdown / texte, impression
  - `app-actions.js` : thème, retraits, ouverture des paramètres, état de la connexion
  - `editor-setup.js`, `toolbar-setup.js`, `shortcuts-setup.js`, `ai-host.js`, `context-menu.js`, `commands.js` : création de l'éditeur, du ruban, des raccourcis, des actions de l'IA, du menu clic droit et des commandes du menu natif
  - `boot.js` : chargement des réglages, du classeur et du dernier cours
  - `logo.js`, `paths.js`, `welcome-content.js` : logo, utilitaires de chemins, cours d'accueil
- `src/editor.js` : éditeur TipTap + moteur de mise en page dynamique sur grille millimétrée (carreaux, sauts de page automatiques, formules en ligne)
- `src/extensions.js` : extensions TipTap (encadrés, mots encadrés, dessins, saut de page, retrait, tabulation, styles de puces/numérotations)
- `src/toolbar.js` : ruban à onglets et barre contextuelle des tableaux
- `src/media-resize.js` (+ `.css`) : vue commune aux images et aux dessins (poignées de taille, rotation)
- `src/drawing.js`, `src/drawing-core.js` : éditeur de dessin vectoriel (SVG) et assainissement / conversion PNG
- `src/math-dialog.js` : fenêtre d'édition des formules mathématiques (LaTeX + aperçu KaTeX)
- `src/annotations.js` : annotations libres dans les marges
- `src/find.js` : barre de recherche et remplacement
- `src/ai.js`, `src/aitools.js` : assistant IA (Groq) et outils d'action sur le document et l'application
- `src/io-docx.js` : générateur Word, chargé seulement au premier export (avec `mammoth` pour l'import `.docx`)
- `src/io.js` : export Word (`.docx` avec formules OMML), Markdown (`.md`), texte brut (`.txt`), import `.docx` / `.md` / `.txt`, rendu Markdown sécurisé
- `src/pdfimport.js` : extraction et structuration d'import PDF (`pdfjs-dist`)
- `src/autocorrect.js` : correction automatique et typographie à la frappe
- `src/settings.js`, `src/settings-ui.js`, `src/shortcuts.js` : gestion des préférences, thèmes, animations et raccourcis personnalisables
- `src/format.js` : schéma des fichiers `.skdt` (v2) et migration ascendante depuis la v1
- `src/fonts.js`, `src/changelog.js`, `src/i18n.js` : catalogue des 30 polices, journal des versions, traduction FR / EN
- `src/ctxmenu.js`, `src/colorpicker.js`, `src/modal.js` : menu clic droit personnalisé, sélecteur de couleur avec pipette et boîtes de dialogue
- `src/mock.js` : simulation de l'API Electron pour les tests dans un navigateur
- `src/styles.css`, `src/styles-1-2.css`, `src/styles-1-4.css` : design de l'interface, rendu des feuilles Seyès, règles d'impression, onglets, révision et réglages
- `src/pagination-guard.js` : 54 garde-fous du système de pages (assainissement des sauts, positions valides, vérification du rendu réel)
- `src/extensions-140.js` : extensions TipTap 1.4.0 (masquage, sommaire, liens `[[ ]]`, numérotation, tableaux, retraits, révision, focus)
- `src/shapes.js`, `src/media-extras.js` : les 160 formes (nœud « forme », galerie, modification) ; habillage, plan, cadre et lien des images, dessins et formes
- `src/perf.js`, `src/app/display.js` : modes de performance et mode focus
- `src/selectui.js`, `src/command-registry.js`, `src/app/palette-commands.js` : sélecteurs personnalisés (police, taille) et palette de commandes exhaustive
- `src/spell-worker.js`, `src/spell-engine.js` : correcteur orthographique réel (nspell + dictionnaires Hunspell) exécuté dans un worker
- `src/i18n.js`, `src/i18n-es.js`, `src/i18n-new.js`, `src/i18n-more.js`, `src/i18n-shapes.js` : interface en français, anglais et espagnol ; `src/app/spell-lang.js` : langue du correcteur automatique
- `src/plotter.js` : analyseur d'expressions et rendu SVG du traceur de fonctions ; `src/lexical.js` : correcteur lexical ; `src/themes.js` : thèmes prédéfinis
- `src/app/doc-tabs.js`, `gsearch.js`, `templates.js`, `features-140.js` : onglets de documents, recherche globale, modèles, révision / statistiques / liens
- `electron/capture.html`, `capture.js`, `capture-preload.cjs` : fenêtre de sélection de zone de la capture d'écran
- `src/logo.svg`, `build/` : logo vectoriel de l'application, icônes Windows et script d'installation (`installer.nsh`)

### Publier une nouvelle version
1. Mettre à jour `"version"` dans `package.json`.
2. Mettre la même valeur dans `APP_VERSION` et ajouter une entrée en tête de `CHANGELOG` dans `src/changelog.js`.
3. Si le format des fichiers `.skdt` évolue : incrémenter `FORMAT_VERSION` et ajouter la migration dans `migrate()` (`src/format.js`).
4. Lancer `npm run dist` pour générer les exécutables dans `release/`.

### Compatibilité et sécurité des fichiers
- Chaque `.skdt` embarque son numéro de format. Un cours d'une version antérieure est migré automatiquement à l'ouverture avec création d'une copie de sécurité `.vN.bak`.
- Un cours créé par une version **plus récente** s'ouvre en lecture seule afin d'éviter toute perte de données.
- Une sauvegarde glissante (`.bak`) est maintenue lors de l'édition et un assistant de récupération permet de restaurer un fichier `.skdt` endommagé (en conservant l'original sous l'extension `.corrompu`).
