/** App-ikon som SVG: mørk baggrund med en pulslinje i løb/cykel/svøm-farverne. Holdes inden for maskable-sikkerhedszonen (80 %). */
export function iconSvg({ rounded = false }: { rounded?: boolean } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#22313b"/>
      <stop offset="1" stop-color="#0d151b"/>
    </linearGradient>
    <linearGradient id="line" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#4f9bf0"/>
      <stop offset="0.5" stop-color="#f47230"/>
      <stop offset="1" stop-color="#1fd1a8"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.45" r="0.55">
      <stop offset="0" stop-color="#4f9bf0" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#4f9bf0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#bg)"/>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#glow)"/>
  <path d="M96 276 H176 L208 196 L254 352 L300 150 L334 276 H416" fill="none" stroke="url(#line)" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="416" cy="276" r="20" fill="#1fd1a8"/>
</svg>`;
}

export const iconDataUri = (rounded = false) => `data:image/svg+xml;base64,${Buffer.from(iconSvg({ rounded })).toString("base64")}`;
