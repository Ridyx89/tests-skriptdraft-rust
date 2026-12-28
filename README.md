# Skript Draft — mon cahier numérique (V1.5.1b3)

Traitement de texte pour écrire ses cours sur une page à carreaux (Seyès), avec ruban à onglets, dessin vectoriel, formules mathématiques, annotations dans les marges et assistant IA. Version **1.5.1b3**. L’application repose sur **Rust et Tauri** et existe pour **Windows, macOS et Linux**.

## Installer

| Système | Installateur | Version portable |
|---|---|---|
| Windows | `Skript-Draft-1.5.1b3-setup.exe` | `Skript-Draft-1.5.1b3-portable.exe` |
| macOS | `Skript-Draft-1.5.1b3-macOS.dmg` | `Skript-Draft-1.5.1b3-macOS-portable.zip` |
| Linux | `Skript-Draft-1.5.1b3-linux.deb` | `Skript-Draft-1.5.1b3-linux-portable.AppImage` |

- Les fichiers `.skdt` et `.cahier` s’ouvrent par double-clic (les `.cahier` sont convertis en `.skdt`).
- Un cours protégé par mot de passe est chiffré. **Un mot de passe perdu ne peut pas être récupéré** ; la seule issue proposée est de supprimer le cours. Les PDF exportés ne sont pas chiffrés.
- La protection d’une sélection ou d’une feuille évite les fausses manipulations ; ce n’est pas un chiffrement.
- « Portable » : rien à installer. Les réglages restent dans le profil de l’utilisateur.

## Différences selon le système

- macOS : application non notariée. Au premier lancement, clic droit > Ouvrir (ou Réglages > Confidentialité et sécurité > Ouvrir quand même). La capture d’écran demande l’autorisation « Enregistrement de l’écran ».
- macOS et Linux : « Exporter en PDF » ouvre la fenêtre d’impression (« Enregistrer au format PDF »). Sous Linux, la capture utilise gnome-screenshot, spectacle, xfce4-screenshooter, maim, scrot ou grim + slurp.
- Linux : la clé d’IA est gardée par le trousseau (Secret Service) ; rendre l’AppImage exécutable avec `chmod +x`.
- Sur Mac, la touche ⌘ remplace Ctrl.

## Nouveautés 1.5.1

Blocage des fonctionnalités depuis le site, rognage des images, dessins et formes, Paramètres > Aide avec FAQ et recherche, suggestions d’orthographe au clic droit, dépôt de cours dans la fenêtre, migration des anciens dossiers, fenêtre mémorisée. Le détail est dans Paramètres > À propos.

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

`lancer-rust.bat` (Windows) ou `./lancer-rust.sh` (macOS, Linux) enchaîne l’installation, la compilation et le lancement. L’ancienne version Electron reste disponible avec `npm start`, sans les fonctions propres à Rust.

### Compiler sur GitHub
**Actions > Build Windows, macOS et Linux > Run workflow** produit les six fichiers (trois artefacts). Le dossier `build` doit contenir `icon.png`.

### Architecture
L’interface (HTML, CSS, JavaScript) est affichée par WebView2 (Windows) ou WebKit (macOS, Linux). Tout accès au système passe par des commandes Rust, appelées via `window.seyes`.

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
5. Lancer **Build Windows, macOS et Linux**, puis publier la version sur le site pour que la popup de mise à jour la signale.
