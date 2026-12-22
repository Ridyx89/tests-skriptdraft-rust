import katex from 'katex';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import { marked } from 'marked';
import { BULLET_STYLES, ORDERED_STYLES } from './extensions.js';


export async function exportDocx(json, opts) {
  const m = await import('./io-docx.js');
  return m.exportDocx(json, opts);
}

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
  td.addRule('taskLabel', { filter: (n) => n.nodeName === 'LABEL' && n.parentNode?.getAttribute?.('data-type') === 'taskItem', replacement: () => '' });
  return td.turndown(html).replace(/\n{3,}/g, '\n\n') + '\n';
}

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
  const mod = await import('mammoth/mammoth.browser.js');
  const mammoth = mod.default || mod;
  const res = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh", 'highlight => mark'],
    }
  );
  return res.value;
}

const roman = (n) => {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let r = '';
  for (const [v, c] of t) while (n >= v) ((r += c), (n -= v));
  return r;
};
function marker(style, i, start) {
  const n = i + (start || 1);
  const al = (k) => String.fromCharCode(96 + (((k - 1) % 26) + 1));
  switch (style) {
    case 'decimal-paren': return `${n})`;
    case 'upper-roman-dot': return `${roman(n)}.`;
    case 'upper-roman-paren': return `${roman(n)})`;
    case 'lower-roman-dot': return `${roman(n).toLowerCase()}.`;
    case 'lower-roman-paren': return `${roman(n).toLowerCase()})`;
    case 'lower-alpha-dot': return `${al(n)}.`;
    case 'lower-alpha-paren': return `${al(n)})`;
    case 'upper-alpha-dot': return `${al(n).toUpperCase()}.`;
    case 'upper-alpha-paren': return `${al(n).toUpperCase()})`;
    case 'decimal-both': return `(${n})`;
    case 'decimal-ord': return `${n}°`;
    case 'decimal-dash': return `${n} -`;
    case 'decimal-leading': return `${String(n).padStart(2, '0')}.`;
    default: return `${n}.`;
  }
}
function inlineText(nodes = []) {
  return nodes.map((n) => (n.type === 'text' ? n.text : n.type === 'hardBreak' ? '\n' : n.type === 'inlineMath' ? `$${n.attrs.latex}$` : '')).join('');
}
function blockText(nodes = [], depth = 0, out = []) {
  const pad = '    '.repeat(depth);
  for (const n of nodes) {
    switch (n.type) {
      case 'heading': {
        const t = inlineText(n.content);
        out.push(n.attrs.level === 1 ? `${t.toUpperCase()}\n${'='.repeat(Math.max(3, t.length))}` : n.attrs.level === 2 ? `${t}\n${'-'.repeat(Math.max(3, t.length))}` : t);
        break;
      }
      case 'paragraph':
        out.push(pad + '    '.repeat(n.attrs?.indent || 0) + inlineText(n.content));
        break;
      case 'bulletList':
      case 'orderedList':
      case 'taskList': {
        const lines = [];
        (n.content || []).forEach((item, i) => {
          const m = n.type === 'bulletList' ? (n.attrs?.bulletChar || (BULLET_STYLES.find((b) => b[0] === n.attrs?.listStyle) || [0, '-'])[1]) : n.type === 'taskList' ? (item.attrs?.checked ? '[x]' : '[ ]') : marker(n.attrs?.listStyle, i, n.attrs?.start);
          const kids = [];
          blockText(item.content, depth + 1, kids);
          kids[0] = `${pad}${m} ${(kids[0] || '').trimStart()}`;
          lines.push(kids.join('\n'));
        });
        out.push(lines.join('\n'));
        break;
      }
      case 'table':
        out.push((n.content || []).map((r) => (r.content || []).map((c) => inlineText(c.content?.[0]?.content)).join('\t')).join('\n'));
        break;
      case 'codeBlock':
        out.push((n.content || []).map((c) => c.text).join(''));
        break;
      case 'blockMath':
        out.push(`$$ ${n.attrs.latex} $$`);
        break;
      case 'horizontalRule':
        out.push('-'.repeat(40));
        break;
      case 'pageBreak':
        out.push('\f');
        break;
      case 'drawing':
        out.push('[dessin]');
        break;
      case 'image':
        out.push('[image]');
        break;
      default:
        if (n.content) blockText(n.content, depth, out);
    }
  }
  return out;
}
export function exportText(json, title = '') {
  return blockText(json.content).join('\n\n').replace(/\n{4,}/g, '\n\n\n') + '\n';
}

export function textToHtml(text) {
  const src = String(text || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const blocks = src.split(/\n\s*\n/).map((b) => b.replace(/\s+$/, '')).filter((b) => b.trim());
  return blocks
    .map((b) => {
      const lines = b.split('\n');
      const avg = lines.reduce((n, l) => n + l.length, 0) / lines.length;
      const hardWrapped = lines.length > 1 && avg > 55 && Math.max(...lines.map((l) => l.length)) <= 110;
      const inner = hardWrapped ? escapeHtml(lines.map((l) => l.trim()).join(' ')) : lines.map((l) => escapeHtml(l)).join('<br>');
      return `<p>${inner}</p>`;
    })
    .join('') || '<p></p>';
}

export function renderMarkdownSafe(md) {
  const dom = new DOMParser().parseFromString(`<body>${markdownToHtml(md)}</body>`, 'text/html');
  dom.querySelectorAll('script,style,iframe,object,embed,link,meta,form,input,button').forEach((n) => n.remove());
  dom.body.querySelectorAll('*').forEach((el) => {
    for (const at of [...el.attributes]) {
      if (/^on/i.test(at.name) || (['href', 'src'].includes(at.name) && /^\s*javascript:/i.test(at.value))) el.removeAttribute(at.name);
    }
    if (el.tagName === 'A') {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    }
  });
  dom.body.querySelectorAll('[data-type="inline-math"],[data-type="block-math"]').forEach((el) => {
    try {
      el.innerHTML = katex.renderToString(el.getAttribute('data-latex') || '', { displayMode: el.dataset.type === 'block-math', throwOnError: false, strict: false });
    } catch (_) {
      el.textContent = el.getAttribute('data-latex') || '';
    }
  });
  return dom.body.innerHTML;
}
