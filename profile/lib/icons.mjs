import * as simpleIcons from 'simple-icons';

/**
 * Simple crisp 24x24 stroke/line icons for technologies & links not present
 * in simple-icons (e.g. SQL, AWS, dbt, LinkedIn, Email) or as fallback.
 */
const CUSTOM_LINE_ICONS = {
  // Stacked database cylinder for SQL
  sql: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/>
      <path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13"/>
      <path d="M4.5 10c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>
      <path d="M4.5 14.5c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>
    </g>
  `,
  // Cloud + upward smile arrow for AWS
  aws: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6.5 14.5h11a3.5 3.5 0 0 0 .7-6.93A5 5 0 0 0 8.5 6.8a3.8 3.8 0 0 0-2 7.7Z"/>
      <path d="M4.5 18.2c3.8 2.1 10.6 2.1 14.6-.3"/>
      <path d="M17.2 17.2l2.2.5-.8 2.1"/>
    </g>
  `,
  // Interlocking geometric dbt bowtie/node mark
  dbt: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.5 5.5 10 12 4.5 18.5a1.6 1.6 0 0 0 1.2 2.5h.5L12 14.8 17.8 21h.5a1.6 1.6 0 0 0 1.2-2.5L14 12l5.5-6.5A1.6 1.6 0 0 0 18.3 3h-.5L12 9.2 6.2 3h-.5a1.6 1.6 0 0 0-1.2 2.5Z"/>
      <circle cx="12" cy="12" r="1.4" fill="${color}" stroke="none"/>
    </g>
  `,
  // Clean geometric LinkedIn mark
  linkedin: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3.5"/>
      <circle cx="8" cy="8.2" r="0.9" fill="${color}" stroke="none"/>
      <line x1="8" y1="11.2" x2="8" y2="16.8"/>
      <path d="M12 16.8v-5.6m0 2c.5-1.3 1.6-2 2.9-2 1.7 0 2.6 1.1 2.6 3v2.6"/>
    </g>
  `,
  // Clean envelope line icon for Email
  email: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.8" y="5" width="18.4" height="14" rx="2.5"/>
      <path d="M3.5 6.2 12 12.8l8.5-6.6"/>
    </g>
  `,
  // Generic square-terminal fallback
  fallback: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2.5"/>
      <path d="M7.5 9.5 10.5 12l-3 2.5"/>
      <line x1="12.5" y1="14.5" x2="16.5" y2="14.5"/>
    </g>
  `,
};

function findSimpleIcon(slug) {
  if (!slug) return null;
  const clean = String(slug).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean) return null;
  const exportName = 'si' + clean.charAt(0).toUpperCase() + clean.slice(1);
  return simpleIcons[exportName] || null;
}

/**
 * Renders a 24x24 icon positioned at (x, y) scaled to `size` px.
 */
export function renderIcon(iconKey, { x = 0, y = 0, size = 24, color = 'currentColor' }) {
  const key = String(iconKey || '').toLowerCase().trim();
  const scale = size / 24;
  const transform = `translate(${x}, ${y}) scale(${scale.toFixed(4)})`;

  // Prefer custom line icon for email so it matches the geometric aesthetic; otherwise check simple-icons first
  if (key === 'email') {
    return `<g transform="${transform}">${CUSTOM_LINE_ICONS.email(color)}</g>`;
  }

  const si = findSimpleIcon(key);
  if (si && si.path) {
    return `<g transform="${transform}"><path d="${si.path}" fill="${color}"/></g>`;
  }

  const custom = CUSTOM_LINE_ICONS[key] || CUSTOM_LINE_ICONS.fallback;
  return `<g transform="${transform}">${custom(color)}</g>`;
}
