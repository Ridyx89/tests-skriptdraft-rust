export const WELCOME_HTML = `
<h1>Bienvenue dans Skript Draft</h1>
<p>Skript Draft est ton cahier numérique : tu écris tes cours sur une vraie page à <strong>grands carreaux</strong>, et tout est <mark data-color="#fff27a">enregistré automatiquement</mark>.</p>
<h2>1. Organiser ses cours</h2>
<p>À gauche, le <strong>classeur</strong> : une <em>matière</em> par dossier, un <em>chapitre</em> par cours. Survole une matière et clique sur <strong>+</strong> pour ajouter un chapitre, ou glisse-dépose tes dossiers pour les réorganiser.</p>
<h2>2. Mettre en forme</h2>
<ul>
<li><p><strong>Gras</strong> (Ctrl+B), <em>italique</em> (Ctrl+I), <u>souligné</u> (Ctrl+U), <s>barré</s></p></li>
<li><p>Surligneurs : <mark data-color="#fff27a">jaune</mark>, <mark data-color="#b8f5c8">vert</mark>, <mark data-color="#ffc2e2">rose</mark>, <mark data-color="#bfe6ff">bleu</mark> (Ctrl+Maj+H)</p></li>
<li><p>Couleurs : <span style="color:#1a4fd6">bleu stylo</span>, <span style="color:#d32f2f">rouge</span>, <span style="color:#2e7d32">vert</span></p></li>
<li><p>Indices et exposants : H<sub>2</sub>O, m<sup>2</sup></p></li>
</ul>
<h3>Raccourcis malins</h3>
<p>Tape <code>-</code> puis espace pour une liste, <code>1.</code> pour une liste numérotée, <code>##</code> pour un titre.</p>
<blockquote><p><strong>À retenir :</strong> l'encadré sert pour les définitions et les propriétés importantes.</p></blockquote>
<h2>3. Formules de maths</h2>
<p>Appuie sur <strong>Ctrl+M</strong> : par exemple <span data-type="inline-math" data-latex="\\Delta = b^2 - 4ac"></span>. Clique sur une formule pour la modifier.</p>
<div data-type="block-math" data-latex="x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}"></div>
<h2>4. Tableaux et images</h2>
<table><tr><th><p>Raccourci</p></th><th><p>Action</p></th></tr><tr><td><p>Ctrl+V</p></td><td><p>Coller une capture d'écran</p></td></tr><tr><td><p>Ctrl+E</p></td><td><p>Exporter en PDF</p></td></tr><tr><td><p>Ctrl+P</p></td><td><p>Imprimer</p></td></tr></table>
<h2>5. Nouveautés de la 1.4.0</h2>
<ul>
<li><p><strong>Onglets</strong> : garde plusieurs chapitres ouverts et passe de l'un à l'autre avec Ctrl+Tab</p></li>
<li><p><strong>Révision</strong> : masque un mot-clé puis interroge-toi avec le mode révision</p></li>
<li><p><strong>Liens</strong> : tape <code>[[</code> pour relier deux chapitres</p></li>
<li><p><strong>Recherche</strong> : Ctrl+Maj+F cherche dans tout le classeur</p></li>
</ul>
<h2>Rappel des nouveautés de la 1.3.0</h2>
<ul>
<li><p><strong>Import de classeur complet</strong> : transforme un dossier existant (Word, PDF, Markdown, texte) en classeur prêt à l'emploi</p></li>
<li><p><strong>Tableaux et mise en page sur mesure</strong> : surligne des cases, lignes ou colonnes entières, sélectionne une ligne au triple-clic et ajuste finement l'espacement du texte</p></li>
<li><p><strong>Dessins et images libres</strong> : redimensionne sur 8 points et fais pivoter tes schémas et photos</p></li>
<li><p><strong>Encadrements et palettes enrichies</strong> : personnalise l'épaisseur, le style et la couleur de tes cadres, avec plus de couleurs triées par nuance</p></li>
<li><p><strong>Fractions et carreaux Seyès améliorés</strong> : signe moins devant la fraction, transformation auto de <code>1/2</code> et alignement sans décalage sur les carreaux</p></li>
</ul>
<h2>6. Mes devoirs</h2>
<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Installer Skript Draft</p></li><li data-type="taskItem" data-checked="false"><p>Créer ma première matière</p></li></ul>
<p></p>`;
