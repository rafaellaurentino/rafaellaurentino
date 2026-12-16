import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');

const FONT_PATHS = {
  400: resolve(ROOT, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  700: resolve(ROOT, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
};

const rawBuffers = new Map();
const subsetCache = new Map();

async function getRawFont(weight) {
  if (!rawBuffers.has(weight)) {
    rawBuffers.set(weight, await readFile(FONT_PATHS[weight]));
  }
  return rawBuffers.get(weight);
}

function uniqueSortedChars(text) {
  return [...new Set(Array.from(String(text)))].sort().join('');
}

async function getSubsetBase64(weight, chars) {
  const unique = uniqueSortedChars(chars);
  if (!unique) return null;
  const key = `${weight}:${unique}`;
  if (!subsetCache.has(key)) {
    const raw = await getRawFont(weight);
    const sub = await subsetFont(raw, unique, { targetFormat: 'woff2' });
    subsetCache.set(key, sub.toString('base64'));
  }
  return subsetCache.get(key);
}

/**
 * Extracts all visible text characters from an SVG body (decoding basic XML entities)
 * and builds minimal @font-face rules with JetBrains Mono subsetted strictly to those characters.
 */
export async function buildEmbeddedFontCss(svgContent, { includeRegular = true, includeBold = true } = {}) {
  // Extract text inside <text ...>...</text> (including nested <tspan>)
  const matches = svgContent.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g);
  let allText = '';
  for (const m of matches) {
    const stripped = m[1]
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    allText += stripped;
  }

  if (!allText.trim()) return '';

  const rules = [];
  if (includeRegular) {
    const b64 = await getSubsetBase64(400, allText);
    if (b64) {
      rules.push(
        `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
      );
    }
  }
  if (includeBold) {
    const b64 = await getSubsetBase64(700, allText);
    if (b64) {
      rules.push(
        `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
      );
    }
  }
  return rules.join('\n');
}
