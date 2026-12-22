// Fenêtre de sélection de zone : tout passe par le pont exposé par capture-preload.cjs.
const shot = document.getElementById('shot');
const sel = document.getElementById('sel');
const size = document.getElementById('size');
const hint = document.getElementById('hint');
const veil = document.getElementById('veil');
let start = null;
let rect = null;

window.skriptCapture.onImage(({ dataUrl }) => {
  shot.src = dataUrl;
});

const norm = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

function paint() {
  if (!rect) return;
  Object.assign(sel.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
  sel.classList.add('on');
  size.style.display = 'block';
  size.textContent = `${Math.round(rect.w)} × ${Math.round(rect.h)}`;
  size.style.left = `${Math.min(rect.x, window.innerWidth - 110)}px`;
  size.style.top = `${Math.max(4, rect.y - 28)}px`;
}

window.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  start = { x: e.clientX, y: e.clientY };
  rect = { x: start.x, y: start.y, w: 0, h: 0 };
  hint.style.opacity = '0';
  veil.style.display = 'none';
});
window.addEventListener('mousemove', (e) => {
  if (!start) return;
  rect = norm(start, { x: e.clientX, y: e.clientY });
  paint();
});
window.addEventListener('mouseup', (e) => {
  if (!start) return;
  rect = norm(start, { x: e.clientX, y: e.clientY });
  start = null;
  window.skriptCapture.done(rect.w > 3 && rect.h > 3 ? rect : null);
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.skriptCapture.done(null);
});
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  window.skriptCapture.done(null);
});
