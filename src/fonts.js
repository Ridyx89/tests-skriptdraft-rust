export const FONTS = [
  { id: 'inter', label: 'Inter', cat: 'Moderne', family: "'Inter','Segoe UI',sans-serif", r: 0.5, docx: 'Calibri' },
  { id: 'roboto', label: 'Roboto', cat: 'Moderne', family: "'Roboto','Segoe UI',sans-serif", r: 0.5, docx: 'Arial' },
  { id: 'opensans', label: 'Open Sans', cat: 'Moderne', family: "'Open Sans','Segoe UI',sans-serif", r: 0.5, docx: 'Arial' },
  { id: 'nunito', label: 'Nunito (arrondie)', cat: 'Moderne', family: "'Nunito','Segoe UI',sans-serif", r: 0.52, docx: 'Arial' },
  { id: 'lexend', label: 'Lexend (lisible)', cat: 'Moderne', family: "'Lexend','Segoe UI',sans-serif", r: 0.46, docx: 'Verdana' },
  { id: 'atkinson', label: 'Atkinson (accessible)', cat: 'Moderne', family: "'Atkinson Hyperlegible','Segoe UI',sans-serif", r: 0.5, docx: 'Verdana' },
  { id: 'lora', label: 'Lora', cat: 'Classique', family: "'Lora',Georgia,serif", r: 0.53, docx: 'Georgia' },
  { id: 'merriweather', label: 'Merriweather', cat: 'Classique', family: "'Merriweather',Georgia,serif", r: 0.46, docx: 'Georgia' },
  { id: 'playfair', label: 'Playfair Display', cat: 'Classique', family: "'Playfair Display',Georgia,serif", r: 0.5, docx: 'Georgia' },
  { id: 'sourceserif', label: 'Source Serif', cat: 'Classique', family: "'Source Serif 4',Georgia,serif", r: 0.52, docx: 'Times New Roman' },
  { id: 'kalam', label: 'Kalam', cat: 'Manuscrite', family: "'Kalam','Segoe Print',cursive", r: 0.56, docx: 'Segoe Print' },
  { id: 'caveat', label: 'Caveat', cat: 'Manuscrite', family: "'Caveat','Segoe Print',cursive", r: 0.66, docx: 'Segoe Print' },
  { id: 'patrick', label: 'Patrick Hand', cat: 'Manuscrite', family: "'Patrick Hand','Segoe Print',cursive", r: 0.6, docx: 'Segoe Print' },
  { id: 'indie', label: 'Indie Flower', cat: 'Manuscrite', family: "'Indie Flower','Segoe Print',cursive", r: 0.56, docx: 'Segoe Print' },
  { id: 'schoolbell', label: 'Schoolbell (écolier)', cat: 'Manuscrite', family: "'Schoolbell','Segoe Print',cursive", r: 0.56, docx: 'Segoe Print' },
  { id: 'architects', label: 'Architect\'s Daughter', cat: 'Manuscrite', family: "'Architects Daughter','Segoe Print',cursive", r: 0.52, docx: 'Segoe Print' },
  { id: 'gochi', label: 'Gochi Hand', cat: 'Manuscrite', family: "'Gochi Hand','Segoe Print',cursive", r: 0.56, docx: 'Segoe Print' },
  { id: 'grace', label: 'Covered By Your Grace', cat: 'Manuscrite', family: "'Covered By Your Grace','Segoe Print',cursive", r: 0.66, docx: 'Segoe Print' },
  { id: 'shadows', label: 'Shadows Into Light', cat: 'Manuscrite', family: "'Shadows Into Light','Segoe Print',cursive", r: 0.6, docx: 'Segoe Print' },
  { id: 'reenie', label: 'Reenie Beanie (rapide)', cat: 'Manuscrite', family: "'Reenie Beanie','Segoe Print',cursive", r: 0.72, docx: 'Segoe Print' },
  { id: 'justhand', label: 'Just Another Hand', cat: 'Manuscrite', family: "'Just Another Hand','Segoe Print',cursive", r: 0.72, docx: 'Segoe Print' },
  { id: 'homemade', label: 'Homemade Apple (cursive)', cat: 'Manuscrite', family: "'Homemade Apple','Segoe Script',cursive", r: 0.5, docx: 'Segoe Script' },
  { id: 'dancing', label: 'Dancing Script (liée)', cat: 'Manuscrite', family: "'Dancing Script','Segoe Script',cursive", r: 0.62, docx: 'Segoe Script' },
  { id: 'handlee', label: 'Handlee', cat: 'Manuscrite', family: "'Handlee','Segoe Print',cursive", r: 0.55, docx: 'Segoe Print' },
  { id: 'shortstack', label: 'Short Stack (feutre)', cat: 'Manuscrite', family: "'Short Stack','Segoe Print',cursive", r: 0.52, docx: 'Segoe Print' },
  { id: 'gaegu', label: 'Gaegu', cat: 'Manuscrite', family: "'Gaegu','Segoe Print',cursive", r: 0.6, docx: 'Segoe Print' },
  { id: 'playpen', label: 'Playpen Sans (école)', cat: 'Manuscrite', family: "'Playpen Sans','Segoe Print',cursive", r: 0.5, docx: 'Segoe Print' },
  { id: 'comic', label: 'Comic Neue', cat: 'Manuscrite', family: "'Comic Neue','Comic Sans MS',cursive", r: 0.52, docx: 'Comic Sans MS' },
  { id: 'mono', label: 'JetBrains Mono', cat: 'Code', family: "'JetBrains Mono',Consolas,monospace", r: 0.463, docx: 'Consolas' },
  { id: 'firacode', label: 'Fira Code', cat: 'Code', family: "'Fira Code',Consolas,monospace", r: 0.47, docx: 'Consolas' },
];
export const fontById = (id) => FONTS.find((f) => f.id === id) || FONTS[0];
export const FONT_CATS = ['Moderne', 'Classique', 'Manuscrite', 'Code'];
export const CUSTOM_CAT = 'Mes polices';
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const customFontId = (name) => `custom-${slug(name)}`;
/** Polices ajoutées par l'utilisateur (polices Windows ou fichiers de police) : elles rejoignent le catalogue, catégorie « Mes polices ». */
export function registerCustomFonts(list) {
  for (let i = FONTS.length - 1; i >= 0; i--) if (FONTS[i].custom) FONTS.splice(i, 1);
  const ci = FONT_CATS.indexOf(CUSTOM_CAT);
  if (ci >= 0) FONT_CATS.splice(ci, 1);
  const ok = (Array.isArray(list) ? list : []).filter((f) => f && typeof f.label === 'string' && f.label.trim());
  for (const f of ok) {
    const name = f.label.replace(/['"\\]/g, '').trim();
    FONTS.push({ id: customFontId(name), label: name, cat: CUSTOM_CAT, family: `'${name}','Segoe UI',sans-serif`, r: 0.52, docx: name, custom: true, file: f.file || '' });
  }
  if (ok.length) FONT_CATS.push(CUSTOM_CAT);
}
export const FONT_SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 48];

export const TEXT_COLORS = [
  ['Noir', '#1b2333'], ['Bleu stylo', '#1a4fd6'], ['Rouge', '#d32f2f'], ['Vert', '#2e7d32'],
  ['Violet', '#7b3fc4'], ['Orange', '#e8710a'], ['Turquoise', '#0e8a8a'], ['Gris', '#7a8496'],
  ['Bleu nuit', '#0b2a6f'], ['Bleu ciel', '#2196f3'], ['Cyan', '#00acc1'], ['Vert clair', '#43a047'],
  ['Vert foncé', '#145a32'], ['Jaune foncé', '#b8860b'], ['Marron', '#6d4c41'], ['Rose', '#e91e8c'],
  ['Bordeaux', '#8e1b3a'], ['Indigo', '#4527a0'], ['Magenta', '#ad1457'], ['Gris clair', '#b0b7c3'],
  ['Corail', '#ff6f61'], ['Menthe', '#26a69a'], ['Or', '#d4a017'], ['Blanc', '#ffffff'],
];
export const HIGHLIGHTS = [
  ['Jaune', '#fff27a'], ['Vert', '#b8f5c8'], ['Rose', '#ffc2e2'], ['Bleu', '#bfe6ff'],
  ['Orange', '#ffd7a8'], ['Violet', '#e2d4ff'], ['Rouge', '#ffc9c9'], ['Citron', '#e6f77a'],
  ['Turquoise', '#a8f0ea'], ['Pêche', '#ffe0cc'], ['Lavande', '#d9d4ff'], ['Gris', '#dfe3ea'],
];


export const TEXT_COLOR_GROUPS = [
  ['Noirs et gris', [['Noir', '#1b2333'], ['Gris très foncé', '#2f3747'], ['Gris foncé', '#434b5c'], ['Gris', '#7a8496'], ['Gris clair', '#b0b7c3'], ['Blanc', '#ffffff']]],
  ['Rouges', [['Bordeaux', '#8e1b3a'], ['Rouge foncé', '#b71c1c'], ['Rouge', '#d32f2f'], ['Rouge vif', '#f44336'], ['Corail', '#ff6f61'], ['Saumon', '#ff9e8f']]],
  ['Oranges', [['Brun orangé', '#bf360c'], ['Orange foncé', '#e8710a'], ['Orange', '#f57c00'], ['Orange clair', '#ffa726'], ['Abricot', '#ffb870']]],
  ['Jaunes', [['Moutarde', '#b8860b'], ['Or', '#d4a017'], ['Jaune', '#f5c518'], ['Jaune clair', '#ffd84d'], ['Citron', '#e6d60a']]],
  ['Verts', [['Vert forêt', '#145a32'], ['Vert foncé', '#1b5e20'], ['Vert', '#2e7d32'], ['Vert clair', '#43a047'], ['Vert pomme', '#7cb342'], ['Menthe', '#26a69a']]],
  ['Turquoises et cyans', [['Sarcelle', '#00695c'], ['Turquoise', '#0e8a8a'], ['Cyan', '#00acc1'], ['Cyan clair', '#26c6da']]],
  ['Bleus', [['Bleu nuit', '#0b2a6f'], ['Bleu marine', '#12358a'], ['Bleu stylo', '#1a4fd6'], ['Bleu', '#2196f3'], ['Bleu ciel', '#4fc3f7'], ['Bleu glacier', '#81d4fa']]],
  ['Violets', [['Indigo', '#4527a0'], ['Violet foncé', '#5e35b1'], ['Violet', '#7b3fc4'], ['Lavande', '#9575cd'], ['Lilas', '#b39ddb']]],
  ['Roses', [['Magenta', '#ad1457'], ['Rose foncé', '#c2185b'], ['Rose', '#e91e8c'], ['Rose vif', '#f06292'], ['Rose pâle', '#f48fb1']]],
  ['Marrons', [['Marron foncé', '#4e342e'], ['Marron', '#6d4c41'], ['Terre', '#8d6e63'], ['Sable', '#a1887f'], ['Beige', '#bcaaa4']]],
];


export const HIGHLIGHT_GROUPS = [
  ['Jaunes', [['Citron pâle', '#fffbc2'], ['Jaune', '#fff27a'], ['Jaune vif', '#ffe94d'], ['Doré', '#ffd54f'], ['Citron', '#e6f77a']]],
  ['Oranges', [['Pêche', '#ffe0cc'], ['Orange clair', '#ffd7a8'], ['Abricot', '#ffcc80'], ['Orange', '#ffb74d']]],
  ['Rouges et roses', [['Rose pâle', '#ffe0ec'], ['Rose', '#ffc2e2'], ['Rouge clair', '#ffc9c9'], ['Corail', '#ff9e9e'], ['Fuchsia clair', '#f8a4d8']]],
  ['Verts', [['Menthe', '#d4f7e2'], ['Vert clair', '#b8f5c8'], ['Vert', '#8fe3a4'], ['Lime', '#d4f58a']]],
  ['Turquoises', [['Turquoise pâle', '#c9f5f2'], ['Turquoise', '#a8f0ea'], ['Cyan', '#7de8f5']]],
  ['Bleus', [['Bleu pâle', '#e1f1ff'], ['Bleu', '#bfe6ff'], ['Bleu ciel', '#81d4fa'], ['Bleu vif', '#90caf9']]],
  ['Violets', [['Lavande pâle', '#ece6ff'], ['Violet clair', '#e2d4ff'], ['Lavande', '#d9d4ff'], ['Violet', '#c9b3ff']]],
  ['Gris et beiges', [['Gris très clair', '#f1f3f6'], ['Gris', '#dfe3ea'], ['Gris moyen', '#c5cad4'], ['Sable', '#ede0d0']]],
];
