const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export interface PosterOptions {
  eyebrow: string;
  title: string;
  meta: string;
  accent: string;
  secondary: string;
}

/**
 * Generates a small, self-contained demo poster as an SVG so the seeded
 * calendar works offline and matches the TUI palette.
 */
export const posterSvg = ({ eyebrow, title, meta, accent, secondary }: PosterOptions): Buffer => {
  const lines = title.split('\n');
  const titleMarkup = lines
    .map(
      (line, index) =>
        `<text x="80" y="${300 + index * 86}" font-family="monospace" font-size="72" font-weight="700" fill="#E4ECEB" letter-spacing="2">${escapeXml(line)}</text>`,
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <rect width="1080" height="1350" fill="#121A19"/>
  <rect x="32" y="32" width="1016" height="1286" fill="none" stroke="${accent}" stroke-width="2"/>
  <rect x="48" y="48" width="984" height="1254" fill="none" stroke="${accent}" stroke-width="1" opacity="0.35"/>
  <g opacity="0.5">
    <path d="M80 200 H1000" stroke="${accent}" stroke-width="1"/>
    <path d="M80 210 H1000" stroke="${secondary}" stroke-width="1" opacity="0.5"/>
  </g>
  <text x="80" y="160" font-family="monospace" font-size="24" letter-spacing="8" fill="${accent}">${escapeXml(eyebrow)}</text>
  <text x="1000" y="160" font-family="monospace" font-size="20" text-anchor="end" letter-spacing="4" fill="#E4ECEB" opacity="0.7">${escapeXml(meta)}</text>
  ${titleMarkup}
  <circle cx="900" cy="1080" r="140" fill="none" stroke="${accent}" stroke-width="1" opacity="0.6"/>
  <circle cx="900" cy="1080" r="110" fill="none" stroke="${secondary}" stroke-width="1" opacity="0.5"/>
  <path d="M760 1080 H1040 M900 940 V1220" stroke="${accent}" stroke-width="1" opacity="0.4"/>
  <text x="80" y="1230" font-family="monospace" font-size="22" letter-spacing="6" fill="#D9B48B">THE PLANNER / NORTHLIGHT</text>
  <text x="80" y="1266" font-family="monospace" font-size="18" letter-spacing="3" fill="#E4ECEB" opacity="0.55">1080 x 1350 · DIGITAL POSTER</text>
  <rect x="80" y="1170" width="64" height="4" fill="${secondary}"/>
</svg>`;

  return Buffer.from(svg, 'utf8');
};
