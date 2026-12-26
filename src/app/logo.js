export const LOGO_SVG = `<svg xmlns="http://w3.org" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="skript-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7c3aed" />
      <stop offset="55%" stop-color="#a855f7" />
      <stop offset="100%" stop-color="#ec4899" />
    </linearGradient>
    <linearGradient id="glass-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.0" />
    </linearGradient>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#skript-bg)" />
  <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#glass-sheen)" />
  <rect x="26" y="26" width="460" height="460" rx="110" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="4" />
  <rect x="128" y="108" width="236" height="296" rx="34" fill="#ffffff" />
  <line x1="176" y1="126" x2="176" y2="386" stroke="#ec4899" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round" />
  <rect x="198" y="164" width="126" height="16" rx="8" fill="#7c3aed" fill-opacity="0.85" />
  <rect x="198" y="206" width="110" height="14" rx="7" fill="#94a3b8" fill-opacity="0.55" />
  <rect x="198" y="244" width="124" height="14" rx="7" fill="#94a3b8" fill-opacity="0.55" />
  <rect x="198" y="282" width="76" height="14" rx="7" fill="#94a3b8" fill-opacity="0.55" />
  <g transform="translate(332, 312) rotate(38)">
    <rect x="-18" y="-76" width="36" height="112" rx="12" fill="#1e1b4b" stroke="#ffffff" stroke-width="6" />
    <rect x="-15" y="12" width="30" height="10" fill="#ec4899" />
    <polygon points="-16,36 16,36 0,68" fill="#ffffff" stroke="#1e1b4b" stroke-width="5" stroke-linejoin="round" />
  </g>
</svg>`;

export const logoUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LOGO_SVG);
