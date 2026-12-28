
import { fullSize, parseCrop } from './crop-math.js';
import katex from 'katex';
import { mml2omml } from 'mathml2omml';
import * as D from 'docx';
import { fontById } from './fonts.js';
import { BULLET_STYLES, ORDERED_STYLES } from './extensions.js';
import { svgToPng } from './drawing-core.js';
import { shapeById, shapeSvg } from './shapes.js';


// ───────────── Formes, habillage et ordre des objets (images, dessins, formes) ─────────────
const EMU = 9525; // 1 px = 9525 EMU
const WRAP_TYPE = () => ({ square: D.TextWrappingType.SQUARE, tight: D.TextWrappingType.TIGHT, through: D.TextWrappingType.TIGHT, topbottom: D.TextWrappingType.TOP_AND_BOTTOM });

/** Position flottante Word correspondant à l'habillage choisi dans Skript Draft. */
function floatingFor(a, w, h) {
  const wrap = a && a.wrap;
  if (!wrap || wrap === 'inline') return null;
  const z = 1000 + (Number.isFinite(+a.zi) ? +a.zi : 0);
  const margins = { left: 8 * EMU, right: 8 * EMU, top: 4 * EMU, bottom: 4 * EMU };
  if (wrap === 'behind' || wrap === 'front') {
    const stepPx = ((297 + 14) * 96) / 25.4; // une page A4 + l'espace entre pages (approximation du pas de page)
    const y = Number.isFinite(+a.posy) ? +a.posy % stepPx : 0;
    return {
      horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, offset: Math.round((Number.isFinite(+a.posx) ? +a.posx : 0) * EMU) },
      verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, offset: Math.round(Math.max(0, y) * EMU) },
      wrap: { type: D.TextWrappingType.NONE },
      behindDocument: wrap === 'behind',
      allowOverlap: true,
      zIndex: z,
    };
  }
  const type = WRAP_TYPE()[wrap];
  return {
    horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.MARGIN, align: wrap === 'topbottom' ? D.HorizontalPositionAlign.CENTER : a.wside === 'right' ? D.HorizontalPositionAlign.RIGHT : D.HorizontalPositionAlign.LEFT },
    verticalPosition: { relative: D.VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
    wrap: { type, side: D.TextWrappingSide.BOTH_SIDES },
    allowOverlap: true,
    zIndex: z,
    margins,
  };
}

/** Paragraphe contenant l'objet (en ligne, centré, ou flottant selon l'habillage). */
function mediaParagraph(a, runOpts, w, h, rot) {
  const floating = floatingFor(a, w, h);
  const opts = { ...runOpts, transformation: { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)), ...(rot ? { rotation: Math.round(rot) } : {}) } };
  if (floating) opts.floating = floating;
  return new D.Paragraph({ alignment: floating ? D.AlignmentType.LEFT : D.AlignmentType.CENTER, children: [new D.ImageRun(opts)] });
}

/** Rasterise un SVG avec fond transparent (les formes sont exportées en images). */
function rasterTransparent(svg, w, h, scale = 3) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(async (b) => resolve(b ? new Uint8Array(await b.arrayBuffer()) : null), 'image/png');
      } catch (_) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Garde la zone rognée d'une image PNG. */
async function cropPng(bytes, c) {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * c.w));
  canvas.height = Math.max(1, Math.round(bitmap.height * c.h));
  canvas.getContext('2d').drawImage(bitmap, Math.round(bitmap.width * c.x), Math.round(bitmap.height * c.y), canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

function wrapText(ctx, text, maxW) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
  }
  return lines;
}

async function shapeToPng(attrs, w, h) {
  const def = shapeById(attrs.kind);
  let svg = shapeSvg(attrs).replace('<svg ', `<svg width="${Math.round(w)}" height="${Math.round(h)}" `);
  if (attrs.text) {
    const [l, t, r, b] = def.tr || [12, 12, 12, 12];
    const bx = (w * l) / 100;
    const by = (h * t) / 100;
    const bw = w - bx - (w * r) / 100;
    const bh = h - by - (h * b) / 100;
    const size = (+attrs.tsize || 11) * (4 / 3);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${size}px sans-serif`;
    const lines = wrapText(ctx, attrs.text, bw).slice(0, Math.max(1, Math.floor(bh / (size * 1.25))));
    const total = lines.length * size * 1.25;
    const anchor = attrs.talign === 'left' ? 'start' : attrs.talign === 'right' ? 'end' : 'middle';
    const tx = attrs.talign === 'left' ? bx : attrs.talign === 'right' ? bx + bw : bx + bw / 2;
    const color = /^#[0-9a-f]{3,8}$/i.test(attrs.tcolor || '') ? attrs.tcolor : '#1b2333';
    const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const text = lines.map((ln, i) => `<text x="${tx}" y="${by + (bh - total) / 2 + (i + 1) * size * 1.25 - size * 0.25}" font-size="${size}" font-family="sans-serif" text-anchor="${anchor}" fill="${color}">${esc(ln)}</text>`).join('');
    svg = svg.replace('</svg>', `${text}</svg>`);
  }
  return rasterTransparent(svg, w, h);
}

function hex(c) {
  if (!c) return undefined;
  c = String(c).trim();
  if (c.startsWith('#')) {
    let h = c.slice(1);
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    return h.slice(0, 6).toUpperCase();
  }
  const m = c.match(/rgba?\((\d+)\D+(\d+)\D+(\d+)/);
  if (m) return [m[1], m[2], m[3]].map((n) => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
  return undefined;
}

function latexToOmml(latex) {
  try {
    const html = katex.renderToString(latex, { output: 'mathml', throwOnError: false, strict: false });
    const mml = html.match(/<math[\s\S]*<\/math>/)[0].replace(/<annotation[\s\S]*?<\/annotation>/g, '');
    const comp = D.ImportedXmlComponent.fromXmlString(mml2omml(mml));
    return comp.root[0];
  } catch (e) {
    return new D.TextRun({ text: latex, italics: true, font: 'Cambria Math' });
  }
}

function dataUrlToImage(src) {
  const m = /^data:image\/(png|jpe?g|gif|bmp);base64,(.*)$/i.exec(src || '');
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  let type = m[1].toLowerCase();
  if (type === 'jpeg') type = 'jpg';
  return { bytes, type };
}

function imageSize(src) {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve({ w: 400, h: 300 });
    img.src = src;
  });
}

async function inlineRuns(nodes = []) {
  const runs = [];
  for (const n of nodes) {
    if (n.type === 'text') {
      const o = { text: n.text };
      const tabbed = n.text.includes('\t');
      for (const m of n.marks || []) {
        if (m.type === 'bold') o.bold = true;
        if (m.type === 'italic') o.italics = true;
        if (m.type === 'underline') o.underline = {};
        if (m.type === 'strike') o.strike = true;
        if (m.type === 'subscript') o.subScript = true;
        if (m.type === 'superscript') o.superScript = true;
        if (m.type === 'code') o.font = 'Consolas';
        if (m.type === 'textStyle' && m.attrs?.color) o.color = hex(m.attrs.color);
        if (m.type === 'textStyle' && m.attrs?.fontSize) o.size = Math.round(parseFloat(m.attrs.fontSize) * 1.5);
        if (m.type === 'textStyle' && m.attrs?.fontFamily) o.font = String(m.attrs.fontFamily).split(',')[0].replace(/['"]/g, '').trim();
        if (m.type === 'boxed') o.border = { style: D.BorderStyle.SINGLE, size: 6, space: 1, color: hex(m.attrs?.color) || 'D32F2F' };
        if (m.type === 'highlight') o.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: hex(m.attrs?.color) || 'FFF27A' };
      }
      if (tabbed) {
        const parts = n.text.split('\t');
        const kids = [];
        parts.forEach((t, i) => {
          if (i) kids.push(new D.Tab());
          if (t) kids.push(t);
        });
        delete o.text;
        o.children = kids;
      }
      const link = (n.marks || []).find((m) => m.type === 'link');
      if (link) runs.push(new D.ExternalHyperlink({ link: link.attrs.href, children: [new D.TextRun({ ...o, style: 'Hyperlink' })] }));
      else runs.push(new D.TextRun(o));
    } else if (n.type === 'hardBreak') {
      runs.push(new D.TextRun({ break: 1 }));
    } else if (n.type === 'inlineMath') {
      runs.push(latexToOmml(n.attrs.latex));
    }
  }
  return runs;
}

const ALIGN = { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT, justify: D.AlignmentType.JUSTIFIED };

async function blocksToDocx(nodes = [], ctx, list = null) {
  const out = [];
  for (const n of nodes) {
    const align = ALIGN[n.attrs?.textAlign];
    switch (n.type) {
      case 'paragraph': {
        const p = { children: await inlineRuns(n.content), alignment: align };
        if (n.attrs?.indent) p.indent = { left: 454 * n.attrs.indent };
        if (list) {
          if (list.kind === 'bullet') {
            if (list.style && BUL_REF.has(list.style)) p.numbering = { reference: `bul-${list.style}`, level: list.level };
            else p.bullet = { level: list.level };
          } else if (list.kind === 'ordered') p.numbering = { reference: `ord-${ORD_REF.has(list.style) ? list.style : 'decimal-dot'}`, level: list.level, instance: list.instance };
          else if (list.kind === 'task') {
            p.children.unshift(new D.TextRun({ text: list.checked ? '☑ ' : '☐ ' }));
            p.indent = { left: 360 * (list.level + 1) };
          }
        }
        out.push(new D.Paragraph(p));
        break;
      }
      case 'heading':
        out.push(
          new D.Paragraph({
            heading: [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3][n.attrs.level - 1],
            alignment: align,
            indent: n.attrs.indent ? { left: 454 * n.attrs.indent } : undefined,
            children: await inlineRuns(n.content),
          })
        );
        break;
      case 'bulletList':
      case 'orderedList':
      case 'taskList': {
        const kind = n.type === 'bulletList' ? 'bullet' : n.type === 'orderedList' ? 'ordered' : 'task';
        const level = list ? list.level + 1 : 0;
        const instance = kind === 'ordered' ? ++ctx.listInstance : 0;
        for (const item of n.content || []) {
          let first = true;
          for (const child of item.content || []) {
            if (child.type === 'paragraph' && first) {
              out.push(...(await blocksToDocx([child], ctx, { kind, level, instance, checked: item.attrs?.checked, style: n.attrs?.listStyle })));
              first = false;
            } else if (LIST_NODE.has(child.type)) {
              out.push(...(await blocksToDocx([child], ctx, { kind, level, instance, style: child.attrs?.listStyle })));
            } else {
              const sub = await blocksToDocx([child], ctx);
              out.push(...sub);
            }
          }
        }
        break;
      }
      case 'blockquote': {
        const inner = await blocksToDocx(n.content, ctx);
        out.push(
          new D.Table({
            width: { size: 100, type: D.WidthType.PERCENTAGE },
            rows: [
              new D.TableRow({
                children: [
                  new D.TableCell({
                    shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: 'EEF3FF' },
                    borders: {
                      left: { style: D.BorderStyle.SINGLE, size: 18, color: '3B6FE0' },
                      top: { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    },
                    margins: { top: 80, bottom: 80, left: 160, right: 160 },
                    children: inner.length ? inner : [new D.Paragraph('')],
                  }),
                ],
              }),
            ],
          })
        );
        out.push(new D.Paragraph(''));
        break;
      }
      case 'frame': {
        const inner = await blocksToDocx(n.content, ctx);
        const col = hex(n.attrs.color) || '3B6FE0';
        const bs = { style: n.attrs.style === 'dashed' ? D.BorderStyle.DASHED : n.attrs.style === 'dotted' ? D.BorderStyle.DOTTED : n.attrs.style === 'double' ? D.BorderStyle.DOUBLE : D.BorderStyle.SINGLE, size: Math.max(2, (+n.attrs.width || 2) * 4), color: col };
        out.push(
          new D.Table({
            width: { size: 100, type: D.WidthType.PERCENTAGE },
            rows: [
              new D.TableRow({
                children: [
                  new D.TableCell({
                    shading: n.attrs.fill ? { type: D.ShadingType.CLEAR, color: 'auto', fill: hex(n.attrs.fill) } : undefined,
                    borders: { top: bs, bottom: bs, left: bs, right: bs },
                    margins: { top: 80, bottom: 80, left: 160, right: 160 },
                    children: inner.length ? inner : [new D.Paragraph('')],
                  }),
                ],
              }),
            ],
          })
        );
        out.push(new D.Paragraph(''));
        break;
      }
      case 'pageBreak':
        out.push(new D.Paragraph({ children: [new D.PageBreak()] }));
        break;
      case 'drawing': {
        const c = parseCrop(n.attrs.crop);
        let png = await svgToPng(n.attrs.svg, n.attrs.w, n.attrs.h);
        if (png && c) png = await cropPng(png, c);
        if (!png) break;
        const w = Math.min(600, +n.attrs.dw || n.attrs.w);
        const h = +n.attrs.dh && +n.attrs.dw ? Math.min(+n.attrs.dh, (+n.attrs.dh * w) / +n.attrs.dw) : (n.attrs.h * (c ? c.h : 1) * w) / (n.attrs.w * (c ? c.w : 1));
        out.push(mediaParagraph(n.attrs, { type: 'png', data: png }, w, h, +n.attrs.rot || 0));
        if (n.attrs.wrap && n.attrs.wrap !== 'inline') out.push(new D.Paragraph(''));
        break;
      }
      case 'shape': {
        const def = shapeById(n.attrs.kind);
        const [dw, dh] = def.size || [150, 110];
        const w = Math.min(600, +n.attrs.w || dw);
        const h = ((+n.attrs.h || dh) * w) / (+n.attrs.w || dw);
        const c = parseCrop(n.attrs.crop);
        let png = await shapeToPng(fullSize(n.attrs), w / (c ? c.w : 1), h / (c ? c.h : 1));
        if (png && c) png = await cropPng(png, c);
        if (!png) break;
        out.push(mediaParagraph(n.attrs, { type: 'png', data: png }, w, h, +n.attrs.rot || 0));
        if (n.attrs.wrap && n.attrs.wrap !== 'inline') out.push(new D.Paragraph(''));
        break;
      }
      case 'codeBlock':
        for (const line of (n.content?.map((c) => c.text).join('') || '').split('\n')) {
          out.push(new D.Paragraph({ shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: 'F3F4F6' }, children: [new D.TextRun({ text: line, font: 'Consolas' })] }));
        }
        break;
      case 'horizontalRule':
        out.push(new D.Paragraph({ border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: '999999', space: 1 } } }));
        break;
      case 'blockMath':
        out.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [latexToOmml(n.attrs.latex)] }));
        break;
      case 'image': {
        const img = dataUrlToImage(n.attrs.src);
        if (!img) break;
        const nat = await imageSize(n.attrs.src);
        let w = n.attrs.width || nat.w;
        let h = n.attrs.height || (nat.h * w) / nat.w;
        const maxW = 600;
        if (w > maxW) {
          h = (h * maxW) / w;
          w = maxW;
        }
        out.push(mediaParagraph(n.attrs, { type: img.type, data: img.bytes }, w, h, +n.attrs.rotate || 0));
        if (n.attrs.wrap && n.attrs.wrap !== 'inline') out.push(new D.Paragraph(''));
        break;
      }
      case 'table': {
        const rows = [];
        for (const r of n.content || []) {
          const cells = [];
          for (const c of r.content || []) {
            const kids = await blocksToDocx(c.content, ctx);
            cells.push(
              new D.TableCell({
                columnSpan: c.attrs?.colspan > 1 ? c.attrs.colspan : undefined,
                rowSpan: c.attrs?.rowspan > 1 ? c.attrs.rowspan : undefined,
                shading: c.attrs?.background && hex(c.attrs.background) ? { type: D.ShadingType.CLEAR, color: 'auto', fill: hex(c.attrs.background) } : c.type === 'tableHeader' ? { type: D.ShadingType.CLEAR, color: 'auto', fill: 'EEF1F6' } : undefined,
                margins: { top: 40, bottom: 40, left: 100, right: 100 },
                children: kids.length ? kids : [new D.Paragraph('')],
              })
            );
          }
          rows.push(new D.TableRow({ children: cells }));
        }
        out.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, rows }));
        out.push(new D.Paragraph(''));
        break;
      }
      default:
        if (n.content) out.push(...(await blocksToDocx(n.content, ctx)));
    }
  }
  return out;
}
const LIST_NODE = new Set(['bulletList', 'orderedList', 'taskList']);
const BUL_REF = new Set(BULLET_STYLES.map((b) => b[0]));
const ORD_REF = new Set(ORDERED_STYLES.map((o) => o[0]));
const ORD_FMT = {
  'decimal-dot': [D.LevelFormat.DECIMAL, '%N.'], 'decimal-paren': [D.LevelFormat.DECIMAL, '%N)'],
  'upper-roman-dot': [D.LevelFormat.UPPER_ROMAN, '%N.'], 'upper-roman-paren': [D.LevelFormat.UPPER_ROMAN, '%N)'],
  'lower-roman-dot': [D.LevelFormat.LOWER_ROMAN, '%N.'], 'lower-roman-paren': [D.LevelFormat.LOWER_ROMAN, '%N)'],
  'lower-alpha-dot': [D.LevelFormat.LOWER_LETTER, '%N.'], 'lower-alpha-paren': [D.LevelFormat.LOWER_LETTER, '%N)'],
  'upper-alpha-dot': [D.LevelFormat.UPPER_LETTER, '%N.'], 'upper-alpha-paren': [D.LevelFormat.UPPER_LETTER, '%N)'],
  'decimal-both': [D.LevelFormat.DECIMAL, '(%N)'], 'decimal-ord': [D.LevelFormat.DECIMAL, '%N°'],
  'decimal-dash': [D.LevelFormat.DECIMAL, '%N -'], 'decimal-leading': [D.LevelFormat.DECIMAL_ZERO, '%N.'],
};
const ind = (level) => ({ paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } });
function numberingConfig() {
  const cycle = [D.LevelFormat.LOWER_LETTER, D.LevelFormat.LOWER_ROMAN, D.LevelFormat.DECIMAL, D.LevelFormat.LOWER_LETTER];
  const config = [];
  for (const [key, [fmt, tpl]] of Object.entries(ORD_FMT)) {
    config.push({
      reference: `ord-${key}`,
      levels: [0, 1, 2, 3, 4].map((level) => ({ level, format: level ? cycle[level - 1] : fmt, text: level ? `%${level + 1}.` : tpl.replace('%N', '%1'), alignment: D.AlignmentType.START, style: ind(level) })),
    });
  }
  for (const [key, ch] of BULLET_STYLES) {
    config.push({ reference: `bul-${key}`, levels: [0, 1, 2, 3, 4].map((level) => ({ level, format: D.LevelFormat.BULLET, text: ch, alignment: D.AlignmentType.START, style: ind(level) })) });
  }
  return config;
}

export async function exportDocx(json, { title, font, page = {} }) {
  const ctx = { listInstance: 0 };
  const children = await blocksToDocx(json.content, ctx);
  const fontName = fontById(font).docx || 'Calibri';
  const doc = new D.Document({
    title,
    creator: 'Seyes',
    styles: {
      default: { document: { run: { font: fontName, size: 24 } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { size: 36, bold: true, color: '1F4FD1' }, paragraph: { spacing: { before: 240, after: 120 } } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { size: 30, bold: true, color: 'C62E2E' }, paragraph: { spacing: { before: 200, after: 80 } } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', run: { size: 26, bold: true, color: '1E7A43' }, paragraph: { spacing: { before: 160, after: 60 } } },
      ],
    },
    numbering: { config: numberingConfig() },
    sections: [
      {
        properties: {
          page: {
            size: { width: Math.round(((page.w || 210) / 25.4) * 1440), height: Math.round(((page.h || 297) / 25.4) * 1440) },
            margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 },
          },
        },
        children: children.length ? children : [new D.Paragraph('')],
      },
    ],
  });
  return D.Packer.toArrayBuffer(doc);
}
