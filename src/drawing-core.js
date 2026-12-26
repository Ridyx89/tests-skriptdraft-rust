export function sanitizeSvg(src) {
  if (!src) return '';
  try {
    const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return '';
    svg.querySelectorAll('script,foreignObject,iframe,object,embed,image,use,animate,animateTransform,animateMotion,set').forEach((n) => n.remove());
    
    const extUrl = (str) => [...String(str).matchAll(/url\(\s*(['"]?)\s*([^)'"]*)/gi)].some((m) => !m[2].startsWith('#'));
    svg.querySelectorAll('style').forEach((n) => {
      if (extUrl(n.textContent) || /@import/i.test(n.textContent)) n.remove();
    });
    svg.querySelectorAll('*').forEach((n) => {
      for (const a of [...n.attributes]) {
        const v = a.value.toLowerCase();
        if (a.name.toLowerCase().startsWith('on') || v.includes('javascript:') || (a.name.includes('href') && !v.startsWith('#')) || extUrl(a.value) || /@import/i.test(a.value)) n.removeAttribute(a.name);
      }
    });
    return new XMLSerializer().serializeToString(svg);
  } catch (_) {
    return '';
  }
}

export function svgToPng(svgText, w, h, scale = 2) {
  return new Promise((resolve) => {
    const img = new window.Image();
    
    let markup = sanitizeSvg(svgText);
    try {
      const d = new DOMParser().parseFromString(markup, 'image/svg+xml');
      d.documentElement.setAttribute('width', String(w));
      d.documentElement.setAttribute('height', String(h));
      markup = new XMLSerializer().serializeToString(d.documentElement);
    } catch (_) {}
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = w * scale;
      c.height = h * scale;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(async (b) => resolve(b ? new Uint8Array(await b.arrayBuffer()) : null), 'image/png');
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
