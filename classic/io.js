// Import / export : Word (.docx) et Markdown (.md)
import katex from 'katex';
import { mml2omml } from 'mathml2omml';
import * as D from 'docx';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import { marked } from 'marked';
import mammoth from 'mammoth/mammoth.browser.js';

// ======================= EXPORT WORD =======================
const FONT_FOR_DOCX = { inter: 'Calibri', kalam: 'Segoe Print', lora: 'Georgia', mono: 'Consolas' };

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
      for (const m of n.marks || []) {
        if (m.type === 'bold') o.bold = true;
        if (m.type === 'italic') o.italics = true;
        if (m.type === 'underline') o.underline = {};
        if (m.type === 'strike') o.strike = true;
        if (m.type === 'subscript') o.subScript = true;
        if (m.type === 'superscript') o.superScript = true;
        if (m.type === 'code') o.font = 'Consolas';
        if (m.type === 'textStyle' && m.attrs?.color) o.color = hex(m.attrs.color);
        if (m.type === 'highlight') o.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: hex(m.attrs?.color) || 'FFF27A' };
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
        if (list) {
          if (list.kind === 'bullet') p.bullet = { level: list.level };
          else if (list.kind === 'ordered') p.numbering = { reference: 'seyes-ordered', level: list.level, instance: list.instance };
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
              out.push(...(await blocksToDocx([child], ctx, { kind, level, instance, checked: item.attrs?.checked })));
              first = false;
            } else if (LIST_NODE.has(child.type)) {
              out.push(...(await blocksToDocx([child], ctx, { kind, level, instance })));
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
        out.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.ImageRun({ type: img.type, data: img.bytes, transformation: { width: Math.round(w), height: Math.round(h) } })] }));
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
                shading: c.type === 'tableHeader' ? { type: D.ShadingType.CLEAR, color: 'auto', fill: 'EEF1F6' } : undefined,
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

export async function exportDocx(json, { title, font }) {
  const ctx = { listInstance: 0 };
  const children = await blocksToDocx(json.content, ctx);
  const fontName = FONT_FOR_DOCX[font] || 'Calibri';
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
    numbering: {
      config: [
        {
          reference: 'seyes-ordered',
          levels: [0, 1, 2, 3, 4].map((level) => ({
            level,
            format: [D.LevelFormat.DECIMAL, D.LevelFormat.LOWER_LETTER, D.LevelFormat.LOWER_ROMAN, D.LevelFormat.DECIMAL, D.LevelFormat.LOWER_LETTER][level],
            text: `%${level + 1}.`,
            alignment: D.AlignmentType.START,
            style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
          })),
        },
      ],
    },
    sections: [
      {
        properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        children: children.length ? children : [new D.Paragraph('')],
      },
    ],
  });
  return D.Packer.toArrayBuffer(doc);
}

// ======================= EXPORT MARKDOWN =======================
export function exportMarkdown(html) {
  const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '*', hr: '---' });
  td.use(gfm);
  td.addRule('inlineMath', {
    filter: (n) => n.nodeName === 'SPAN' && n.getAttribute('data-type') === 'inline-math',
    replacement: (_c, n) => `$${n.getAttribute('data-latex')}$`,
  });
  td.addRule('blockMath', {
    filter: (n) => n.nodeName === 'DIV' && n.getAttribute('data-type') === 'block-math',
    replacement: (_c, n) => `\n\n$$\n${n.getAttribute('data-latex')}\n$$\n\n`,
  });
  td.addRule('mark', { filter: ['mark'], replacement: (c) => (c.trim() ? `==${c}==` : c) });
  td.addRule('underline', { filter: ['u'], replacement: (c) => `<u>${c}</u>` });
  td.addRule('sub', { filter: ['sub'], replacement: (c) => `<sub>${c}</sub>` });
  td.addRule('sup', { filter: ['sup'], replacement: (c) => `<sup>${c}</sup>` });
  td.addRule('taskItem', {
    filter: (n) => n.nodeName === 'LI' && n.getAttribute('data-type') === 'taskItem',
    replacement: (content, n) => {
      const checked = n.getAttribute('data-checked') === 'true';
      const text = content.replace(/^\n+/, '').replace(/\n+$/, '').replace(/\n/gm, '\n  ');
      return `- [${checked ? 'x' : ' '}] ${text}\n`;
    },
  });
  // les cases à cocher ne doivent pas apparaître en double
  td.addRule('taskLabel', { filter: (n) => n.nodeName === 'LABEL' && n.parentNode?.getAttribute?.('data-type') === 'taskItem', replacement: () => '' });
  return td.turndown(html).replace(/\n{3,}/g, '\n\n') + '\n';
}

// ======================= IMPORT =======================
function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function markdownToHtml(md) {
  const blocks = [];
  const inlines = [];
  let src = md.replace(/\r\n/g, '\n');
  src = src.replace(/\$\$([\s\S]+?)\$\$/g, (_m, l) => {
    blocks.push(l.trim());
    return `\n\nSEYESMATHBLOCK${blocks.length - 1}END\n\n`;
  });
  src = src.replace(/(^|[^\\$])\$([^$\n]+?)\$/g, (_m, pre, l) => {
    inlines.push(l);
    return `${pre}SEYESMATHINLINE${inlines.length - 1}END`;
  });
  src = src.replace(/==([^=\n]+)==/g, '<mark>$1</mark>');
  let html = marked.parse(src, { gfm: true, breaks: false });
  html = html.replace(/<p>SEYESMATHBLOCK(\d+)END<\/p>/g, (_m, i) => `<div data-type="block-math" data-latex="${escapeHtml(blocks[+i])}"></div>`);
  html = html.replace(/SEYESMATHBLOCK(\d+)END/g, (_m, i) => `<div data-type="block-math" data-latex="${escapeHtml(blocks[+i])}"></div>`);
  html = html.replace(/SEYESMATHINLINE(\d+)END/g, (_m, i) => `<span data-type="inline-math" data-latex="${escapeHtml(inlines[+i])}"></span>`);

  // listes de tâches GFM -> format TipTap
  const dom = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  dom.querySelectorAll('ul').forEach((ul) => {
    const items = [...ul.children].filter((li) => li.tagName === 'LI');
    if (!items.length || !items.every((li) => li.querySelector(':scope > input[type=checkbox], :scope > p > input[type=checkbox]'))) return;
    ul.setAttribute('data-type', 'taskList');
    items.forEach((li) => {
      const cb = li.querySelector('input[type=checkbox]');
      li.setAttribute('data-type', 'taskItem');
      li.setAttribute('data-checked', cb.checked || cb.hasAttribute('checked') ? 'true' : 'false');
      cb.remove();
    });
  });
  return dom.body.innerHTML;
}

export async function docxToHtml(arrayBuffer) {
  const res = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh", 'highlight => mark'],
    }
  );
  return res.value;
}

