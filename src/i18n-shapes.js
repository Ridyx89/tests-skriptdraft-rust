// Noms des 160 formes. Format : français ¦ English ¦ español.
const RAW = `
Zone de texte¦Text box¦Cuadro de texto
Rectangle¦Rectangle¦Rectángulo
Rectangle : coins arrondis¦Rectangle: Rounded Corners¦Rectángulo: esquinas redondeadas
Rectangle : un coin coupé¦Rectangle: Single Corner Snipped¦Rectángulo: una esquina cortada
Rectangle : deux coins coupés (haut)¦Rectangle: Top Corners Snipped¦Rectángulo: esquinas superiores cortadas
Rectangle : coins coupés en diagonale¦Rectangle: Diagonal Corners Snipped¦Rectángulo: esquinas diagonales cortadas
Rectangle : un coin arrondi¦Rectangle: Single Corner Rounded¦Rectángulo: una esquina redondeada
Rectangle : deux coins arrondis (haut)¦Rectangle: Top Corners Rounded¦Rectángulo: esquinas superiores redondeadas
Rectangle : coins arrondis en diagonale¦Rectangle: Diagonal Corners Rounded¦Rectángulo: esquinas diagonales redondeadas
Ovale¦Oval¦Óvalo
Triangle isocèle¦Isosceles Triangle¦Triángulo isósceles
Triangle rectangle¦Right Triangle¦Triángulo rectángulo
Parallélogramme¦Parallelogram¦Paralelogramo
Trapèze¦Trapezoid¦Trapecio
Losange¦Diamond¦Rombo
Pentagone régulier¦Regular Pentagon¦Pentágono regular
Hexagone¦Hexagon¦Hexágono
Heptagone¦Heptagon¦Heptágono
Octogone¦Octagon¦Octágono
Décagone¦Decagon¦Decágono
Dodécagone¦Dodecagon¦Dodecágono
Secteur de disque¦Partial Circle¦Sector circular
Corde¦Chord¦Cuerda
Larme¦Teardrop¦Lágrima
Cadre¦Frame¦Marco
Demi-cadre¦Half Frame¦Medio marco
Forme en L¦L-Shape¦Forma de L
Diagonale rayée¦Diagonal Stripe¦Raya diagonal
Croix¦Cross¦Cruz
Plaque¦Plaque¦Placa
Cylindre¦Can¦Cilindro
Cube¦Cube¦Cubo
Biseau¦Bevel¦Bisel
Beignet¦Donut¦Rosquilla
Ligne¦Line¦Línea
Ligne diagonale¦Diagonal line¦Línea diagonal
Flèche (trait)¦Arrow (line)¦Flecha (línea)
Double flèche (trait)¦Double arrow (line)¦Flecha doble (línea)
Connecteur en angle¦Elbow Connector¦Conector angular
Connecteur en angle avec flèche¦Elbow Arrow Connector¦Conector angular con flecha
Connecteur en angle à deux flèches¦Elbow Double-Arrow Connector¦Conector angular con dos flechas
Connecteur courbe¦Curved Connector¦Conector curvo
Connecteur courbe avec flèche¦Curved Arrow Connector¦Conector curvo con flecha
Connecteur courbe à deux flèches¦Curved Double-Arrow Connector¦Conector curvo con dos flechas
Courbe¦Curve¦Curva
Forme libre¦Freeform¦Forma libre
Ligne en pointillés¦Dotted line¦Línea de puntos
Ligne en tirets¦Dashed line¦Línea de guiones
Ligne ondulée¦Wavy line¦Línea ondulada
Ligne en zigzag¦Zigzag line¦Línea en zigzag
Accolade ouvrante¦Left Brace¦Llave izquierda
Accolade fermante¦Right Brace¦Llave derecha
Crochet¦Bracket¦Corchete
Flèche droite (pleine, épaisse)¦Right Arrow (solid, thick)¦Flecha derecha (llena, gruesa)
Flèche gauche¦Left Arrow¦Flecha izquierda
Flèche haut¦Up Arrow¦Flecha arriba
Flèche bas¦Down Arrow¦Flecha abajo
Flèche gauche-droite¦Left-Right Arrow¦Flecha izquierda y derecha
Flèche haut-bas¦Up-Down Arrow¦Flecha arriba y abajo
Flèche à quatre directions¦Quad Arrow¦Flecha de cuatro direcciones
Flèche à trois directions¦Left-Right-Up Arrow¦Flecha de tres direcciones
Flèche courbée (coudée)¦Bent Arrow¦Flecha doblada
Flèche en demi-tour¦U-Turn Arrow¦Flecha en U
Flèche gauche-haut¦Left-Up Arrow¦Flecha izquierda y arriba
Flèche courbée vers le haut¦Bent-Up Arrow¦Flecha doblada hacia arriba
Flèche courbe à droite¦Curved Right Arrow¦Flecha curva a la derecha
Flèche courbe à gauche¦Curved Left Arrow¦Flecha curva a la izquierda
Flèche courbe vers le haut¦Curved Up Arrow¦Flecha curva hacia arriba
Flèche courbe vers le bas¦Curved Down Arrow¦Flecha curva hacia abajo
Flèche rayée¦Striped Right Arrow¦Flecha con bandas
Flèche cannelée¦Notched Right Arrow¦Flecha con muesca
Flèche pentagone¦Pentagon Arrow¦Flecha pentágono
Chevron¦Chevron¦Cheurón
Flèche avec légende droite¦Right Arrow Callout¦Llamada con flecha derecha
Flèche avec légende gauche¦Left Arrow Callout¦Llamada con flecha izquierda
Flèche avec légende haut¦Up Arrow Callout¦Llamada con flecha arriba
Flèche avec légende bas¦Down Arrow Callout¦Llamada con flecha abajo
Flèche avec légende gauche-droite¦Left-Right Arrow Callout¦Llamada con flecha izquierda y derecha
Flèche fine¦Thin arrow¦Flecha fina
Flèche circulaire¦Circular Arrow¦Flecha circular
Bulle rectangulaire¦Speech Bubble: Rectangle¦Bocadillo rectangular
Bulle rectangulaire arrondie¦Speech Bubble: Rounded Rectangle¦Bocadillo rectangular redondeado
Bulle ovale¦Speech Bubble: Oval¦Bocadillo ovalado
Bulle de pensée¦Thought Bubble: Cloud¦Bocadillo de pensamiento
Légende : trait¦Callout: Line¦Llamada: línea
Légende : trait avec barre d’accentuation¦Callout: Line with Accent Bar¦Llamada: línea con barra de énfasis
Légende : trait sans bordure¦Callout: Line with No Border¦Llamada: línea sin borde
Légende : trait plié¦Callout: Bent Line¦Llamada: línea doblada
Légende : trait plié avec barre¦Callout: Bent Line with Accent Bar¦Llamada: línea doblada con barra
Légende : trait plié sans bordure¦Callout: Bent Line with No Border¦Llamada: línea doblada sin borde
Légende : trait à deux plis¦Callout: Double Bent Line¦Llamada: línea con dos pliegues
Légende : deux plis avec barre¦Callout: Double Bent Line with Accent Bar¦Llamada: dos pliegues con barra
Légende : deux plis sans bordure¦Callout: Double Bent Line with No Border¦Llamada: dos pliegues sin borde
Bulle rectangulaire (pointe en haut)¦Speech Bubble: Rectangle (pointing up)¦Bocadillo rectangular (punta arriba)
Bulle arrondie (pointe à droite)¦Speech Bubble: Rounded (pointing right)¦Bocadillo redondeado (punta a la derecha)
Bulle ovale (pointe à gauche)¦Speech Bubble: Oval (pointing left)¦Bocadillo ovalado (punta a la izquierda)
Bulle rectangulaire (pointe centrale)¦Speech Bubble: Rectangle (center tail)¦Bocadillo rectangular (punta central)
Visage souriant¦Smiley Face¦Cara sonriente
Cœur¦Heart¦Corazón
Éclair¦Lightning Bolt¦Rayo
Soleil¦Sun¦Sol
Lune¦Moon¦Luna
Nuage¦Cloud¦Nube
Interdit¦No Symbol¦Símbolo de prohibido
Arc épais¦Block Arc¦Arco de bloque
Coin plié¦Folded Corner¦Esquina doblada
Plus¦Plus¦Más
Moins¦Minus¦Menos
Multiplier¦Multiply¦Multiplicar
Diviser¦Divide¦Dividir
Égal¦Equal¦Igual
Différent¦Not Equal¦No igual
Processus¦Process¦Proceso
Processus alternatif¦Alternate Process¦Proceso alternativo
Décision¦Decision¦Decisión
Données¦Data¦Datos
Processus prédéfini¦Predefined Process¦Proceso predefinido
Stockage interne¦Internal Storage¦Almacenamiento interno
Document¦Document¦Documento
Multi-documents¦Multidocument¦Multidocumento
Terminateur¦Terminator¦Terminador
Préparation¦Preparation¦Preparación
Saisie manuelle¦Manual Input¦Entrada manual
Opération manuelle¦Manual Operation¦Operación manual
Connecteur¦Connector¦Conector
Connecteur de page¦Off-page Connector¦Conector fuera de página
Carte¦Card¦Tarjeta
Ruban perforé¦Punched Tape¦Cinta perforada
Jonction de sommation¦Summing Junction¦Unión de suma
Ou¦Or¦O
Assemblage¦Collate¦Intercalar
Tri¦Sort¦Ordenar
Extraction¦Extract¦Extraer
Fusion¦Merge¦Combinar
Données stockées¦Stored Data¦Datos almacenados
Délai¦Delay¦Retraso
Mémoire à accès séquentiel¦Sequential Access Storage¦Almacenamiento de acceso secuencial
Disque magnétique¦Magnetic Disk¦Disco magnético
Stockage à accès direct¦Direct Access Storage¦Almacenamiento de acceso directo
Affichage¦Display¦Pantalla
Explosion 1¦Explosion 1¦Explosión 1
Explosion 2¦Explosion 2¦Explosión 2
Étoile à 4 branches¦4-Point Star¦Estrella de 4 puntas
Étoile à 5 branches¦5-Point Star¦Estrella de 5 puntas
Étoile à 6 branches¦6-Point Star¦Estrella de 6 puntas
Étoile à 7 branches¦7-Point Star¦Estrella de 7 puntas
Étoile à 8 branches¦8-Point Star¦Estrella de 8 puntas
Étoile à 10 branches¦10-Point Star¦Estrella de 10 puntas
Étoile à 12 branches¦12-Point Star¦Estrella de 12 puntas
Étoile à 16 branches¦16-Point Star¦Estrella de 16 puntas
Étoile à 24 branches¦24-Point Star¦Estrella de 24 puntas
Étoile à 32 branches¦32-Point Star¦Estrella de 32 puntas
Ruban incliné vers le haut¦Ribbon: Tilted Up¦Cinta inclinada hacia arriba
Ruban incliné vers le bas¦Ribbon: Tilted Down¦Cinta inclinada hacia abajo
Ruban courbé vers le haut¦Ribbon: Curved and Tilted Up¦Cinta curvada hacia arriba
Ruban courbé vers le bas¦Ribbon: Curved and Tilted Down¦Cinta curvada hacia abajo
Vague¦Wave¦Onda
Double vague¦Double Wave¦Onda doble
Parchemin horizontal¦Scroll: Horizontal¦Pergamino horizontal
Parchemin vertical¦Scroll: Vertical¦Pergamino vertical
`;
export const SHAPES_I18N = { en: {}, es: {} };
for (const line of RAW.split('\n')) {
  const p = line.split('¦');
  if (p.length >= 3) {
    SHAPES_I18N.en[p[0].trim()] = p[1];
    SHAPES_I18N.es[p[0].trim()] = p[2];
  }
}
