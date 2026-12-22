export const FORMAT_VERSION = 2;


/** Feuille sombre : réglage « Feuille sombre » ou papier « Nuit » (un seul rendu, le texte s'inverse automatiquement). */
export const isDarkSheet = (p) => !!p && (p.sheet === 'dark' || p.paper === 'night');

export const ptOfLines = (lines, lineMm = 8) => (+lines ? Math.round(+lines * (+lineMm || 8) * (72 / 25.4) * 10) / 10 : 0);

export const PAGE_SIZES = {
  A3: { label: 'A3 (297 × 420 mm)', w: 297, h: 420 },
  A4: { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
  A5: { label: 'A5 (148 × 210 mm)', w: 148, h: 210 },
  A6: { label: 'A6 (105 × 148 mm)', w: 105, h: 148 },
  B5: { label: 'B5 (176 × 250 mm)', w: 176, h: 250 },
  Letter: { label: 'Letter (216 × 279 mm)', w: 215.9, h: 279.4 },
  Legal: { label: 'Legal (216 × 356 mm)', w: 215.9, h: 355.6 },
};

export const LEGACY_PAGE = {
  size: 'A4', orientation: 'portrait', grid: 'seyes', lineMm: 8, lineSpacing: 1, lineRule: 'multiple', lineValue: 18, paraSpacing: 0, textScale: 100, fontSize: 0, paper: 'white', redMargin: true,
  guides: true, sheet: 'light',
  numPos: 'bottom', numAlign: 'right', numFormat: 'n/N',
  header: { l: '', c: '', r: '' }, footer: { l: '', c: '', r: '' }, hfFirst: true,
};

export function defaultPage(settings = {}) {
  return {
    size: settings.pageSize || 'A4',
    orientation: settings.orientation || 'portrait',
    grid: settings.grid || 'seyes',
    lineMm: settings.lineMm || 8,
    lineSpacing: settings.lineSpacing || 1,
    paraSpacing: settings.paraSpacing || 0,
    lineRule: settings.lineRule || 'multiple',
    lineValue: settings.lineValue || 18,
    spaceBefore: settings.spaceBefore != null ? +settings.spaceBefore : 0,
    spaceAfter: settings.spaceAfter != null ? +settings.spaceAfter : ptOfLines(settings.paraSpacing, settings.lineMm),
    textScale: settings.textScale || 100,
    fontSize: +settings.fontSize > 0 ? +settings.fontSize : 0,
    paper: settings.paper || 'white',
    redMargin: settings.redMargin !== false,
    guides: settings.guides !== false,
    sheet: settings.sheet === 'dark' ? 'dark' : 'light',
    numPos: settings.numPos || 'bottom',
    numAlign: settings.numAlign || 'right',
    numFormat: settings.numFormat || 'n/N',
    header: { l: '', c: '', r: '', ...(settings.header || {}) },
    footer: { l: '', c: '', r: '', ...(settings.footer || {}) },
    hfFirst: settings.hfFirst !== false,
    headingNumbering: ['none', 'classic', 'numeric', 'mixed'].includes(settings.headingNumbering) ? settings.headingNumbering : 'none',
    marginTop: Number.isFinite(+settings.marginTopMm) && settings.marginTopMm !== null ? +settings.marginTopMm : null,
    marginBottom: Number.isFinite(+settings.marginBottomMm) && settings.marginBottomMm !== null ? +settings.marginBottomMm : null,
    marginLeft: Number.isFinite(+settings.marginLeftMm) && settings.marginLeftMm !== null ? +settings.marginLeftMm : null,
    marginRight: Number.isFinite(+settings.marginRightMm) && settings.marginRightMm !== null ? +settings.marginRightMm : null,
  };
}

export function newDocument(title, settings = {}) {
  return {
    app: 'Seyes',
    version: FORMAT_VERSION,
    title,
    font: settings.font || 'inter',
    page: defaultPage(settings),
    writing: { font: '', size: 0 },
    doc: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] }, { type: 'paragraph' }] },
    annotations: [],
    updatedAt: new Date().toISOString(),
  };
}

export function migrate(data) {
  const out = { ...(data || {}) };
  const v = +out.version || 1;
  out.origVersion = v;
  out.page = { ...LEGACY_PAGE, ...(out.page || {}) };
  out.page.header = { ...LEGACY_PAGE.header, ...(out.page.header || {}) };
  out.page.footer = { ...LEGACY_PAGE.footer, ...(out.page.footer || {}) };
  if (out.page.spaceBefore == null) out.page.spaceBefore = 0;
  if (out.page.spaceAfter == null) out.page.spaceAfter = ptOfLines(out.page.paraSpacing, out.page.lineMm);
  if (!Array.isArray(out.annotations)) out.annotations = [];
  if (!out.font) out.font = 'inter';
  out.writing = out.writing && typeof out.writing === 'object' ? { font: String(out.writing.font || ''), size: +out.writing.size || 0 } : { font: '', size: 0 };
  out.readOnly = v > FORMAT_VERSION;
  if (!out.readOnly) out.version = FORMAT_VERSION;
  return out;
}

export function pageGeometry(page) {
  const s = PAGE_SIZES[page.size] || PAGE_SIZES.A4;
  const land = page.orientation === 'landscape';
  const W = land ? s.h : s.w;
  const H = land ? s.w : s.h;
  const num = (v, lo, hi) => (v !== null && v !== undefined && v !== '' && Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : null);
  const TOP = num(page.marginTop, 6, 60) ?? 16;
  const bottom = num(page.marginBottom, 6, 60) ?? 17;
  const LINE = Math.max(4, Math.min(14, +page.lineMm || 8));
  const LINES = Math.max(4, Math.floor((H - TOP - bottom) / LINE));
  const marginX = num(page.marginLeft, 8, Math.round(W * 0.4)) ?? (W >= 205 ? 30 : Math.round(W * 0.14));
  return { W, H, TOP, LINE, LINES, marginX, marginRight: num(page.marginRight, 4, 60) ?? 10 };
}
