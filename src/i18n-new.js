// Textes ajoutés en 1.4.0. Format : français ¦ English ¦ español, une entrée par ligne.
const RAW = `
Aligné sur le texte¦In line with text¦En línea con el texto
Encadré par le texte¦Square¦Cuadrado
Adapté au texte¦Tight¦Estrecho
Au travers du texte¦Through¦A través
Texte en haut et en bas¦Top and bottom¦Superior e inferior
Derrière le texte¦Behind text¦Detrás del texto
Devant le texte¦In front of text¦Delante del texto
Aucun cadre¦No frame¦Sin marco
Cadre fin¦Thin frame¦Marco fino
Cadre épais noir¦Thick black frame¦Marco grueso negro
Pointillés¦Dotted¦Punteado
Tirets¦Dashed¦Guiones
Double trait¦Double line¦Línea doble
Contours arrondis¦Rounded outline¦Contorno redondeado
Ovale¦Oval¦Óvalo
Ombre portée¦Drop shadow¦Sombra paralela
Lueur¦Glow¦Resplandor
Cadre photo¦Photo frame¦Marco de foto
Polaroïd¦Polaroid¦Polaroid
Biseauté¦Beveled¦Biselado
Néon¦Neon¦Neón
Épaisseur¦Thickness¦Grosor
Arrondi¦Roundness¦Redondeo
Épaisseur du trait¦Line thickness¦Grosor de línea
Distance de l’ombre¦Shadow distance¦Distancia de la sombra
Rayon de la lueur¦Glow radius¦Radio del resplandor
Épaisseur du cadre¦Frame thickness¦Grosor del marco
Relief¦Relief¦Relieve
Intensité du néon¦Neon intensity¦Intensidad del neón
Style et cadre¦Style and frame¦Estilo y marco
Aperçu¦Preview¦Vista previa
Couleur¦Color¦Color
Appliquer¦Apply¦Aplicar
Annuler¦Cancel¦Cancelar
Habillage du texte¦Text wrapping¦Ajuste del texto
Habillage¦Wrapping¦Ajuste
Objet à gauche¦Object on the left¦Objeto a la izquierda
Objet à droite¦Object on the right¦Objeto a la derecha
Ordre (profondeur du plan)¦Order (layer depth)¦Orden (profundidad de capa)
Premier plan¦Bring to front¦Traer al frente
Avancer d’un plan¦Bring forward¦Traer adelante
Reculer d’un plan¦Send backward¦Enviar atrás
Second plan¦Send to back¦Enviar al fondo
Plan¦Layer¦Capa
Style¦Style¦Estilo
Plus d’effets, intensité et couleur…¦More effects, intensity and color…¦Más efectos, intensidad y color…
Modifier le lien…¦Edit link…¦Editar enlace…
Ajouter un lien…¦Add a link…¦Añadir un enlace…
Supprimer le lien¦Remove link¦Quitar enlace
Lien de l’objet¦Object link¦Enlace del objeto
Adresse invalide¦Invalid address¦Dirección no válida
Lien ajouté (Ctrl + clic sur l’objet pour l’ouvrir)¦Link added (Ctrl + click the object to open it)¦Enlace añadido (Ctrl + clic en el objeto para abrirlo)
Ajouter ou modifier le lien de l’objet¦Add or edit the object's link¦Añadir o editar el enlace del objeto
Disposition¦Layout¦Disposición
Forme¦Shape¦Forma
Formes¦Shapes¦Formas
Insérer une forme : zone de texte, flèches, bulles, symboles, organigrammes, étoiles…¦Insert a shape: text box, arrows, callouts, symbols, flowchart, stars…¦Insertar una forma: cuadro de texto, flechas, llamadas, símbolos, diagramas de flujo, estrellas…
Rechercher une forme…¦Search for a shape…¦Buscar una forma…
Aucune forme trouvée.¦No shape found.¦No se encontró ninguna forma.
Modifier le texte et l’apparence…¦Edit text and appearance…¦Editar texto y apariencia…
Double-clic pour modifier le texte et l’apparence¦Double-click to edit the text and appearance¦Doble clic para editar el texto y la apariencia
Texte dans la forme…¦Text inside the shape…¦Texto dentro de la forma…
Texte¦Text¦Texto
Taille du texte (pt)¦Text size (pt)¦Tamaño del texto (pt)
Alignement¦Alignment¦Alineación
À gauche¦Left¦A la izquierda
Centré¦Centered¦Centrado
À droite¦Right¦A la derecha
Couleur du texte¦Text color¦Color del texto
Remplissage¦Fill¦Relleno
Couleur du trait¦Line color¦Color de línea
Style du trait¦Line style¦Estilo de línea
Trait plein¦Solid line¦Línea continua
Formes de base¦Basic shapes¦Formas básicas
Traits¦Lines¦Líneas
Flèches¦Arrows¦Flechas
Bulles et légendes¦Callouts¦Llamadas
Symboles¦Symbols¦Símbolos
Organigrammes¦Flowchart¦Diagrama de flujo
Étoiles et bannières¦Stars and banners¦Estrellas y cintas
Ajoute des titres (Titre 1, 2, 3) : ils apparaîtront ici automatiquement.¦Add headings (Heading 1, 2, 3): they will appear here automatically.¦Añade títulos (Título 1, 2, 3): aparecerán aquí automáticamente.
Sommaire¦Contents¦Índice
Courbes et fonctions f(x)¦Curves and functions f(x)¦Curvas y funciones f(x)
Tracer¦Plot¦Trazar
Texte du dessin¦Drawing text¦Texto del dibujo
Couleur personnalisée¦Custom color¦Color personalizado
Couleur personnalisée…¦Custom color…¦Color personalizado…
Supprimer le dessin¦Delete drawing¦Eliminar el dibujo
Mettre à jour¦Update¦Actualizar
Succès¦Success¦Éxito
Tout désélectionner¦Deselect all¦Deseleccionar todo
Annuler la sélection¦Cancel selection¦Cancelar la selección
Du plus récent au plus ancien¦Newest first¦De más reciente a más antiguo
Du plus ancien au plus récent¦Oldest first¦De más antiguo a más reciente
Non lues en premier¦Unread first¦No leídas primero
Lues en premier¦Read first¦Leídas primero
Vider le centre de notifications¦Clear the notification center¦Vaciar el centro de notificaciones
Supprimer toutes les notifications ?¦Delete all notifications?¦¿Eliminar todas las notificaciones?
Tout est lu¦All read¦Todo leído
Pinceau : copie la mise en forme du texte sélectionné, puis clique à nouveau sur un autre texte (double-clic : pinceau verrouillé)¦Format painter: copies the selected text's formatting, then click on other text (double-click: locked painter)¦Copiar formato: copia el formato del texto seleccionado; luego haz clic en otro texto (doble clic: pincel bloqueado)
Historique du presse-papiers (Ctrl+Maj+V)¦Clipboard history (Ctrl+Shift+V)¦Historial del portapapeles (Ctrl+Mayús+V)
Historique du presse-papiers¦Clipboard history¦Historial del portapapeles
Masquer pour réviser : cache la sélection derrière un cache cliquable¦Hide to revise: covers the selection with a clickable mask¦Ocultar para repasar: tapa la selección con una máscara en la que se puede hacer clic
Masquer pour réviser¦Hide to revise¦Ocultar para repasar
Révision¦Revision¦Repaso
Révision et focus¦Revision and focus¦Repaso y enfoque
Mode révision¦Revision mode¦Modo de repaso
Mode focus¦Focus mode¦Modo de enfoque
Masquer / interroger : cache les zones à retenir¦Hide / quiz: hides the areas to remember¦Ocultar / preguntar: oculta las zonas que hay que recordar
Masquer tout sauf le document en cours d’édition¦Hide everything except the document being edited¦Ocultar todo salvo el documento que se está editando
Quitter le mode focus¦Exit focus mode¦Salir del modo de enfoque
Tout révéler¦Reveal all¦Mostrar todo
Tout remasquer¦Hide all again¦Ocultar todo de nuevo
Mode révision : masque les zones à retenir¦Revision mode: hides the areas to remember¦Modo de repaso: oculta las zonas que hay que recordar
Capture d'écran : trace une zone à l'écran, elle est insérée dans le cours¦Screenshot: draw a region on screen and it is inserted into the course¦Captura de pantalla: traza una zona en la pantalla y se inserta en el curso
Capture¦Capture¦Captura
Masquer Skript Draft pendant la capture¦Hide Skript Draft during capture¦Ocultar Skript Draft durante la captura
Masquer l’app¦Hide app¦Ocultar la app
Capture insérée ✓¦Capture inserted ✓¦Captura insertada ✓
Ouvre un chapitre modifiable d’abord¦Open an editable chapter first¦Abre primero un capítulo editable
Ouvre un chapitre d’abord¦Open a chapter first¦Abre primero un capítulo
Souligné (Ctrl+U)¦Underline (Ctrl+U)¦Subrayado (Ctrl+U)
Style du paragraphe¦Paragraph style¦Estilo de párrafo
À retenir¦Remember¦Recordar
Encadré « à retenir »¦“Remember” box¦Recuadro «recordar»
Interligne et espacement des paragraphes¦Line and paragraph spacing¦Interlineado y espaciado de párrafos
Encadrer le bloc (bordure, fond…)¦Frame the block (border, fill…)¦Enmarcar el bloque (borde, relleno…)
Choisis la taille¦Choose the size¦Elige el tamaño
Ou choisis le nombre (1 à 15)¦Or choose the number (1 to 15)¦O elige el número (1 a 15)
Insérer une image (ou colle une capture avec Ctrl+V)¦Insert an image (or paste a screenshot with Ctrl+V)¦Insertar una imagen (o pega una captura con Ctrl+V)
Fraction : tu choisis ce qu'il y a en haut et en bas¦Fraction: you choose what goes on top and bottom¦Fracción: tú eliges lo que va arriba y abajo
Modifier le dessin sélectionné (ou double-clic dessus)¦Edit the selected drawing (or double-click it)¦Editar el dibujo seleccionado (o doble clic sobre él)
Encadrer le bloc de texte (style, couleur, fond)¦Frame the text block (style, color, fill)¦Enmarcar el bloque de texto (estilo, color, relleno)
Taille d'écriture par défaut du cours¦Course default font size¦Tamaño de escritura predeterminado del curso
Feuille d'écriture sombre (le texte noir devient blanc et inversement)¦Dark writing sheet (black text becomes white and vice versa)¦Hoja de escritura oscura (el texto negro pasa a blanco y viceversa)
Numérotation automatique des titres¦Automatic heading numbering¦Numeración automática de títulos
Numérotation¦Numbering¦Numeración
Écriture¦Writing¦Escritura
En-tête / pied¦Header / footer¦Encabezado / pie
Largeur de l’objet en millimètres¦Object width in millimeters¦Ancho del objeto en milímetros
Taille et rotation¦Size and rotation¦Tamaño y rotación
Rétablir la taille et la rotation¦Reset size and rotation¦Restablecer tamaño y rotación
Rétablir¦Reset¦Restablecer
Rechercher une commande (Alt+Q ou Ctrl+Maj+P)¦Search for a command (Alt+Q or Ctrl+Shift+P)¦Buscar un comando (Alt+Q o Ctrl+Mayús+P)
Rechercher une commande¦Search for a command¦Buscar un comando
Replier le tiroir du ruban¦Collapse the ribbon drawer¦Contraer el cajón de la cinta
Déplier le tiroir du ruban¦Expand the ribbon drawer¦Expandir el cajón de la cinta
Barre supérieure¦Top bar¦Barra superior
Épingle tes outils depuis la palette de commandes.¦Pin your tools from the command palette.¦Fija tus herramientas desde la paleta de comandos.
Aucune commande trouvée¦No command found¦Ningún comando encontrado
Retirer des favoris¦Remove from favorites¦Quitar de favoritos
Épingler dans Favoris¦Pin to Favorites¦Fijar en Favoritos
Favoris pleins : 8 outils maximum. Retire-en un pour en ajouter un autre.¦Favorites full: 8 tools maximum. Remove one to add another.¦Favoritos llenos: máximo 8 herramientas. Quita una para añadir otra.
★ Favoris¦★ Favorites¦★ Favoritos
Colonne à droite¦Column on the right¦Columna a la derecha
Colonne à gauche¦Column on the left¦Columna a la izquierda
En-tête¦Header¦Encabezado
Surligner dans le tableau¦Highlight in table¦Resaltar en la tabla
Retirer le fond¦Remove fill¦Quitar relleno
Bordures¦Borders¦Bordes
Extérieures¦Outside¦Exteriores
Horizontales¦Horizontal¦Horizontales
Toutes¦All¦Todas
Disposition¦Layout¦Disposición
Plein¦Solid¦Continuo
Haut¦Top¦Arriba
Centré¦Centered¦Centrado
Bas¦Bottom¦Abajo
Égaliser les colonnes¦Equalize columns¦Igualar columnas
Égaliser les colonnes du tableau¦Equalize table columns¦Igualar las columnas de la tabla
Mise en forme de la sélection¦Format the selection¦Formato de la selección
Insérer une formule¦Insert a formula¦Insertar una fórmula
Demander à l’IA¦Ask the AI¦Preguntar a la IA
Les fautes usuelles sont repérées automatiquement. Pour ajouter une autre faute signalée par Windows, fais un clic droit sur le mot souligné.¦Common mistakes are detected automatically. To add another mistake flagged by Windows, right-click the underlined word.¦Las faltas habituales se detectan automáticamente. Para añadir otra falta señalada por Windows, haz clic derecho en la palabra subrayada.
Aucune faute à ajouter¦No mistake to add¦Ninguna falta que añadir
Aucune faute détectée.¦No mistakes detected.¦No se detectó ninguna falta.
Aller à cet endroit du document¦Go to this place in the document¦Ir a este lugar del documento
Aller à¦Go to¦Ir a
Examiner dans le texte¦Inspect in the text¦Examinar en el texto
Afficher toutes les actions¦Show all actions¦Mostrar todas las acciones
Détails¦Details¦Detalles
Ignorer¦Ignore¦Ignorar
Vérifier une par une¦Check one by one¦Revisar una por una
Ajouter tout au dictionnaire¦Add all to dictionary¦Añadir todo al diccionario
Corriger → ¦Correct → ¦Corregir → 
Expression¦Expression¦Expresión
Mot vague¦Vague word¦Palabra vaga
Répétition¦Repetition¦Repetición
Synonymes¦Synonyms¦Sinónimos
Lexique — synonymes¦Lexicon — synonyms¦Léxico — sinónimos
Ouvrir le correcteur…¦Open the checker…¦Abrir el corrector…
Équilibré¦Balanced¦Equilibrado
Personnalisé¦Custom¦Personalizado
Performance¦Performance¦Rendimiento
Graphismes¦Graphics¦Gráficos
Performances¦Performance¦Rendimiento
Mode de performance¦Performance mode¦Modo de rendimiento
Remettre la valeur par défaut¦Restore default value¦Restablecer el valor predeterminado
Réinitialiser ce réglage¦Reset this setting¦Restablecer este ajuste
Réglage graphique géré par le mode de performance : choisis « Personnalisé » pour le modifier¦Graphics setting managed by the performance mode: choose “Custom” to change it¦Ajuste gráfico gestionado por el modo de rendimiento: elige «Personalizado» para modificarlo
Langue et sauvegarde¦Language and saving¦Idioma y guardado
Automatique (langue détectée dans le texte)¦Automatic (language detected in the text)¦Automático (idioma detectado en el texto)
Fenêtre au démarrage¦Window at startup¦Ventana al iniciar
Thème et couleurs¦Theme and colors¦Tema y colores
Choisir une image…¦Choose an image…¦Elegir una imagen…
Choisis une image locale ; elle reste à son emplacement d’origine.¦Choose a local image; it stays where it is.¦Elige una imagen local; permanece en su ubicación original.
Luminosité de l’image¦Image brightness¦Brillo de la imagen
Flou de l’image de fond¦Background image blur¦Desenfoque de la imagen de fondo
Verre et reliefs¦Glass and depth¦Vidrio y relieves
Effet Liquid Glass¦Liquid Glass effect¦Efecto Liquid Glass
Reflets, réfraction et saturation du verre sur la barre latérale, la barre supérieure, le ruban, les menus, popups, notifications et le menu clic droit. 0 % = verre classique.¦Glass highlights, refraction and saturation on the sidebar, top bar, ribbon, menus, popups, notifications and context menu. 0% = classic glass.¦Reflejos, refracción y saturación del vidrio en la barra lateral, la barra superior, la cinta, los menús, ventanas emergentes, notificaciones y el menú contextual. 0 % = vidrio clásico.
Intensité précise du flou¦Precise blur intensity¦Intensidad exacta del desenfoque
De 0 à 32 px par pas de 2 px (remplace le niveau ci-dessus).¦From 0 to 32 px in steps of 2 px (replaces the level above).¦De 0 a 32 px en pasos de 2 px (sustituye al nivel anterior).
Opacité des panneaux¦Panel opacity¦Opacidad de los paneles
Onglets de documents¦Document tabs¦Pestañas de documentos
Densité des onglets¦Tab density¦Densidad de las pestañas
Compacts (icône + titre court)¦Compact (icon + short title)¦Compactas (icono + título corto)
Larges (titre complet + matière)¦Wide (full title + subject)¦Anchas (título completo + asignatura)
Pastille de couleur de la matière sur chaque onglet¦Subject color dot on each tab¦Punto de color de la asignatura en cada pestaña
Bouton de fermeture ×¦Close button ×¦Botón de cierre ×
Toujours visible¦Always visible¦Siempre visible
Au survol¦On hover¦Al pasar el ratón
Double-clic / molette seulement¦Double-click / middle-click only¦Solo doble clic / rueda
Position d’un nouvel onglet¦New tab position¦Posición de una pestaña nueva
Tout à droite¦Far right¦Todo a la derecha
À côté de l’onglet actif¦Next to the active tab¦Junto a la pestaña activa
Barre d’état¦Status bar¦Barra de estado
Numéro de page¦Page number¦Número de página
Nombre de mots¦Word count¦Número de palabras
Nombre de caractères¦Character count¦Número de caracteres
Temps de lecture estimé¦Estimated reading time¦Tiempo de lectura estimado
Chronomètre de rédaction du chapitre¦Chapter writing timer¦Cronómetro de redacción del capítulo
Heure actuelle (utile en plein écran F11)¦Current time (useful in F11 full screen)¦Hora actual (útil a pantalla completa F11)
Affichage et focus¦Display and focus¦Visualización y enfoque
Mode focus : masquer tout sauf le document en cours d’édition¦Focus mode: hide everything except the document being edited¦Modo de enfoque: ocultar todo salvo el documento que se está editando
En mode focus, un petit bouton apparaît en bas à droite de l’écran pour revenir à l’interface (la touche Échap fonctionne aussi).¦In focus mode, a small button appears at the bottom right of the screen to return to the interface (the Esc key works too).¦En el modo de enfoque aparece un pequeño botón abajo a la derecha de la pantalla para volver a la interfaz (la tecla Esc también funciona).
Taille d'écriture par défaut¦Default font size¦Tamaño de escritura predeterminado
Auto (selon les carreaux)¦Auto (follows the grid)¦Auto (según los cuadros)
Taille du texte des nouveaux cours. « Auto » suit la taille des carreaux. Chaque cours peut la changer dans l'onglet Mise en page.¦Text size of new courses. “Auto” follows the grid size. Each course can change it in the Page Layout tab.¦Tamaño del texto de los cursos nuevos. «Auto» sigue el tamaño de los cuadros. Cada curso puede cambiarlo en la pestaña Diseño de página.
Nouveaux cours¦New courses¦Cursos nuevos
Frappe et remplacements automatiques¦Typing and automatic replacements¦Escritura y reemplazos automáticos
Ordinaux : 1er, 2e, 2eme, 2ème… deviennent 1ᵉʳ, 2ᵉ (mise en exposant)¦Ordinals: 1er, 2e, 2eme… / 1st, 2nd… become superscripts¦Ordinales: 1er, 2e, 2eme… / 1st, 2nd… pasan a superíndice
Flèches : -> devient →, => devient ⇒, <-> devient ↔¦Arrows: -> becomes →, => becomes ⇒, <-> becomes ↔¦Flechas: -> se convierte en →, => en ⇒, <-> en ↔
Fractions : « 1/2 » devient une vraie fraction (au prochain espace)¦Fractions: “1/2” becomes a real fraction (on the next space)¦Fracciones: «1/2» se convierte en una fracción real (al siguiente espacio)
Exposants rapides : x^2 devient x², x^3 devient x³ (au prochain espace)¦Quick superscripts: x^2 becomes x², x^3 becomes x³ (on the next space)¦Superíndices rápidos: x^2 se convierte en x², x^3 en x³ (al siguiente espacio)
Indices chimiques simples : H_2O devient H₂O¦Simple chemical subscripts: H_2O becomes H₂O¦Subíndices químicos simples: H_2O se convierte en H₂O
Largeur d’une tabulation¦Tab width¦Ancho de una tabulación
En espaces / carreaux.¦In spaces / grid squares.¦En espacios / cuadros.
Alinéa automatique (retrait de première ligne)¦Automatic first-line indent¦Sangría automática de primera línea
Appliqué à chaque paragraphe de texte (pas aux titres ni aux listes).¦Applied to every text paragraph (not to headings or lists).¦Se aplica a cada párrafo de texto (no a los títulos ni a las listas).
Curseur de texte¦Text cursor¦Cursor de texto
Personnalisée¦Custom¦Personalizada
Fin (1 px)¦Thin (1 px)¦Fino (1 px)
Normal (2 px)¦Normal (2 px)¦Normal (2 px)
Épais (3 px)¦Thick (3 px)¦Grueso (3 px)
Bloc¦Block¦Bloque
Fondu fluide¦Smooth fade¦Desvanecimiento suave
Classique (sec)¦Classic (sharp)¦Clásico (seco)
Fixe¦Steady¦Fijo
Mode Focus / machine à écrire¦Focus / typewriter mode¦Modo de enfoque / máquina de escribir
Garder la ligne en cours de frappe au centre de la fenêtre (défilement doux)¦Keep the line being typed at the center of the window (smooth scrolling)¦Mantener la línea que se escribe en el centro de la ventana (desplazamiento suave)
Atténuer légèrement les paragraphes inactifs¦Slightly dim inactive paragraphs¦Atenuar ligeramente los párrafos inactivos
Correcteur lexical¦Lexical checker¦Corrector léxico
Activer le correcteur lexical (clic droit et panneau de correction)¦Enable the lexical checker (right-click and correction panel)¦Activar el corrector léxico (clic derecho y panel de corrección)
Pléonasmes et expressions fautives (« monter en haut », « malgré que »…)¦Redundancies and faulty expressions (“monter en haut”, “malgré que”…)¦Pleonasmos y expresiones incorrectas («monter en haut», «malgré que»…)
Répétitions de mots rapprochés (avec synonymes)¦Repeated nearby words (with synonyms)¦Repeticiones de palabras cercanas (con sinónimos)
Mots vagues (« chose », « truc », « faire »…)¦Vague words (“chose”, “truc”, “faire”…)¦Palabras vagas («chose», «truc», «faire»…)
Feuille et numéros¦Sheet and numbers¦Hoja y números
Marges visibles (haut et bas) pour les annotations¦Visible margins (top and bottom) for annotations¦Márgenes visibles (superior e inferior) para las anotaciones
Numérotation des titres par défaut¦Default heading numbering¦Numeración de títulos predeterminada
Aucune¦None¦Ninguna
Classique (I. / A. / 1.)¦Classic (I. / A. / 1.)¦Clásica (I. / A. / 1.)
Numérique (1. / 1.1. / 1.1.1.)¦Numeric (1. / 1.1. / 1.1.1.)¦Numérica (1. / 1.1. / 1.1.1.)
Mixte (1. / a) / •)¦Mixed (1. / a) / •)¦Mixta (1. / a) / •)
Appliquée aux nouveaux chapitres ; chaque chapitre peut la changer dans l’onglet Mise en page.¦Applied to new chapters; each chapter can change it in the Page Layout tab.¦Se aplica a los capítulos nuevos; cada capítulo puede cambiarla en la pestaña Diseño de página.
Couleurs de la feuille et du quadrillage¦Sheet and grid colors¦Colores de la hoja y de la cuadrícula
Ligne de marge verticale¦Vertical margin line¦Línea de margen vertical
Lignes principales¦Main lines¦Líneas principales
Interlignes secondaires (Seyès)¦Secondary lines (Seyès)¦Interlíneas secundarias (Seyès)
Lignes verticales¦Vertical lines¦Líneas verticales
Marges au millimètre¦Margins to the millimeter¦Márgenes al milímetro
Marge haute (zone d’en-tête)¦Top margin (header area)¦Margen superior (zona del encabezado)
Marge basse (zone de pied de page)¦Bottom margin (footer area)¦Margen inferior (zona del pie de página)
Marge gauche (position de la ligne rouge)¦Left margin (red line position)¦Margen izquierdo (posición de la línea roja)
Marge droite¦Right margin¦Margen derecho
Dimensions standard¦Standard dimensions¦Dimensiones estándar
En-tête par défaut¦Default header¦Encabezado predeterminado
Pied de page par défaut¦Default footer¦Pie de página predeterminado
Dossier de stockage¦Storage folder¦Carpeta de almacenamiento
Détection du dossier…¦Detecting folder…¦Detectando la carpeta…
Lecteur réseau¦Network drive¦Unidad de red
Dossier local¦Local folder¦Carpeta local
Mode Révision¦Revision mode¦Modo de repaso
Éléments masqués en mode révision¦Items hidden in revision mode¦Elementos ocultos en el modo de repaso
Zones masquées seulement¦Hidden areas only¦Solo zonas ocultas
+ textes surlignés¦+ highlighted text¦+ textos resaltados
+ encadrés « À retenir »¦+ “Remember” boxes¦+ recuadros «Recordar»
Style du cache¦Mask style¦Estilo de la máscara
Bandeau opaque coloré¦Opaque colored bar¦Banda opaca de color
Flou gaussien¦Gaussian blur¦Desenfoque gaussiano
Pointillés discrets¦Subtle dots¦Puntos discretos
Remasquer automatiquement après affichage¦Hide again automatically after reveal¦Volver a ocultar automáticamente tras mostrar
Jamais¦Never¦Nunca
Historique et sauvegardes automatiques¦History and automatic backups¦Historial y copias de seguridad automáticas
Versions conservées par chapitre¦Versions kept per chapter¦Versiones conservadas por capítulo
Copies horodatées rangées dans le sous-dossier caché « .historique » du dossier du chapitre.¦Timestamped copies stored in the hidden “.historique” subfolder of the chapter's folder.¦Copias con fecha guardadas en la subcarpeta oculta «.historique» de la carpeta del capítulo.
Point de sauvegarde¦Save point¦Punto de guardado
Toutes les 2 min¦Every 2 min¦Cada 2 min
5 min¦5 min¦5 min
15 min¦15 min¦15 min
À chaque ouverture¦At every opening¦En cada apertura
Dossier synchronisé (cloud / réseau)¦Synced folder (cloud / network)¦Carpeta sincronizada (nube / red)
OneDrive, Google Drive, Dropbox, Nextcloud ou lecteur réseau : détectés automatiquement.¦OneDrive, Google Drive, Dropbox, Nextcloud or network drive: detected automatically.¦OneDrive, Google Drive, Dropbox, Nextcloud o unidad de red: se detectan automáticamente.
Adapter le délai d’écriture et sécuriser l’enregistrement en dossier synchronisé¦Adapt the write delay and secure saving in a synced folder¦Adaptar el retraso de escritura y proteger el guardado en una carpeta sincronizada
Révision et sauvegardes¦Revision and backups¦Repaso y copias de seguridad
Rechercher un réglage…¦Search for a setting…¦Buscar un ajuste…
Rechercher dans les paramètres¦Search in settings¦Buscar en los ajustes
Effacer la recherche¦Clear search¦Borrar la búsqueda
Rien à réinitialiser ici¦Nothing to reset here¦Nada que restablecer aquí
Réinitialiser cet onglet¦Reset this tab¦Restablecer esta pestaña
Tous les réglages de cet onglet reprendront leur valeur par défaut.¦All settings in this tab will return to their default values.¦Todos los ajustes de esta pestaña recuperarán su valor predeterminado.
Réinitialiser¦Reset¦Restablecer
Profil exporté ✓¦Profile exported ✓¦Perfil exportado ✓
Aucun réglage reconnu dans ce fichier¦No recognized setting in this file¦Ningún ajuste reconocido en este archivo
Profil importé ✓¦Profile imported ✓¦Perfil importado ✓
Exporter mon profil (.json)¦Export my profile (.json)¦Exportar mi perfil (.json)
Importer un profil (.json)¦Import a profile (.json)¦Importar un perfil (.json)
Tout réinitialiser¦Reset everything¦Restablecer todo
Tous les réglages (apparence, éditeur, page, révision…) reprendront leur valeur par défaut. Tes cours ne sont pas touchés.¦All settings (appearance, editor, page, revision…) will return to their default values. Your courses are not affected.¦Todos los ajustes (apariencia, editor, página, repaso…) recuperarán su valor predeterminado. Tus cursos no se tocan.
Réglages réinitialisés ✓¦Settings reset ✓¦Ajustes restablecidos ✓
Afficher ou masquer l’aperçu en direct (onglets Apparence, Éditeur, Page)¦Show or hide the live preview (Appearance, Editor, Page tabs)¦Mostrar u ocultar la vista previa en directo (pestañas Apariencia, Editor, Página)
Aperçu en direct¦Live preview¦Vista previa en directo
Aperçu en direct — se met à jour à chaque réglage¦Live preview — updates with every setting¦Vista previa en directo — se actualiza con cada ajuste
Supprimer ce thème¦Delete this theme¦Eliminar este tema
Nom de ce thème¦Name of this theme¦Nombre de este tema
Ex : Mon thème de révision¦E.g. My revision theme¦Ej.: Mi tema de repaso
Thème enregistré ✓¦Theme saved ✓¦Tema guardado ✓
Thèmes prédéfinis¦Preset themes¦Temas predefinidos
Mes thèmes¦My themes¦Mis temas
Aucun thème personnel pour l’instant.¦No personal theme yet.¦Todavía no hay ningún tema personal.
Enregistrer ma combinaison¦Save my combination¦Guardar mi combinación
Clair classique¦Classic light¦Claro clásico
Sombre profond¦Deep dark¦Oscuro profundo
AMOLED pur¦Pure AMOLED¦AMOLED puro
Nord (bleu polaire)¦Nord (polar blue)¦Nord (azul polar)
Sépia papier¦Paper sepia¦Sepia papel
Forêt¦Forest¦Bosque
Minuit¦Midnight¦Medianoche
Seyès classique¦Classic Seyès¦Seyès clásico
Seyès doux¦Soft Seyès¦Seyès suave
Papier millimétré¦Graph paper¦Papel milimetrado
Cahier d’écolier¦School notebook¦Cuaderno escolar
Tout déplier¦Expand all¦Expandir todo
Fermer (Échap)¦Close (Esc)¦Cerrar (Esc)
Ouvrir un chapitre d’abord¦Open a chapter first¦Abre primero un capítulo
Ce chapitre est introuvable (renommé ou supprimé ?)¦This chapter cannot be found (renamed or deleted?)¦No se encuentra este capítulo (¿renombrado o eliminado?)
Aucun chapitre ne correspond.¦No chapter matches.¦Ningún capítulo coincide.
Aucun chapitre ne cite ce cours¦No chapter cites this course¦Ningún capítulo cita este curso
Rien copié pour l’instant. Copie (Ctrl+C) un texte, une formule, un tableau ou un dessin dans l’éditeur.¦Nothing copied yet. Copy (Ctrl+C) text, a formula, a table or a drawing in the editor.¦Todavía no se ha copiado nada. Copia (Ctrl+C) un texto, una fórmula, una tabla o un dibujo en el editor.
caractères (espaces compris)¦characters (with spaces)¦caracteres (con espacios)
caractères (hors espaces)¦characters (without spaces)¦caracteres (sin espacios)
formules mathématiques¦math formulas¦fórmulas matemáticas
images / dessins¦images / drawings¦imágenes / dibujos
lecture estimée (200 mots/min)¦estimated reading (200 words/min)¦lectura estimada (200 palabras/min)
Temps de rédaction sur ce chapitre (pause auto après 60 s d’inactivité)¦Writing time on this chapter (auto-pause after 60 s of inactivity)¦Tiempo de redacción en este capítulo (pausa automática tras 60 s de inactividad)
Temps de rédaction du chapitre¦Chapter writing time¦Tiempo de redacción del capítulo
mots¦words¦palabras
paragraphes¦paragraphs¦párrafos
pages¦pages¦páginas
page¦page¦página
Aucune zone à masquer : sélectionne du texte puis « Masquer pour réviser » (ou règle les éléments cachés dans Paramètres › Révision)¦No area to hide: select text then “Hide to revise” (or set the hidden items in Settings › Revision)¦Ninguna zona que ocultar: selecciona texto y pulsa «Ocultar para repasar» (o ajusta los elementos ocultos en Ajustes › Repaso)
Le chapitre est trop court pour repérer des notions clés¦The chapter is too short to find key notions¦El capítulo es demasiado corto para detectar nociones clave
L’IA repère les notions clés…¦The AI is finding the key notions…¦La IA está detectando las nociones clave…
Aucune notion clé trouvée¦No key notion found¦No se encontró ninguna noción clave
Les notions proposées n’ont pas été retrouvées dans le texte¦The suggested notions were not found in the text¦Las nociones propuestas no se encontraron en el texto
Créer des caches de révision¦Create revision masks¦Crear máscaras de repaso
Repère les notions clés du chapitre et les transforme en zones masquables¦Finds the chapter's key notions and turns them into hideable areas¦Detecta las nociones clave del capítulo y las convierte en zonas ocultables
Cliquer : statistiques du chapitre¦Click: chapter statistics¦Clic: estadísticas del capítulo
Cliquer pour révéler¦Click to reveal¦Clic para mostrar
Statistiques¦Statistics¦Estadísticas
Statistiques du chapitre¦Chapter statistics¦Estadísticas del capítulo
Presse-papiers (15 derniers)¦Clipboard (last 15)¦Portapapeles (últimos 15)
Récentes¦Recent¦Recientes
Pipette : prendre une couleur à l'écran¦Eyedropper: pick a color from the screen¦Cuentagotas: tomar un color de la pantalla
Choisir une couleur¦Choose a color¦Elegir un color
Pivoter (Maj : par pas de 15°)¦Rotate (Shift: 15° steps)¦Girar (Mayús: pasos de 15°)
Police du cours¦Course font¦Fuente del curso
Rechercher une police…¦Search for a font…¦Buscar una fuente…
Saisis une taille puis Entrée¦Enter a size then press Enter¦Escribe un tamaño y pulsa Entrar
Autre taille…¦Other size…¦Otro tamaño…
Aucun résultat¦No results¦Sin resultados
Chercher dans tous les chapitres…¦Search all chapters…¦Buscar en todos los capítulos…
Tape au moins 2 lettres.¦Type at least 2 letters.¦Escribe al menos 2 letras.
Recherche dans le classeur¦Search in the binder¦Búsqueda en el archivador
Recherche…¦Searching…¦Buscando…
Aucun résultat.¦No results.¦Sin resultados.
Rechercher dans tout le classeur (Ctrl+Maj+F)¦Search the whole binder (Ctrl+Shift+F)¦Buscar en todo el archivador (Ctrl+Mayús+F)
Rechercher dans le classeur¦Search in the binder¦Buscar en el archivador
Fermer ce document ?¦Close this document?¦¿Cerrar este documento?
Fermer quand même¦Close anyway¦Cerrar de todos modos
Enregistrer et fermer¦Save and close¦Guardar y cerrar
Fermer les autres¦Close others¦Cerrar las demás
Fermer à droite¦Close to the right¦Cerrar a la derecha
Onglet épinglé¦Pinned tab¦Pestaña fijada
Épingler l’onglet¦Pin the tab¦Fijar la pestaña
Afficher dans le classeur¦Show in the binder¦Mostrar en el archivador
Enregistrement en cours¦Saving in progress¦Guardado en curso
Fermer (Ctrl+W)¦Close (Ctrl+W)¦Cerrar (Ctrl+W)
Documents ouverts¦Open documents¦Documentos abiertos
Onglets du ruban¦Ribbon tabs¦Pestañas de la cinta
Sélectionne d'abord un dessin (clic dessus)¦First select a drawing (click it)¦Selecciona primero un dibujo (clic sobre él)
Sélectionne du texte d'abord¦Select some text first¦Selecciona primero un texto
Mise en forme copiée : sélectionne un autre texte puis clique à nouveau sur le pinceau (double-clic = pinceau verrouillé)¦Format copied: select other text then click the painter again (double-click = locked painter)¦Formato copiado: selecciona otro texto y haz clic de nuevo en el pincel (doble clic = pincel bloqueado)
Pinceau verrouillé : sélectionne autant de passages que tu veux (Échap ou nouveau clic pour arrêter)¦Painter locked: select as many passages as you like (Esc or click again to stop)¦Pincel bloqueado: selecciona tantos pasajes como quieras (Esc o nuevo clic para parar)
Ce cours vient d'une version plus récente : il est en lecture seule¦This course comes from a newer version: it is read-only¦Este curso procede de una versión más reciente: es de solo lectura
Une version plus récente est arrivée par la synchronisation : elle est conservée dans l’historique du cours¦A newer version arrived through synchronization: it is kept in the course history¦Ha llegado una versión más reciente por sincronización: se conserva en el historial del curso
Impossible d'ouvrir ce fichier¦Cannot open this file¦No se puede abrir este archivo
Le nom ne peut pas être vide¦The name cannot be empty¦El nombre no puede estar vacío
Le nom ne peut pas se terminer par un point ou un espace¦The name cannot end with a period or a space¦El nombre no puede terminar con un punto o un espacio
Déplacement impossible¦Cannot move¦No se puede mover
Supprimer ce classeur ?¦Delete this binder?¦¿Eliminar este archivador?
Renommer le chapitre¦Rename the chapter¦Cambiar el nombre del capítulo
Renommer le dossier¦Rename the folder¦Cambiar el nombre de la carpeta
Supprimer ce chapitre ?¦Delete this chapter?¦¿Eliminar este capítulo?
Supprimer ce dossier ?¦Delete this folder?¦¿Eliminar esta carpeta?
Corbeille Windows indisponible : déplacé dans le dossier caché « .corbeille » du dossier des cours¦Windows Recycle Bin unavailable: moved to the hidden “.corbeille” folder of the courses folder¦Papelera de Windows no disponible: movido a la carpeta oculta «.corbeille» de la carpeta de cursos
Nouveau chapitre — choisir un modèle¦New chapter — choose a template¦Nuevo capítulo — elegir una plantilla
Continuer¦Continue¦Continuar
Page vierge¦Blank page¦Página en blanco
Une feuille quadrillée, rien d’autre.¦A grid sheet, nothing else.¦Una hoja cuadriculada, nada más.
Fiche de révision¦Revision sheet¦Ficha de repaso
Définitions, formules essentielles, schéma et encadré « À retenir ».¦Definitions, key formulas, diagram and a “Remember” box.¦Definiciones, fórmulas esenciales, esquema y recuadro «Recordar».
Compte-rendu de TP¦Lab report¦Informe de prácticas
Objectif, matériel, protocole, tableau de mesures, exploitation, conclusion.¦Objective, equipment, procedure, measurement table, analysis, conclusion.¦Objetivo, material, protocolo, tabla de medidas, análisis, conclusión.
Plan de dissertation / commentaire¦Essay / commentary outline¦Esquema de ensayo / comentario
Accroche, problématique, plan détaillé I/II/III, ouverture.¦Hook, research question, detailed plan I/II/III, opening.¦Gancho, problemática, plan detallado I/II/III, apertura.
Matière : …   •   Date : …¦Subject: …   •   Date: …¦Asignatura: …   •   Fecha: …
Définitions¦Definitions¦Definiciones
Formules essentielles¦Key formulas¦Fórmulas esenciales
Schéma¦Diagram¦Esquema
(insère un dessin ou une image)¦(insert a drawing or an image)¦(inserta un dibujo o una imagen)
À retenir : …¦Remember: …¦Recordar: …
Nom : …   •   Date : …   •   Binôme : …¦Name: …   •   Date: …   •   Partner: …¦Nombre: …   •   Fecha: …   •   Pareja: …
Objectif¦Objective¦Objetivo
Matériel¦Equipment¦Material
Protocole¦Procedure¦Protocolo
Tableau de mesures¦Measurement table¦Tabla de medidas
Exploitation¦Analysis¦Análisis
Conclusion¦Conclusion¦Conclusión
Introduction¦Introduction¦Introducción
Présentation du sujet : …¦Presentation of the subject: …¦Presentación del tema: …
Problématique : …¦Research question: …¦Problemática: …
Annonce du plan : …¦Plan announcement: …¦Anuncio del plan: …
Accroche : …¦Hook: …¦Gancho: …
I. Première partie¦I. First part¦I. Primera parte
II. Deuxième partie¦II. Second part¦II. Segunda parte
III. Troisième partie¦III. Third part¦III. Tercera parte
Supprimer ce modèle¦Delete this template¦Eliminar esta plantilla
Modèle personnalisé¦Custom template¦Plantilla personalizada
Ajouter un modèle¦Add a template¦Añadir una plantilla
Importer un fichier .skdt¦Import a .skdt file¦Importar un archivo .skdt
Ajouter un modèle depuis un fichier .skdt¦Add a template from a .skdt file¦Añadir una plantilla desde un archivo .skdt
Astuce : « Fichier › Enregistrer ce cours comme modèle » ajoute ta propre mise en page à cette galerie.¦Tip: “File › Save this course as a template” adds your own layout to this gallery.¦Consejo: «Archivo › Guardar este curso como plantilla» añade tu propio diseño a esta galería.
Modèle illisible¦Unreadable template¦Plantilla ilegible
Nom du modèle¦Template name¦Nombre de la plantilla
Enregistrer ce cours comme modèle…¦Save this course as a template…¦Guardar este curso como plantilla…
Enregistrer ce cours comme modèle¦Save this course as a template¦Guardar este curso como plantilla
Exporter toute la matière (PDF)…¦Export the whole subject (PDF)…¦Exportar toda la asignatura (PDF)…
Cette matière ne contient aucun chapitre¦This subject contains no chapter¦Esta asignatura no contiene ningún capítulo
Pack de cours exporté ✓¦Course pack exported ✓¦Paquete de curso exportado ✓
Document Word exporté ✓¦Word document exported ✓¦Documento de Word exportado ✓
Markdown exporté ✓¦Markdown exported ✓¦Markdown exportado ✓
Texte exporté ✓¦Text exported ✓¦Texto exportado ✓
Retirer l'encadré¦Remove the frame¦Quitar el recuadro
Côtés¦Sides¦Lados
Arrondi des coins¦Corner rounding¦Redondeo de las esquinas
Marge intérieure (gauche / droite)¦Inner margin (left / right)¦Margen interior (izquierda / derecha)
Légère¦Light¦Ligera
Marquée¦Marked¦Marcada
Décalée¦Offset¦Desplazada
Opacité du fond¦Fill opacity¦Opacidad del relleno
Supprimer l'espace avant le paragraphe¦Remove space before paragraph¦Quitar el espacio antes del párrafo
Ajouter de l'espace avant le paragraphe¦Add space before paragraph¦Añadir espacio antes del párrafo
Supprimer l'espace après le paragraphe¦Remove space after paragraph¦Quitar el espacio después del párrafo
Ajouter de l'espace après le paragraphe¦Add space after paragraph¦Añadir espacio después del párrafo
Rétablir le réglage du document¦Restore the document setting¦Restablecer el ajuste del documento
Appliquer à¦Apply to¦Aplicar a
Sélection / paragraphe¦Selection / paragraph¦Selección / párrafo
Tout le document¦Whole document¦Todo el documento
Après (pt)¦After (pt)¦Después (pt)
Insérer une fraction¦Insert a fraction¦Insertar una fracción
Insérer un lien¦Insert a link¦Insertar un enlace
Insérer la date¦Insert the date¦Insertar la fecha
Insérer un sommaire¦Insert a table of contents¦Insertar un índice
Insérer un sommaire dynamique¦Insert a dynamic table of contents¦Insertar un índice dinámico
Haut (numérateur)¦Top (numerator)¦Arriba (numerador)
Bas (dénominateur)¦Bottom (denominator)¦Abajo (denominador)
Insérer la fraction¦Insert the fraction¦Insertar la fracción
Fraction (haut / bas au choix)…¦Fraction (custom top / bottom)…¦Fracción (arriba / abajo a elegir)…
Afficher / masquer le classeur¦Show / hide the binder¦Mostrar / ocultar el archivador
Rechercher dans le cours¦Search in the course¦Buscar en el curso
Rechercher et remplacer¦Search and replace¦Buscar y reemplazar
Ouvrir les paramètres¦Open settings¦Abrir los ajustes
Feuille d'écriture sombre / claire¦Dark / light writing sheet¦Hoja de escritura oscura / clara
Changer de thème¦Change theme¦Cambiar de tema
Tout désélectionner¦Deselect all¦Deseleccionar todo
Aucun dossier. Clique sur¦No folder. Click¦Ninguna carpeta. Haz clic en
pour en créer un.¦to create one.¦para crear una.
Ex : Algèbre, Chapitre 2…¦E.g. Algebra, Chapter 2…¦Ej.: Álgebra, Capítulo 2…
Ex : Mathématiques, Histoire…¦E.g. Mathematics, History…¦Ej.: Matemáticas, Historia…
Ex : Lycée, Fac, Perso…¦E.g. School, University, Personal…¦Ej.: Instituto, Universidad, Personal…
Copier le message¦Copy the message¦Copiar el mensaje
Lecture de la sélection¦Reading the selection¦Lectura de la selección
Sélection remplacée¦Selection replaced¦Selección reemplazada
Bloc modifié¦Block edited¦Bloque modificado
Bloc supprimé¦Block deleted¦Bloque eliminado
Remplacement dans le cours¦Replacement in the course¦Reemplazo en el curso
Lecture du classeur¦Reading the binder¦Lectura del archivador
Matière créée¦Subject created¦Asignatura creada
Thème changé¦Theme changed¦Tema cambiado
Export lancé¦Export started¦Exportación iniciada
Ajoute d'abord ta clé API Groq (Paramètres > IA)¦First add your Groq API key (Settings > AI)¦Añade primero tu clave API de Groq (Ajustes > IA)
Racine carrée¦Square root¦Raíz cuadrada
Racine n-ième¦Nth root¦Raíz n-ésima
Multiplié¦Multiplied¦Multiplicado
Divisé¦Divided¦Dividido
Plus ou moins¦Plus or minus¦Más o menos
Inférieur ou égal¦Less than or equal¦Menor o igual
Supérieur ou égal¦Greater than or equal¦Mayor o igual
Différent¦Not equal¦Distinto
Équivaut¦Equivalent¦Equivale
Intégrale¦Integral¦Integral
Parenthèses¦Parentheses¦Paréntesis
Modifier la formule¦Edit the formula¦Editar la fórmula
Dans la ligne¦Inline¦En la línea
Centrée (bloc)¦Centered (block)¦Centrada (bloque)
Prêt¦Ready¦Listo
Précédent¦Previous¦Anterior
C'est parti !¦Let's go!¦¡Vamos!
Plus¦More¦Más
Retour¦Back¦Atrás
Éclair¦Lightning¦Rayo
Flèche fine¦Thin arrow¦Flecha fina
Carré plein¦Solid square¦Cuadrado relleno
Étoile¦Star¦Estrella
Repère (axes)¦Axes (graph)¦Ejes (gráfico)
Haut et bas¦Top and bottom¦Arriba y abajo
Gauche et droite¦Left and right¦Izquierda y derecha
Double-clic pour modifier le dessin¦Double-click to edit the drawing¦Doble clic para editar el dibujo
Compacte¦Compact¦Compacta
Verrouillé¦Locked¦Bloqueado
Dossier de sauvegarde introuvable : tu travailles sur la copie locale de « Documents › Skript Draft ». Tes modifications y sont conservées et seront reportées dès qu’il sera de nouveau disponible.¦Backup folder not found: you are working on the local copy in “Documents › Skript Draft”. Your changes are kept there and will be carried over as soon as the folder is available again.¦No se encuentra la carpeta de copia: estás trabajando con la copia local de «Documentos › Skript Draft». Tus cambios se conservan allí y se trasladarán en cuanto la carpeta vuelva a estar disponible.
Choisir le zoom (50 à 200 %)¦Choose the zoom (50 to 200%)¦Elegir el zoom (50 a 200 %)
Zoom¦Zoom¦Zoom
Choisis un zoom entre 50 et 200 %. Les décimales sont acceptées avec une virgule « , » ou un point « . » (exemple : 87,5).¦Choose a zoom between 50 and 200%. Decimals are accepted with a comma “,” or a dot “.” (example: 87.5).¦Elige un zoom entre 50 y 200 %. Se aceptan decimales con una coma «,» o un punto «.» (ejemplo: 87,5).
Valeur invalide : saisis un nombre entre 50 et 200.¦Invalid value: enter a number between 50 and 200.¦Valor no válido: introduce un número entre 50 y 200.
Réinitialiser (100 %)¦Reset (100%)¦Restablecer (100 %)
Dernières couleurs utilisées¦Recently used colors¦Últimos colores utilizados
Dictionnaire indisponible : les fautes d’orthographe ne peuvent pas être listées pour le moment. Clique sur « Analyser » pour réessayer.¦Dictionary unavailable: spelling mistakes cannot be listed right now. Click “Analyze” to try again.¦Diccionario no disponible: no se pueden listar las faltas de ortografía por ahora. Haz clic en «Analizar» para reintentarlo.
style de l'interface et polices¦interface style and fonts¦estilo de la interfaz y fuentes
feuille Seyès, thèmes, animations¦Seyès sheet, themes, animations¦hoja Seyès, temas, animaciones
onglets, révision, réglages¦tabs, revision, settings¦pestañas, repaso, ajustes
éditeur TipTap, KaTeX, mise en page¦TipTap editor, KaTeX, layout¦editor TipTap, KaTeX, maquetación
ruban, icônes, dessin¦ribbon, icons, drawing¦cinta, iconos, dibujo
annotations dans les marges¦margin annotations¦anotaciones en los márgenes
assistant IA, Markdown¦AI assistant, Markdown¦asistente de IA, Markdown
modules de l'interface¦interface modules¦módulos de la interfaz
fenêtre, barre latérale, ruban¦window, sidebar, ribbon¦ventana, barra lateral, cinta
éditeur de texte¦text editor¦editor de texto
pages et zoom¦pages and zoom¦páginas y zoom
import et export¦import and export¦importación y exportación
en-tête et pied de page¦header and footer¦encabezado y pie de página
thème et connexion¦theme and connection¦tema y conexión
ruban à onglets¦tabbed ribbon¦cinta con pestañas
raccourcis clavier¦keyboard shortcuts¦atajos de teclado
actions de l'assistant IA¦AI assistant actions¦acciones del asistente de IA
langue de correction automatique¦automatic spell-check language¦idioma de corrección automática
modes de performance, focus¦performance modes, focus¦modos de rendimiento, enfoque
onglets de documents¦document tabs¦pestañas de documentos
recherche dans le classeur¦binder search¦búsqueda en el archivador
révision, liens, statistiques¦revision, links, statistics¦repaso, enlaces, estadísticas
palette de commandes complète¦full command palette¦paleta de comandos completa
commandes du menu¦menu commands¦comandos del menú
préférences et réglages¦preferences and settings¦preferencias y ajustes
carreaux Seyès, police du cours¦Seyès grid, course font¦cuadrícula Seyès, fuente del curso
arborescence des cours¦course tree¦árbol de cursos
ouverture du chapitre¦opening the chapter¦apertura del capítulo
polices et grille¦fonts and grid¦fuentes y cuadrícula
polices personnalisées¦custom fonts¦fuentes personalizadas
dernier cours¦last course¦último curso
Démarrage…¦Starting…¦Iniciando…
Aucun nom saisi : le chapitre s’appelle « Nouveau chapitre »¦No name entered: the chapter is called “New chapter”¦No se escribió ningún nombre: el capítulo se llama «Nuevo capítulo»
Nouveau chapitre¦New chapter¦Nuevo capítulo
Ajouter une police…¦Add a font…¦Añadir una fuente…
＋ Ajouter une police…¦＋ Add a font…¦＋ Añadir una fuente…
Ajouter une police¦Add a font¦Añadir una fuente
Choisis une police installée sous Windows (Verdana, Segoe UI…) ou un fichier de police (.ttf, .otf). Elle apparaît ensuite dans la catégorie « Mes polices ».¦Pick a font installed on Windows (Verdana, Segoe UI…) or a font file (.ttf, .otf). It then appears in the “My fonts” category.¦Elige una fuente instalada en Windows (Verdana, Segoe UI…) o un archivo de fuente (.ttf, .otf). Aparece después en la categoría «Mis fuentes».
Mes polices¦My fonts¦Mis fuentes
Choisis une police installée sous Windows, ou ajoute un fichier de police (.ttf, .otf, .woff, .woff2). Elle apparaîtra dans la catégorie « Mes polices ».¦Pick a font installed on Windows, or add a font file (.ttf, .otf, .woff, .woff2). It will appear in the “My fonts” category.¦Elige una fuente instalada en Windows o añade un archivo de fuente (.ttf, .otf, .woff, .woff2). Aparecerá en la categoría «Mis fuentes».
Rechercher ou saisir le nom d’une police (Verdana, Segoe UI…)¦Search or type a font name (Verdana, Segoe UI…)¦Busca o escribe el nombre de una fuente (Verdana, Segoe UI…)
Chargement des polices…¦Loading fonts…¦Cargando fuentes…
Aucune police trouvée. Choisis un fichier de police ci-dessous.¦No font found. Pick a font file below.¦No se encontró ninguna fuente. Elige un archivo de fuente abajo.
Choisir un fichier de police…¦Choose a font file…¦Elegir un archivo de fuente…
Nom de la police¦Font name¦Nombre de la fuente
Nom affiché dans les listes¦Name shown in the lists¦Nombre mostrado en las listas
Ajoutée ✓¦Added ✓¦Añadida ✓
Ajouter¦Add¦Añadir
Retirer¦Remove¦Quitar
Fermer¦Close¦Cerrar
(nom saisi)¦(typed name)¦(nombre escrito)
fichier¦file¦archivo
Zoom en pourcentage¦Zoom percentage¦Porcentaje de zoom
`;
export const NEW = { en: {}, es: {} };
for (const line of RAW.split('\n')) {
  const p = line.split('¦');
  if (p.length >= 3) {
    const k = p[0].trim() || p[0];
    NEW.en[k] = p[1];
    NEW.es[k] = p[2];
  }
}
