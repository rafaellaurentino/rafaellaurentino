import { createHash } from 'node:crypto';

export function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(text) {
  return createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(str) {
  const hex = createHash('sha1').update(String(str)).digest('hex').slice(0, 8);
  return parseInt(hex, 16) >>> 0;
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function rgbToHex([r, g, b]) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex([
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]);
}

/**
 * Builds 7 accent shades ordered from DARKEST (index 0) to LIGHTEST (index 6)
 * or LIGHTEST (index 0) to DARKEST (index 6), derived directly from the
 * theme's 5 square colors so changing the theme palette updates the portrait too.
 *
 * Returns shades ordered from LOWEST intensity (closest to card bg) -> HIGHEST intensity
 * for `light` (light->dark) and `dark` (dark->light), so flipping the luminance index
 * between modes always renders natural facial lighting (never a negative).
 */
export function buildPortraitShades(theme, mode) {
  const [, s1, s2, s3, s4] = theme.squares;
  if (mode === 'light') {
    // Light -> Dark (7 shades from soft highlight to deep shadow)
    const lightest = mixHex(theme.squares[0], s1, 0.55);
    const mid12 = mixHex(s1, s2, 0.5);
    const mid23 = mixHex(s2, s3, 0.55);
    const deepest = mixHex(s4, '#1A0204', 0.45);
    return [lightest, s1, mid12, s2, mid23, s3, s4, deepest].slice(0, 7).map((_, i, arr) => {
      // Evenly spread 7 distinct stops from lightest highlight to deepest shadow
      const stops = [lightest, s1, s2, mixHex(s2, s3, 0.55), s3, s4, deepest];
      return stops[i];
    });
  } else {
    // Dark -> Light (7 shades from deep shadow to bright highlight)
    const darkest = mixHex(theme.squares[0], s1, 0.5);
    const mid12 = mixHex(s1, s2, 0.55);
    const mid23 = mixHex(s2, s3, 0.5);
    const bright = mixHex(s4, '#FFE2DE', 0.48);
    return [darkest, s1, mid12, s2, s3, s4, bright];
  }
}

export function wrapText(text, maxChars, maxLines = 3) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        // Keep appending remaining words to last line, will truncate if needed
        continue;
      }
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const overflow = lines.slice(maxLines).join(' ');
    kept[maxLines - 1] = `${kept[maxLines - 1]} ${overflow}`;
    lines.length = 0;
    lines.push(...kept);
  }

  return lines.map((line, i) => {
    if (i === maxLines - 1 && line.length > maxChars) {
      return line.slice(0, Math.max(1, maxChars - 3)).trimEnd() + '...';
    }
    return line;
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${MONTHS[m - 1]} ${d}`;
}

export function formatDateWithYear(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

export function fmt(n) {
  return Number(n.toFixed(2));
}
