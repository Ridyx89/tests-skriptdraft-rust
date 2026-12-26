// Traduction espagnole de l'interface (clé = texte français). Format : français ¦ español, une entrée par ligne.
const RAW = `
Accueil¦Inicio
Insertion¦Insertar
Dessin¦Dibujo
Mise en page¦Diseño de página
Affichage¦Vista
Annuler¦Deshacer
Police¦Fuente
Paragraphe¦Párrafo
Styles¦Estilos
Édition¦Edición
Objets¦Objetos
Maths et symboles¦Matemáticas y símbolos
Texte¦Texto
Document¦Documento
Marges et pages¦Márgenes y páginas
Formes et traits¦Formas y trazos
Dessin existant¦Dibujo existente
Encadrer¦Enmarcar
Feuille¦Hoja
Carreaux¦Cuadrícula
Espacement¦Espaciado
Papier¦Papel
Marges¦Márgenes
Numérotation¦Numeración
Zoom¦Zoom
Page¦Página
Interface¦Interfaz
Rétablir¦Rehacer
Importer¦Importar
Annotation¦Anotación
En-tête / pied¦Encabezado / pie
Image¦Imagen
Formule¦Fórmula
Fraction¦Fracción
Symboles¦Símbolos
Lien¦Enlace
Date¦Fecha
Sommaire¦Índice
Séparateur¦Separador
Saut de page¦Salto de página
Encadré¦Recuadro
Tableau¦Tabla
Format¦Formato
Quadrillage¦Cuadrícula
Taille¦Tamaño
Interligne¦Interlineado
Paragraphes¦Párrafos
Couleur¦Color
Marge¦Margen
Marges visibles¦Márgenes visibles
Marge droite¦Margen derecho
Numéro de page¦Número de página
Feuille sombre¦Hoja oscura
Portrait¦Vertical
Paysage¦Horizontal
Classeur¦Archivador
Thème¦Tema
Assistant IA¦Asistente de IA
Plein écran¦Pantalla completa
Paramètres¦Ajustes
Police du cours¦Fuente del curso
Police de la sélection¦Fuente de la selección
Taille du texte¦Tamaño del texto
Auto¦Auto
Bloc encadré¦Bloque enmarcado
Mots encadrés¦Palabras enmarcadas
Nouveau dessin¦Nuevo dibujo
Modifier le dessin¦Editar el dibujo
Annuler (Ctrl+Z)¦Deshacer (Ctrl+Z)
Rétablir (Ctrl+Y)¦Rehacer (Ctrl+Y)
Gras¦Negrita
Italique¦Cursiva
Souligné¦Subrayado
Barré¦Tachado
Indice¦Subíndice
Surligner¦Resaltar
Surligneur¦Marcador
Couleur du texte¦Color del texto
Couleur automatique¦Color automático
Effacer la mise en forme¦Borrar el formato
Liste à puces¦Lista con viñetas
Liste numérotée¦Lista numerada
Liste à cocher¦Lista de verificación
Augmenter le retrait¦Aumentar sangría
Diminuer le retrait¦Disminuir sangría
Aligner à gauche¦Alinear a la izquierda
Aligner à droite¦Alinear a la derecha
Centrer¦Centrar
Justifier¦Justificar
Rechercher…¦Buscar…
Remplacer par…¦Reemplazar por…
Remplacer¦Reemplazar
Tout remplacer¦Reemplazar todo
Zoom arrière¦Alejar
Zoom avant¦Acercar
Taille réelle (100 %)¦Tamaño real (100 %)
Insérer un tableau¦Insertar una tabla
Insérer un lien (Ctrl+K)¦Insertar un enlace (Ctrl+K)
Insérer la date du jour¦Insertar la fecha de hoy
Insérer une table des matières à partir des titres¦Insertar un índice a partir de los títulos
Insérer une formule (Ctrl+M)¦Insertar una fórmula (Ctrl+M)
Caractères spéciaux¦Caracteres especiales
Trait de séparation¦Línea separadora
Saut de page (Ctrl+Entrée)¦Salto de página (Ctrl+Entrar)
Insérer un dessin¦Insertar un dibujo
Importer un document (.txt, .docx, .pdf, .md) comme nouveau chapitre¦Importar un documento (.txt, .docx, .pdf, .md) como nuevo capítulo
Poser une annotation dans une marge (ou double-clic dans la marge)¦Colocar una anotación en un margen (o doble clic en el margen)
Modifier l'en-tête, le pied de page et le numéro de page¦Editar el encabezado, el pie de página y el número de página
En-tête et pied de page¦Encabezado y pie de página
Afficher ou masquer les marges (haut, bas, droite)¦Mostrar u ocultar los márgenes (superior, inferior, derecho)
Afficher ou masquer la marge rouge¦Mostrar u ocultar el margen rojo
Feuille d'écriture sombre¦Hoja de escritura oscura
Pas de connexion internet¦Sin conexión a internet
Assistant IA (Ctrl+J)¦Asistente de IA (Ctrl+J)
Changer de thème (clair / sombre / AMOLED)¦Cambiar de tema (claro / oscuro / AMOLED)
Plein écran (F11)¦Pantalla completa (F11)
Paramètres (Ctrl+,)¦Ajustes (Ctrl+,)
Afficher ou masquer les carreaux à l'écran¦Mostrar u ocultar la cuadrícula en pantalla
Afficher ou masquer le classeur (Ctrl+\\)¦Mostrar u ocultar el archivador (Ctrl+\\)
Format de la feuille¦Formato de la hoja
Type de quadrillage¦Tipo de cuadrícula
Taille des carreaux¦Tamaño de los cuadros
Espacement des paragraphes¦Espaciado de los párrafos
Couleur du papier¦Color del papel
Taille du texte par rapport aux carreaux¦Tamaño del texto respecto a los cuadros
Largeur de la marge de droite¦Ancho del margen derecho
Seyès (grands carreaux)¦Seyès (cuadros grandes)
Petits carreaux¦Cuadros pequeños
Lignes¦Líneas
Points¦Puntos
Aucun¦Ninguno
Blanc¦Blanco
Crème¦Crema
Bleuté¦Azulado
Vert doux¦Verde suave
Gris clair¦Gris claro
Nuit¦Noche
Simple (1 ligne)¦Simple (1 línea)
Double (2 lignes)¦Doble (2 líneas)
1 ligne¦1 línea
En bas¦Abajo
En haut¦Arriba
Matières¦Asignaturas
Tout replier¦Contraer todo
Filtrer les cours…¦Filtrar los cursos…
Nouveau chapitre¦Nuevo capítulo
Importer un document¦Importar un documento
Ouvrir le dossier du classeur¦Abrir la carpeta del archivador
Mon cahier numérique¦Mi cuaderno digital
Changer de classeur¦Cambiar de archivador
Mon classeur¦Mi archivador
Ajouter… (matière, dossier, chapitre, import, classeur)¦Añadir… (asignatura, carpeta, capítulo, importación, archivador)
Nouvelle matière¦Nueva asignatura
Nouveau classeur…¦Nuevo archivador…
Nouveau dossier¦Nueva carpeta
Nouveau chapitre ici¦Nuevo capítulo aquí
Nouveau sous-dossier¦Nueva subcarpeta
Importer un document ici…¦Importar un documento aquí…
Importer un document (.txt, .docx, .pdf)…¦Importar un documento (.txt, .docx, .pdf)…
Importer un document (.txt, .docx, .pdf)¦Importar un documento (.txt, .docx, .pdf)
Importer un document…¦Importar un documento…
Paramètres de la matière…¦Ajustes de la asignatura…
Paramètres du dossier…¦Ajustes de la carpeta…
Renommer¦Cambiar nombre
Monter¦Subir
Descendre¦Bajar
Afficher dans l'explorateur¦Mostrar en el explorador
Supprimer le dossier¦Eliminar la carpeta
Supprimer le chapitre¦Eliminar el capítulo
Ouvrir¦Abrir
Dossier vide¦Carpeta vacía
Aucun résultat¦Sin resultados
Nom et couleur de ce classeur…¦Nombre y color de este archivador…
Supprimer ce classeur…¦Eliminar este archivador…
Nom du classeur¦Nombre del archivador
Nouveau classeur¦Nuevo archivador
Nom et couleur du classeur¦Nombre y color del archivador
Créer¦Crear
Enregistrer¦Guardar
Nom¦Nombre
Icône¦Icono
Réglages des nouveaux chapitres de cette matière¦Ajustes de los nuevos capítulos de esta asignatura
Réglage général¦Ajuste general
Ces réglages ne changent pas les chapitres déjà créés.¦Estos ajustes no cambian los capítulos ya creados.
Options¦Opciones
Nouveau chapitre dans ce dossier¦Nuevo capítulo en esta carpeta
Ouvrir / importer un fichier…¦Abrir / importar un archivo…
Ouvrir / importer un fichier¦Abrir / importar un archivo
Fichier¦Archivo
Imprimer¦Imprimir
Imprimer…¦Imprimir…
Exporter en PDF¦Exportar como PDF
Exporter en PDF…¦Exportar como PDF…
Exporter en Word (.docx)…¦Exportar como Word (.docx)…
Exporter en Markdown (.md)…¦Exportar como Markdown (.md)…
Exporter en texte (.txt)…¦Exportar como texto (.txt)…
Enregistrer une copie (.skdt)…¦Guardar una copia (.skdt)…
Enregistrer une copie¦Guardar una copia
Paramètres…¦Ajustes…
Nouveautés¦Novedades
Enregistré¦Guardado
Enregistrement…¦Guardando…
Modifications…¦Modificaciones…
Erreur d'enregistrement¦Error al guardar
Lecture seule¦Solo lectura
Fichier externe¦Archivo externo
Cliquer pour renommer¦Clic para cambiar el nombre
Afficher/masquer le classeur (Ctrl+\\)¦Mostrar/ocultar el archivador (Ctrl+\\)
Bienvenue dans Skript Draft¦Bienvenido a Skript Draft
Crée un dossier dans le classeur (une matière, par exemple), puis un chapitre pour commencer à écrire ton cours. Tout est enregistré automatiquement.¦Crea una carpeta en el archivador (una asignatura, por ejemplo) y luego un capítulo para empezar a escribir tu curso. Todo se guarda automáticamente.
Commence à écrire ton cours…¦Empieza a escribir tu curso…
Titre du chapitre¦Título del capítulo
Couper¦Cortar
Copier¦Copiar
Coller¦Pegar
Coller sans mise en forme¦Pegar sin formato
Tout sélectionner¦Seleccionar todo
Mise en forme¦Formato
Insérer¦Insertar
Orthographe¦Ortografía
Aucune suggestion¦Sin sugerencias
Ouvrir le lien¦Abrir el enlace
Retirer le lien¦Quitar el enlace
Texte normal¦Texto normal
Titre 1¦Título 1
Titre 2¦Título 2
Titre 3¦Título 3
Tableau 3 × 3¦Tabla 3 × 3
Image…¦Imagen…
Lien…¦Enlace…
Date du jour¦Fecha de hoy
Annotation dans la marge ici¦Anotación en el margen aquí
Ajouter une annotation ici¦Añadir una anotación aquí
En-tête et pied de page…¦Encabezado y pie de página…
Feuille claire¦Hoja clara
Demander à l'IA¦Preguntar a la IA
IA (pas de connexion internet)¦IA (sin conexión a internet)
Corriger¦Corregir
Reformuler¦Reformular
Simplifier¦Simplificar
Résumer¦Resumir
Expliquer¦Explicar
Traduire¦Traducir
Rechercher la sélection¦Buscar la selección
Dupliquer¦Duplicar
Supprimer¦Eliminar
Ajouter une ligne au-dessus¦Añadir una fila arriba
Ajouter une ligne en dessous¦Añadir una fila debajo
Ajouter une colonne à gauche¦Añadir una columna a la izquierda
Ajouter une colonne à droite¦Añadir una columna a la derecha
Supprimer la ligne¦Eliminar la fila
Supprimer la colonne¦Eliminar la columna
Supprimer le tableau¦Eliminar la tabla
Jaune¦Amarillo
Rose¦Rosa
Bleu¦Azul
Vert¦Verde
Violet¦Violeta
Orange¦Naranja
Sans fond¦Sin relleno
Passer en MAJUSCULES¦Pasar a MAYÚSCULAS
Passer en minuscules¦Pasar a minúsculas
Encadrer le bloc¦Enmarcar el bloque
Annotation…¦Anotación…
Glisser pour déplacer¦Arrastrar para mover
Supprimer l'annotation¦Eliminar la anotación
Ajouter une annotation dans la marge¦Añadir una anotación en el margen
Revenir à 100 %¦Volver al 100 %
Nouvelle discussion¦Nueva conversación
Fermer¦Cerrar
Envoyer¦Enviar
Plan¦Plan
Continuer¦Continuar
Fiche de révision¦Ficha de repaso
QCM¦Test tipo test
Remplacer la sélection¦Reemplazar la selección
Réflexion en cours…¦Pensando…
Annuler les modifications de l'IA¦Deshacer los cambios de la IA
Langue de traduction¦Idioma de traducción
Pose une question ou donne une consigne… (Entrée pour envoyer, Maj+Entrée : nouvelle ligne)¦Haz una pregunta o da una instrucción… (Entrar para enviar, Mayús+Entrar: nueva línea)
Les réponses de l'IA peuvent contenir des erreurs : relis toujours avant d'apprendre.¦Las respuestas de la IA pueden contener errores: relee siempre antes de estudiar.
Ajouter ma clé Groq gratuite¦Añadir mi clave Groq gratuita
Aucune clé API.¦Ninguna clave API.
Lecture du cours¦Lectura del curso
Contenu inséré¦Contenido insertado
Page modifiée¦Página modificada
Chapitre ouvert¦Capítulo abierto
Chapitre créé¦Capítulo creado
Cours réécrit¦Curso reescrito
Mise en forme appliquée¦Formato aplicado
Valider¦Aceptar
Appliquer¦Aplicar
Plus tard¦Más tarde
Restaurer cette copie¦Restaurar esta copia
Ce cours est illisible¦Este curso es ilegible
Ce cours est abîmé : restaurer une copie ?¦Este curso está dañado: ¿restaurar una copia?
Afficher le fichier¦Mostrar el archivo
Exporter¦Exportar
Afficher les carreaux (le quadrillage de la page)¦Mostrar los cuadros (la cuadrícula de la página)
Afficher la marge rouge¦Mostrar el margen rojo
Garder la feuille sombre (sinon la feuille est imprimée en clair)¦Mantener la hoja oscura (si no, la hoja se imprime clara)
Sans carreaux, tu obtiens une page blanche : pratique pour imprimer économiquement ou partager.¦Sin cuadros obtienes una página en blanco: práctica para imprimir con ahorro o compartir.
En-tête (en haut de chaque page)¦Encabezado (en la parte superior de cada página)
Pied de page (en bas de chaque page)¦Pie de página (en la parte inferior de cada página)
En-tête, pied de page et numéro¦Encabezado, pie de página y número
Gauche¦Izquierda
Centre¦Centro
Droite¦Derecha
Position¦Posición
Alignement¦Alineación
À gauche¦A la izquierda
Au centre¦Al centro
À droite¦A la derecha
Pas de numéro¦Sin número
En bas de page¦Al pie de la página
En haut de page¦En la parte superior de la página
Variables : {page} {pages} {title} {subject} {date}¦Variables: {page} {pages} {title} {subject} {date}
Adresse du lien¦Dirección del enlace
Sélectionner / déplacer¦Seleccionar / mover
Gomme¦Goma
Crayon¦Lápiz
Trait¦Línea
Flèche¦Flecha
Rectangle¦Rectángulo
Cercle¦Círculo
Triangle¦Triángulo
Couleur du trait¦Color del trazo
Épaisseur¦Grosor
Fond¦Fondo
Grille magnétique¦Cuadrícula magnética
Tout effacer¦Borrar todo
Général¦General
Apparence¦Apariencia
Animations¦Animaciones
Éditeur¦Editor
Page et marges¦Página y márgenes
Correction¦Corrección
Stockage¦Almacenamiento
Fenêtre¦Ventana
Raccourcis¦Atajos
IA¦IA
À propos¦Acerca de
Langue de l'interface¦Idioma de la interfaz
Langue du correcteur orthographique¦Idioma del corrector ortográfico
Le changement recharge l'interface (ton cours est enregistré avant).¦El cambio recarga la interfaz (tu curso se guarda antes).
Comme l'interface¦Como la interfaz
Français¦Français
Français + English¦Français + English
Enregistrement automatique après¦Guardado automático tras
Clair¦Claro
Sombre¦Oscuro
Système¦Sistema
Couleur d'accent¦Color de énfasis
Couleurs personnalisées¦Colores personalizados
Principale¦Principal
Secondaire¦Secundario
Fond de l'application¦Fondo de la aplicación
Dégradé¦Degradado
Uni¦Liso
Effet verre dépoli¦Efecto de vidrio esmerilado
Léger¦Ligero
Normal¦Normal
Fort¦Fuerte
Coins des boutons et cartes¦Esquinas de botones y tarjetas
Droits¦Rectos
Normaux¦Normales
Très arrondis¦Muy redondeados
Ombres¦Sombras
Aucune¦Ninguna
Légères¦Ligeras
Normales¦Normales
Fortes¦Fuertes
Densité¦Densidad
Compacte¦Compacta
Normale¦Normal
Aérée¦Espaciada
Taille du texte de l'interface¦Tamaño del texto de la interfaz
Petit¦Pequeño
Grand¦Grande
Police de l'interface¦Fuente de la interfaz
Arrondie¦Redondeada
Lisible¦Legible
Code¦Código
Contraste¦Contraste
Élevé¦Alto
Largeur du classeur¦Ancho del archivador
Épaisseur des icônes¦Grosor de los iconos
Afficher le nom des groupes dans le ruban¦Mostrar el nombre de los grupos en la cinta
Boutons principaux en dégradé¦Botones principales con degradado
Discrètes¦Discretas
Dynamiques¦Dinámicas
Rejouer l'aperçu¦Repetir la vista previa
Aperçu¦Vista previa
Fenêtres, menus, classeur, ruban, assistant IA, boutons… « Aucune » désactive tout (utile sur un ordinateur lent).¦Ventanas, menús, archivador, cinta, asistente de IA, botones… «Ninguna» lo desactiva todo (útil en un ordenador lento).
Ces valeurs servent pour les nouveaux cours. Chaque cours garde ses propres réglages (onglet Mise en page).¦Estos valores se usan para los cursos nuevos. Cada curso conserva sus propios ajustes (pestaña Diseño de página).
Format de feuille¦Formato de hoja
Orientation¦Orientación
Feuille d'écriture¦Hoja de escritura
Claire¦Clara
Indépendante du thème de l'interface : le texte noir devient blanc et inversement.¦Independiente del tema de la interfaz: el texto negro pasa a blanco y viceversa.
Ombre de la feuille¦Sombra de la hoja
Feuille posée¦Hoja apoyada
Plate¦Plana
Curseur de texte¦Cursor de texto
Accent¦Énfasis
Encre¦Tinta
Valeurs des nouveaux cours. Pour un cours déjà ouvert : onglet Mise en page ou Insertion.¦Valores de los cursos nuevos. Para un curso ya abierto: pestaña Diseño de página o Insertar.
Marge rouge à gauche¦Margen rojo a la izquierda
Marges visibles (haut, bas, droite) pour les annotations¦Márgenes visibles (superior, inferior, derecho) para las anotaciones
Marge de droite¦Margen derecho
Alignement du numéro¦Alineación del número
Format du numéro¦Formato del número
En-tête par défaut¦Encabezado predeterminado
Pied de page par défaut¦Pie de página predeterminado
Correction automatique à la frappe¦Corrección automática al escribir
Souligner les fautes d'orthographe (correcteur de Windows)¦Subrayar las faltas de ortografía (corrector de Windows)
Règles¦Reglas
« ... » devient « … » (trois points collés)¦«...» se convierte en «…» (tres puntos juntos)
Majuscule au début des phrases¦Mayúscula al principio de las frases
Supprimer les doubles espaces¦Eliminar los espacios dobles
Apostrophes typographiques (’)¦Apóstrofos tipográficos (’)
Guillemets typographiques (« » en français, “ ” en anglais)¦Comillas tipográficas («» en francés y español, “ ” en inglés)
Espaces avant ; : ! ? (français)¦Espacios antes de ; : ! ? (francés)
Corriger les fautes courantes (accents oubliés, « jai » → « j'ai »…)¦Corregir las faltas habituales (tildes olvidadas, «tambien» → «también»…)
Symboles : <= ≤   >= ≥   != ≠   => ⇒¦Símbolos: <= ≤   >= ≥   != ≠   => ⇒
Clic droit sur un mot souligné : suggestions du correcteur. Le bouton « Corriger » de l'assistant IA vérifie aussi la grammaire.¦Clic derecho en una palabra subrayada: sugerencias del corrector. El botón «Corregir» del asistente de IA también revisa la gramática.
Dossier actuel¦Carpeta actual
Par défaut¦Predeterminada
Changer le dossier…¦Cambiar la carpeta…
Emplacement par défaut¦Ubicación predeterminada
Déplacer les cours ?¦¿Mover los cursos?
Ne pas copier¦No copiar
Copier mes cours¦Copiar mis cursos
Démarrer en plein écran (fenêtre agrandie)¦Iniciar a pantalla completa (ventana maximizada)
Se souvenir de la taille et de la position de la fenêtre¦Recordar el tamaño y la posición de la ventana
Taille au démarrage (si non agrandie)¦Tamaño al iniciar (si no está maximizada)
Appliquer maintenant¦Aplicar ahora
Agrandir¦Maximizar
Combinaison¦Combinación
Appuie sur les touches…¦Pulsa las teclas…
Remettre par défaut¦Restablecer
Supprimer le raccourci¦Eliminar el atajo
Clé API Groq¦Clave API de Groq
Tester la connexion¦Probar la conexión
Modèle¦Modelo
Créativité¦Creatividad
Consigne personnelle (ajoutée à chaque demande)¦Instrucción personal (se añade a cada petición)
L'assistant peut modifier le cours ouvert (et l'annuler d'un clic)¦El asistente puede modificar el curso abierto (y deshacerlo con un clic)
L'assistant peut agir sur l'application (ouvrir ou créer des chapitres, changer la page, le thème…)¦El asistente puede actuar sobre la aplicación (abrir o crear capítulos, cambiar la página, el tema…)
Dossier des paramètres¦Carpeta de ajustes
Aucune clé enregistrée.¦Ninguna clave guardada.
Clé enregistrée ✓¦Clave guardada ✓
Clé supprimée¦Clave eliminada
Cours enregistré ✓¦Curso guardado ✓
Envoyé à la corbeille¦Enviado a la papelera
Classeur supprimé¦Archivador eliminado
PDF exporté ✓¦PDF exportado ✓
Copie enregistrée ✓¦Copia guardada ✓
Document importé dans le classeur ✓¦Documento importado en el archivador ✓
Copie de secours restaurée ✓¦Copia de seguridad restaurada ✓
Emplacement modifié ✓¦Ubicación modificada ✓
Copié ✓¦Copiado ✓
Ouvre un chapitre d'abord¦Abre primero un capítulo
Thème clair¦Tema claro
Thème sombre¦Tema oscuro
Thème AMOLED¦Tema AMOLED
Clique sur la feuille (de préférence dans une marge) pour poser l'annotation¦Haz clic en la hoja (de preferencia en un margen) para colocar la anotación
Importer un dossier comme classeur…¦Importar una carpeta como archivador…
Importer un dossier comme classeur¦Importar una carpeta como archivador
Rétablir la taille d'origine¦Restablecer el tamaño original
Image insérée ✓¦Imagen insertada ✓
Cours Skript Draft¦Curso Skript Draft
Document Word¦Documento de Word
Texte brut¦Texto sin formato
Hors connexion¦Sin conexión
Annotation¦Anotación
`;
export const ES = {};
for (const line of RAW.split('\n')) {
  const i = line.indexOf('¦');
  if (i > 0) ES[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}
