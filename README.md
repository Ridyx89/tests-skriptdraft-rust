# Skript Draft — mon cahier numérique (V1.5.0)

Traitement de texte pour écrire ses cours sur une page à carreaux (Seyès), avec ruban à onglets, dessin vectoriel, formules mathématiques, annotations dans les marges et assistant IA. Depuis la 1.5.0, l’application repose sur **Rust et Tauri**.

## Installer
- `Skript-Draft-1.5.0-setup.exe` : installateur Windows en français, anglais ou espagnol (ouverture des fichiers `.skdt` et `.cahier` par double-clic ; les `.cahier` sont convertis en `.skdt`).
- `Skript-Draft-1.5.0-portable.exe` : exécutable sans installation. Il utilise les mêmes dossiers de données que la version installée.

L’affichage repose sur **Microsoft Edge WebView2**, présent sur la plupart des Windows 10 et 11 récents. L’application n’est pas signée : si Windows affiche « Windows a protégé votre ordinateur », cliquer sur **Informations complémentaires → Exécuter quand même**. Certains antivirus ou la protection intelligente des applications peuvent aussi la bloquer.

## Nouveautés de la 1.5.0
- **Comptes Skript Apps** (Paramètres > Compte), communs avec le site : connexion, inscription, envoi d’un cours vers ses appareils ou à un ami (20 Mo maximum, 5 envois en attente).
- **Mode simplifié** reprenant l’interface de Seyes 1.0.0, avec les sous-dossiers.
- **Onglet Plan**, blocs de code en couleur, lecture à voix haute et dictée (clé Groq).
- **Dessin** : tracé lissé, pression du stylet, règle, équerre et compas.
- **Sécurité** : mot de passe par cours (AES-256), protection d’une sélection ou d’une feuille, historique pouvant garder toutes les versions.
- **IA** : Groq, Gemini ou OpenRouter.
- **Interface** adaptée aux fenêtres étroites, listes déroulantes au thème de l’application et animations.
- Détection des mises à jour et signalement de bugs.

Le détail complet est dans le journal des versions de l’application.

## Fonctionnalités principales
- Onglets de documents, liens `[[ ]]` et rétroliens, recherche dans tout le classeur, palette de commandes, modèles.
- Formes (160), dessins vectoriels, traceur de fonctions, tableaux, images avec habillage et cadres.
- Révision active (textes masquables, interrogation), mode focus, statistiques.
- Correction orthographique et saisie automatique en français, anglais et espagnol ; interface dans ces trois langues.
- Import `.docx`, `.pdf`, `.md`, `.txt` ; export PDF, Word, Markdown, texte et « Pack Cours » ; impression.

## Données et sécurité

### Stockage
- **Cours** : `Documents\Skript Draft` par défaut, modifiable dans **Paramètres > Stockage** (avec copie possible des cours existants).
- **Classeurs et matières** : classeurs supplémentaires dans `.classeurs`, réglages d’une matière dans `.skript-folder.json`, ordre dans `.skript-order.json`, modèles dans `.modeles`.
- **Copie de sécurité** : avec un dossier personnalisé, une copie reste dans `Documents\Skript Draft`. Elle prend le relais si le dossier est inaccessible.
- **Suppression** : corbeille Windows, sinon dossier caché `.corbeille`.
- **Réglages et polices** : `%APPDATA%\Skript Draft`.
- **Clés d’IA** : Gestionnaire d’identification Windows. Elles sont à ressaisir en venant d’une version Electron.
- **Session du compte** : `account.json`, dans `%APPDATA%\fr.joshua.skript`. Ne pas partager ce fichier.

### Fichiers
- Une copie `.bak` et des versions horodatées (`.historique`) sont tenues pendant l’édition.
- Un cours protégé par mot de passe est chiffré. **Un mot de passe perdu ne peut pas être récupéré** ; la seule issue proposée est de supprimer le cours. Les PDF exportés ne sont pas chiffrés.
- La protection d’une sélection ou d’une feuille évite les fausses manipulations ; ce n’est pas un chiffrement.

## Limites connues de la version Rust
- Pas encore de suggestions d’orthographe au clic droit (le volet de correction reste disponible).
- Un fichier `.skdt` ne peut pas être glissé dans la fenêtre : utiliser « Ouvrir ».
- La recherche et la migration des anciens dossiers (`Seyes`, `Skript`, dossier `files` à côté du `.exe`) ne sont pas reprises.
- La taille et la position de la fenêtre ne sont pas mémorisées : elle s’ouvre agrandie.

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
Prérequis : [Node.js](https://nodejs.org) (LTS), [Rust](https://rustup.rs) et, sous Windows, les outils C++ de Visual Studio.

```bash
npm install
npm install --no-save @tauri-apps/cli@2
npx tauri icon build/icon.png
npx tauri dev
```

`lancer-rust.bat` enchaîne l’installation, la compilation et le lancement. L’ancienne version Electron reste disponible avec `npm start`, sans les fonctions propres à Rust.

### Compiler sur GitHub
**Actions > Build Windows > Run workflow** produit le setup et le portable (artefact `Skript-Draft-Windows`). Le dossier `build` doit contenir `icon.png`.

### Architecture
L’interface (HTML, CSS, JavaScript) est affichée par WebView2. Tout accès au système passe par des commandes Rust, appelées via `window.seyes`.

- `src-tauri/src/main.rs` : fenêtre, commandes et cycle de fermeture.
- `src-tauri/src/bridge.js` : définit `window.seyes`, gère le chiffrement des cours et la popup de mise à jour.
- Fichiers : `courses`, `library`, `listing`, `classeurs`, `templates`, `history`, `files`, `import`, `storage`, `mirror`, `settings`, `fonts` (`.rs`).
- Services : `account`, `account_commands`, `sync`, `ai`, `bug`, `update` ; système : `export` (PDF, impression), `capture`.
- `src/` : interface. `editor.js` (TipTap et pagination), `toolbar.js`, `drawing.js`, `settings-ui.js`, et `app/` (un module par fonctionnalité, dont `topbar.js`, `outline.js`, `audio.js`).
- Ajouts 1.5.0 : `password.js`, `protect.js`, `code-highlight.js`, `stroke.js`, `guides.js`.
- `classic.html` et `classic/` : mode simplifié (interface de Seyes 1.0.0).
- `public/` : fenêtre de capture d’écran ; `tools/banner.py` : images de l’installateur.
- `electron/` : ancienne version, conservée comme référence.

Les comptes, les envois et les signalements passent par le site `web.skript-apps.workers.dev` (Supabase). Les clés d’administration ne sont jamais dans l’application.

### Publier une nouvelle version
1. Mettre à jour la version dans `package.json`, `src-tauri/Cargo.toml` et `src-tauri/tauri.conf.json`.
2. Mettre la même valeur dans `APP_VERSION` et ajouter l’entrée en tête de `CHANGELOG` (`src/changelog.js`).
3. Adapter les noms des `.exe` dans `.github/workflows/build.yml`.
4. Si le format `.skdt` évolue : incrémenter `FORMAT_VERSION` et compléter `migrate()` (`src/format.js`).
5. Lancer **Build Windows**, puis publier la version sur le site pour que la popup de mise à jour la signale.
