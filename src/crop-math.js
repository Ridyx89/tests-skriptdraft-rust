// Calculs du rognage des dessins et des formes.

/** « x,y,l,h » → { x, y, w, h }, ou null si rien n'est rogné. */
export function parseCrop(value) {
  const [x, y, w, h] = String(value || '').split(',').map(Number);
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0 || x < 0 || y < 0 || x + w > 1.001 || y + h > 1.001) return null;
  return { x, y, w, h };
}

/** Nouveau cadre, tracé sur la partie déjà visible. */
export function composeCrop(value, frame) {
  const c = parseCrop(value) || { x: 0, y: 0, w: 1, h: 1 };
  return [c.x + frame.x * c.w, c.y + frame.y * c.h, c.w * frame.w, c.h * frame.h].map((v) => +v.toFixed(5)).join(',');
}

/** Attributs d'une forme avec la taille de la forme entière (w et h sont ceux de la partie visible). */
export function fullSize(attrs) {
  const c = parseCrop(attrs.crop);
  return c && attrs.w && attrs.h ? { ...attrs, w: attrs.w / c.w, h: attrs.h / c.h } : attrs;
}
