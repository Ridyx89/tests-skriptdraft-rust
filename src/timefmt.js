// Durées lisibles : « 42 s », « 7 min 05 s », « 1 h 20 min 05 s » (heures au-delà de 60 min, secondes toujours affichées).
export function fmtDuration(totalSeconds) {
  const t = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const p = (n) => String(n).padStart(2, '0');
  if (h > 0) return `${h} h ${p(m)} min ${p(s)} s`;
  if (m > 0) return `${m} min ${p(s)} s`;
  return `${s} s`;
}
/** Temps de lecture estimé (200 mots / minute) en secondes. */
export const readSeconds = (words) => (words / 200) * 60;
