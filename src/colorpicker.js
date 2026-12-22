import { h } from './modal.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function hexToRgb(hex) {
  let x = String(hex || '').replace('#', '').trim();
  if (x.length === 3) x = x.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(x)) return null;
  return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16) };
}
export const rgbToHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
export function rgbToHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let hh = 0;
  if (d) {
    if (mx === r) hh = ((g - b) / d) % 6;
    else if (mx === g) hh = (b - r) / d + 2;
    else hh = (r - g) / d + 4;
    hh *= 60;
    if (hh < 0) hh += 360;
  }
  return { h: hh, s: mx ? d / mx : 0, v: mx };
}
export function hsvToRgb({ h: hh, s, v }) {
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

const RECENT_KEY = 'seyes:recent-colors';
const getRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter((c) => hexToRgb(c));
  } catch (_) {
    return [];
  }
};
const pushRecent = (hex) => {
  try {
    const l = [hex, ...getRecent().filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 14);
    localStorage.setItem(RECENT_KEY, JSON.stringify(l));
  } catch (_) {}
};

// Dernières couleurs utilisées, par usage (texte, surlignage, bordures) : les 6 plus récentes.
export const RECENT_COUNT = 6;
const recentKeyFor = (kind) => `seyes:recent-colors:${kind}`;
export function getRecentColors(kind) {
  try {
    return JSON.parse(localStorage.getItem(recentKeyFor(kind)) || '[]').filter((c) => typeof c === 'string' && hexToRgb(c)).slice(0, RECENT_COUNT);
  } catch (_) {
    return [];
  }
}
export function pushRecentColor(kind, hex) {
  if (!kind || typeof hex !== 'string' || !hexToRgb(hex)) return;
  try {
    const c = hex.toLowerCase();
    localStorage.setItem(recentKeyFor(kind), JSON.stringify([c, ...getRecentColors(kind).filter((x) => x.toLowerCase() !== c)].slice(0, RECENT_COUNT)));
  } catch (_) {}
}

const BASIC = ['#000000', '#434b5c', '#7a8496', '#b0b7c3', '#ffffff', '#d32f2f', '#e8710a', '#f5c518', '#2e7d32', '#0e8a8a', '#1a4fd6', '#7b3fc4', '#e91e8c', '#6d4c41'];





export function colorPickerPanel({ color = '#2f5bea', onChange = () => {}, onDone = () => {}, title = 'Couleur personnalisée' } = {}) {
  let hsv = rgbToHsv(hexToRgb(color) || { r: 47, g: 91, b: 234 });
  const W = 220;
  const Hh = 150;
  const canvas = h('canvas', { class: 'cp-sv', width: String(W * 2), height: String(Hh * 2) });
  canvas.style.width = `${W}px`;
  canvas.style.height = `${Hh}px`;
  const knob = h('div', { class: 'cp-knob' });
  const svWrap = h('div', { class: 'cp-svwrap' }, canvas, knob);
  const hue = h('input', { class: 'cp-hue', type: 'range', min: '0', max: '360', step: '1', value: String(Math.round(hsv.h)) });
  const hex = h('input', { class: 'input sm cp-hex', spellcheck: 'false', maxlength: '7' });
  const mkNum = (label) => h('input', { class: 'input sm cp-num', type: 'number', min: '0', max: '255', 'aria-label': label });
  const rIn = mkNum('R');
  const gIn = mkNum('G');
  const bIn = mkNum('B');
  const cur = h('div', { class: 'cp-cur' });
  const prev = h('div', { class: 'cp-prev', title: 'Couleur d\'origine' });
  prev.style.background = color;
  const swatchBox = h('div', { class: 'cp-swatches' });

  const ctx = canvas.getContext('2d');
  const drawSV = () => {
    const base = rgbToHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 }));
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const gw = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gw.addColorStop(0, '#fff');
    gw.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gw;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const gb = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gb.addColorStop(0, 'rgba(0,0,0,0)');
    gb.addColorStop(1, '#000');
    ctx.fillStyle = gb;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };
  const current = () => rgbToHex(hsvToRgb(hsv));
  const sync = (fromInput, silent = false) => {
    const c = current();
    const rgb = hsvToRgb(hsv);
    knob.style.left = `${hsv.s * W}px`;
    knob.style.top = `${(1 - hsv.v) * Hh}px`;
    knob.style.background = c;
    cur.style.background = c;
    hue.value = String(Math.round(hsv.h));
    if (fromInput !== 'hex') hex.value = c;
    if (fromInput !== 'rgb') {
      rIn.value = Math.round(rgb.r);
      gIn.value = Math.round(rgb.g);
      bIn.value = Math.round(rgb.b);
    }
    drawSV();
    if (!silent) onChange(c);
  };
  const dragSV = (e) => {
    const r = canvas.getBoundingClientRect();
    hsv.s = clamp((e.clientX - r.left) / r.width, 0, 1);
    hsv.v = 1 - clamp((e.clientY - r.top) / r.height, 0, 1);
    sync();
  };
  svWrap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    svWrap.setPointerCapture(e.pointerId);
    dragSV(e);
    const move = (ev) => dragSV(ev);
    const up = () => {
      svWrap.removeEventListener('pointermove', move);
      svWrap.removeEventListener('pointerup', up);
    };
    svWrap.addEventListener('pointermove', move);
    svWrap.addEventListener('pointerup', up);
  });
  hue.addEventListener('input', () => {
    hsv.h = +hue.value;
    sync();
  });
  hex.addEventListener('input', () => {
    let v = hex.value.trim();
    if (!v.startsWith('#')) v = '#' + v;
    const rgb = hexToRgb(v);
    if (rgb) {
      const nh = rgbToHsv(rgb);
      hsv = { h: nh.s === 0 ? hsv.h : nh.h, s: nh.s, v: nh.v };
      sync('hex');
    }
  });
  [rIn, gIn, bIn].forEach((i) =>
    i.addEventListener('input', () => {
      const nh = rgbToHsv({ r: clamp(+rIn.value || 0, 0, 255), g: clamp(+gIn.value || 0, 0, 255), b: clamp(+bIn.value || 0, 0, 255) });
      hsv = { h: nh.s === 0 ? hsv.h : nh.h, s: nh.s, v: nh.v };
      sync('rgb');
    })
  );

  const setHex = (c) => {
    const rgb = hexToRgb(c);
    if (!rgb) return;
    const nh = rgbToHsv(rgb);
    hsv = { h: nh.s === 0 ? hsv.h : nh.h, s: nh.s, v: nh.v };
    sync();
  };
  const recentBox = h('div', { class: 'cp-recent' });
  const recentList = getRecent().slice(0, 6);
  if (recentList.length) recentBox.append(h('div', { class: 'pop-sub' }, 'Récentes'), h('div', { class: 'swatches tight cp-row' }, ...recentList.map((c) => {
    const sw = h('button', { class: 'swatch mini', type: 'button', title: c });
    sw.style.background = c;
    sw.onclick = () => setHex(c);
    sw.ondblclick = () => (pushRecent(c), onDone(c));
    return sw;
  })));
  const renderSwatches = () => {
    swatchBox.replaceChildren();
    const row = (label, list) => {
      if (!list.length) return;
      swatchBox.append(h('div', { class: 'pop-sub' }, label));
      const g = h('div', { class: 'swatches tight cp-row' });
      for (const c of list) {
        const sw = h('button', { class: 'swatch mini', type: 'button', title: c });
        sw.style.background = c;
        sw.onclick = () => setHex(c);
        sw.ondblclick = () => (pushRecent(c), onDone(c));
        g.append(sw);
      }
      swatchBox.append(g);
    };
    row('Rapides', BASIC);
  };

  const eye = window.EyeDropper
    ? h('button', { class: 'top-btn sm', type: 'button', title: 'Pipette : prendre une couleur à l\'écran', onclick: async () => {
        try {
          const r = await new window.EyeDropper().open();
          setHex(r.sRGBHex);
        } catch (_) {}
      } }, '💧 Pipette')
    : null;
  const ok = h('button', { class: 'top-btn sm primary', type: 'button', onclick: () => {
    const c = current();
    pushRecent(c);
    onDone(c);
  } }, 'OK');

  const el = h(
    'div',
    { class: 'cp' },
    h('div', { class: 'pop-title' }, title),
    svWrap,
    hue,
    h('div', { class: 'cp-fields' }, h('div', { class: 'cp-compare' }, prev, cur), hex, rIn, gIn, bIn),
    h('div', { class: 'cp-lab' }, h('span', {}, 'Hex'), h('span', {}, 'R'), h('span', {}, 'V'), h('span', {}, 'B')),
    swatchBox,
    h('div', { class: 'cp-actions' }, eye, h('div', { class: 'spacer' }), ok),
    recentBox
  );
  renderSwatches();
  sync(undefined, true);
  return el;
}


export function colorField(value, onChange, { title = 'Choisir une couleur', recent = '' } = {}) {
  const btn = h('button', { class: 'color-field', type: 'button', title });
  btn.style.setProperty('--c', value);
  btn.append(h('span', { class: 'cf-dot' }), h('span', { class: 'cf-hex' }, value));
  const set = (c) => {
    btn.style.setProperty('--c', c);
    btn.querySelector('.cf-hex').textContent = c;
  };
  btn.setValue = set;
  btn.addEventListener('click', () => {
    const pop = h('div', { class: 'popover cp-pop' });
    const panel = colorPickerPanel({
      color: btn.querySelector('.cf-hex').textContent,
      onChange: (c) => (set(c), (chosen = c), onChange(c)),
      onDone: () => close(),
    });
    let chosen = null;
    const rec = recent ? getRecentColors(recent) : [];
    if (rec.length) {
      const row = h('div', { class: 'cp-recent' }, h('div', { class: 'pop-sub' }, 'Dernières couleurs utilisées'), h('div', { class: 'swatches' }, ...rec.map((c) => {
        const sw = h('div', { class: 'swatch', title: c });
        sw.style.background = c;
        sw.addEventListener('mousedown', (e) => e.preventDefault());
        sw.onclick = () => {
          set(c);
          onChange(c);
          chosen = c;
          close();
        };
        return sw;
      })));
      pop.append(row);
    }
    pop.append(panel);
    document.body.append(pop);
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    pop.style.left = `${clamp(r.left, 8, innerWidth - w - 8)}px`;
    let top = r.bottom + 6;
    if (top + pop.offsetHeight > innerHeight - 8) top = Math.max(8, r.top - pop.offsetHeight - 6);
    pop.style.top = `${top}px`;
    const off = (e) => {
      if (!pop.contains(e.target)) close();
    };
    const key = (e) => e.key === 'Escape' && close();
    function close() {
      if (recent && chosen) pushRecentColor(recent, chosen);
      pop.remove();
      document.removeEventListener('mousedown', off, true);
      document.removeEventListener('keydown', key, true);
    }
    setTimeout(() => {
      document.addEventListener('mousedown', off, true);
      document.addEventListener('keydown', key, true);
    });
  });
  return btn;
}
