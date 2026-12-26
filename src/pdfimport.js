let pdfjsPromise = null;

async function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import('pdfjs-dist');
      const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const BULLET = /^[•◦▪▫●○■□‣⁃·–—-]\s+/;

const NUMBERED = /^(?:(?:\d{1,3}|[IVXivx]{1,5})[.)]\s+|[a-zA-Z]\)\s+|[a-z]\.\s+(?![A-ZÀ-Ý]))/;

function pageLines(items) {
  const parts = items
    .filter((it) => it.str !== undefined && (it.str.trim() || it.hasEOL))
    .map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], size: Math.hypot(it.transform[0], it.transform[1]) || it.height || 10, w: it.width || 0 }))
    .filter((p) => p.s.trim());
  parts.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const p of parts) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - p.y) <= Math.max(2, Math.min(last.size, p.size) * 0.45)) {
      last.parts.push(p);
      last.size = Math.max(last.size, p.size);
    } else lines.push({ y: p.y, size: p.size, parts: [p] });
  }
  for (const l of lines) {
    l.parts.sort((a, b) => a.x - b.x);
    let text = '';
    let prevEnd = null;
    for (const p of l.parts) {
      if (prevEnd !== null && p.x - prevEnd > p.size * 0.18 && !text.endsWith(' ') && !p.s.startsWith(' ')) text += ' ';
      text += p.s;
      prevEnd = p.x + p.w;
    }
    l.text = text.replace(/\s+/g, ' ').trim();
    l.x = l.parts[0].x;
  }
  return lines.filter((l) => l.text);
}

export async function pdfToHtml(arrayBuffer, onProgress) {
  const pdfjs = await getPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer.slice(0)) }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const vp = page.getViewport({ scale: 1 });
    const lines = pageLines(tc.items);
    for (const l of lines) l.rel = l.y / vp.height;
    pages.push(lines);
    onProgress && onProgress(i, doc.numPages);
  }
  const all = pages.flat();
  if (!all.length) throw new Error('Ce PDF ne contient pas de texte sélectionnable (document scanné ?). Impossible de l\'importer.');

  if (pages.length >= 3) {
    const norm = (t) => t.replace(/\d+/g, '#').toLowerCase();
    const count = new Map();
    for (const lines of pages) {
      const seen = new Set();
      for (const l of lines) if (l.rel > 0.92 || l.rel < 0.08) seen.add(norm(l.text));
      seen.forEach((k) => count.set(k, (count.get(k) || 0) + 1));
    }
    for (const lines of pages) {
      for (let i = lines.length - 1; i >= 0; i--) {
        const l = lines[i];
        if ((l.rel > 0.92 || l.rel < 0.08) && (count.get(norm(l.text)) || 0) >= Math.max(3, pages.length * 0.5)) lines.splice(i, 1);
      }
    }
  }

  const freq = new Map();
  for (const l of pages.flat()) freq.set(Math.round(l.size * 2) / 2, (freq.get(Math.round(l.size * 2) / 2) || 0) + l.text.length);
  const body = [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0] || 11;

  const out = [];
  let para = null;
  let list = null;
  const flushPara = () => {
    if (para) out.push(`<p>${esc(para.text)}</p>`);
    para = null;
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((t) => `<li><p>${esc(t)}</p></li>`).join('')}</${list.tag}>`);
    list = null;
  };

  for (const lines of pages) {
    let prev = null;
    for (const l of lines) {
      const ratio = l.size / body;
      const gap = prev ? prev.y - l.y : 0;
      const sameBlock = prev && gap > 0 && gap < Math.max(prev.size, l.size) * 1.75 && Math.abs(prev.size - l.size) < body * 0.15;
      prev = l;
      if (ratio >= 1.18 && l.text.length < 140) {
        flushPara();
        flushList();
        const level = ratio >= 1.7 ? 1 : ratio >= 1.35 ? 2 : 3;
        const last = out[out.length - 1];
        
        if (last && last.startsWith(`<h${level}>`) && sameBlock) out[out.length - 1] = last.replace('</h' + level + '>', ` ${esc(l.text)}</h${level}>`);
        else out.push(`<h${level}>${esc(l.text)}</h${level}>`);
        continue;
      }
      const isBullet = BULLET.test(l.text);
      const isNum = NUMBERED.test(l.text);
      if (isBullet || isNum) {
        flushPara();
        const tag = isNum && !isBullet ? 'ol' : 'ul';
        if (!list || list.tag !== tag) {
          flushList();
          list = { tag, items: [] };
        }
        list.items.push(l.text.replace(isBullet ? BULLET : NUMBERED, ''));
        continue;
      }
      if (list && sameBlock && l.x > 0 && list.items.length) {
        list.items[list.items.length - 1] += ' ' + l.text;
        continue;
      }
      flushList();
      if (para && sameBlock) {
        para.text = /[A-Za-zÀ-ÿ]-$/.test(para.text) ? para.text.slice(0, -1) + l.text : para.text + ' ' + l.text;
      } else {
        flushPara();
        para = { text: l.text };
      }
    }
    if (para && /[.!?:…»)]$/.test(para.text)) flushPara();
  }
  flushPara();
  flushList();
  try {
    await doc.destroy();
  } catch (_) {}
  return out.join('');
}
