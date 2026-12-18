import { buildEmbeddedFontCss } from './font.mjs';
import { renderIcon } from './icons.mjs';
import { textToPixelGrid } from './pixel-font.mjs';
import {
  buildPortraitShades,
  escapeXml,
  fmt,
  formatDateWithYear,
  formatNumber,
  formatShortDate,
  hashSeed,
  mixHex,
  mulberry32,
  shortHash,
  wrapText,
} from './utils.mjs';

async function wrapSvg({ width, height, theme, ariaLabel, extraCss = '', body }) {
  const fontCss = await buildEmbeddedFontCss(body);
  const fullCss = [
    fontCss,
    `text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }`,
    extraCss,
    `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }`,
  ]
    .filter(Boolean)
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(ariaLabel)}">
<title>${escapeXml(ariaLabel)}</title>
<style>
${fullCss}
</style>
<rect x="0.75" y="0.75" width="${fmt(width - 1.5)}" height="${fmt(height - 1.5)}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
${body}
</svg>
`;
}

function renderMiniSquares(x, y, theme, count = 4, size = 8, gap = 3) {
  const shades = [theme.squares[1], theme.squares[2], theme.squares[3], theme.squares[4]];
  return Array.from({ length: count }, (_, i) => {
    const sx = fmt(x + i * (size + gap));
    const fill = shades[i % shades.length];
    return `<rect x="${sx}" y="${fmt(y)}" width="${size}" height="${size}" rx="2" fill="${fill}"/>`;
  }).join('');
}

function renderSampleBadge(rightX, y, theme) {
  const label = 'Sample data';
  const w = 104;
  const x = rightX - w;
  return `<g>
    <rect x="${x}" y="${y - 14}" width="${w}" height="22" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
    <rect x="${x + 9}" y="${y - 6}" width="6" height="6" rx="1.5" fill="${theme.squares[3]}"/>
    <text x="${x + 21}" y="${y + 1}" font-size="10.5" font-weight="700" fill="${theme.secondary}">${label}</text>
  </g>`;
}

/**
 * 1. HEADER CARD (1280 x 420)
 * Left: 40x40 rounded-square portrait in 7 accent shades (background = empty squares,
 * shades flipped between light and dark mode so it always reads as a face).
 * Right: 5x7 pixel-font name on a contribution graph that starts random, lights up
 * left-to-right, and receives a soft light sweep. Role and location underneath.
 */
export async function renderHeaderCard({ config, theme, mode, portraitMatrix }) {
  const width = 1280;
  const height = 420;
  const shades = buildPortraitShades(theme, mode);
  const accentLit = mode === 'dark' ? theme.squares[4] : theme.squares[3];
  const accentSheen = mode === 'dark' ? '#FFD6D4' : '#FF7A72';
  const accentDeep = mode === 'dark' ? theme.squares[3] : theme.squares[4];

  // Portrait 40x40 grid on the left
  const pSize = portraitMatrix.length;
  const pCell = 7;
  const pGap = 1.5;
  const pStep = pCell + pGap; // 8.5px -> 338.5px total
  const pStartX = 44;
  const pStartY = 41;

  const portraitRects = [];
  for (let r = 0; r < pSize; r++) {
    for (let c = 0; c < pSize; c++) {
      const level = portraitMatrix[r][c];
      const x = fmt(pStartX + c * pStep);
      const y = fmt(pStartY + r * pStep);
      const cx = fmt(x + pCell / 2);
      const cy = fmt(y + pCell / 2);

      let fill;
      if (level < 0) {
        fill = theme.squares[0];
      } else {
        // Flip shades between light and dark mode so facial lighting stays natural
        const shadeIdx = mode === 'light' ? 6 - level : level;
        fill = shades[shadeIdx];
      }

      const delay = fmt((r + c) * 0.017);
      const cls = level < 0 ? 'p-bg' : 'p-fg';
      portraitRects.push(
        `<rect class="${cls}" x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="1.8" fill="${fill}" style="transform-origin:${cx}px ${cy}px;animation-delay:${delay}s"/>`
      );
    }
  }

  // Name 5x7 pixel-font grid on the right
  const { grid, rows, cols } = textToPixelGrid(config.name, { padX: 3, padY: 2, letterGap: 1 });
  const rightAreaX = 426;
  const rightAreaW = 816;
  const maxGridH = 212;
  const nStep = Math.max(10, Math.min(19, Math.floor(rightAreaW / cols), Math.floor(maxGridH / rows)));
  const nGap = Math.max(2, Math.round(nStep * 0.21));
  const nCell = nStep - nGap;
  const gridW = cols * nStep - nGap;
  const gridH = rows * nStep - nGap;
  const nStartX = fmt(rightAreaX + (rightAreaW - gridW) / 2);
  const nStartY = fmt(38 + (maxGridH - gridH) / 2);

  const rand = mulberry32(hashSeed(`header-grid:${config.name}:${config.username}`));
  const nameRects = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isLetter = grid[r][c];
      const rv = rand();
      const randLevel = rv < 0.44 ? 0 : rv < 0.72 ? 1 : rv < 0.9 ? 2 : 3;
      const x = fmt(nStartX + c * nStep);
      const y = fmt(nStartY + r * nStep);
      const cx = fmt(x + nCell / 2);
      const cy = fmt(y + nCell / 2);

      if (isLetter) {
        // Resting fill is the lit letter color (for reduced-motion & fallback)
        const delay = fmt(c * 0.036 + r * 0.008);
        nameRects.push(
          `<rect class="n-let l${randLevel}" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${accentLit}" style="transform-origin:${cx}px ${cy}px;animation-delay:${delay}s"/>`
        );
      } else {
        // Resting fill is empty square; animates from initial random contribution level
        const bgDelay = fmt((c * 0.02 + r * 0.015));
        const cls = randLevel === 0 ? 'n-bg0' : `n-bg b${randLevel}`;
        nameRects.push(
          `<rect class="${cls}" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.squares[0]}" style="animation-delay:${bgDelay}s"/>`
        );
      }
    }
  }

  // Role & location underneath the name grid
  const textX = nStartX;
  const textRightX = fmt(nStartX + gridW);
  const roleLines = wrapText(config.role, 64, 2);
  const roleSvg = roleLines
    .map(
      (line, idx) =>
        `<text class="h-fade" x="${textX}" y="${296 + idx * 25}" font-size="15.5" font-weight="400" fill="${theme.text}" style="animation-delay:${fmt(1.1 + idx * 0.14)}s">${escapeXml(line)}</text>`
    )
    .join('\n');

  const extraCss = `
    .p-fg, .p-bg { animation: pxPop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes pxPop {
      0% { opacity: 0; transform: scale(0.32); }
      5% { opacity: 1; transform: scale(1.06); }
      8% { opacity: 1; transform: scale(1); }
      83% { opacity: 1; transform: scale(1); }
      90% { opacity: 0; transform: scale(0.45); }
      100% { opacity: 0; transform: scale(0.32); }
    }
    .n-bg { animation: bgQuiet1 12s ease-in-out infinite both; }
    .b1 { animation-name: bgQuiet1; }
    .b2 { animation-name: bgQuiet2; }
    .b3 { animation-name: bgQuiet3; }
    @keyframes bgQuiet1 {
      0%, 9% { fill: ${theme.squares[1]}; }
      18%, 82% { fill: ${theme.squares[0]}; }
      91%, 100% { fill: ${theme.squares[1]}; }
    }
    @keyframes bgQuiet2 {
      0%, 9% { fill: ${theme.squares[2]}; }
      18%, 82% { fill: ${theme.squares[0]}; }
      91%, 100% { fill: ${theme.squares[2]}; }
    }
    @keyframes bgQuiet3 {
      0%, 9% { fill: ${theme.squares[3]}; }
      18%, 82% { fill: ${theme.squares[0]}; }
      91%, 100% { fill: ${theme.squares[3]}; }
    }
    .n-let { animation: letLight0 12s ease-in-out infinite both; }
    .l0 { animation-name: letLight0; }
    .l1 { animation-name: letLight1; }
    .l2 { animation-name: letLight2; }
    .l3 { animation-name: letLight3; }
    ${[0, 1, 2, 3]
      .map(
        (lvl) => `@keyframes letLight${lvl} {
      0%, 7% { fill: ${theme.squares[lvl]}; transform: scale(1); }
      13% { fill: ${accentLit}; transform: scale(1.12); }
      17% { fill: ${accentLit}; transform: scale(1); }
      29% { fill: ${accentLit}; transform: scale(1); }
      34% { fill: ${accentSheen}; transform: scale(1.07); }
      40% { fill: ${accentLit}; transform: scale(1); }
      58% { fill: ${accentLit}; }
      63% { fill: ${accentSheen}; }
      68% { fill: ${accentLit}; }
      83% { fill: ${accentLit}; transform: scale(1); }
      92%, 100% { fill: ${theme.squares[lvl]}; transform: scale(1); }
    }`
      )
      .join('\n')}
    .h-fade { animation: hFade 12s ease-out infinite both; }
    @keyframes hFade {
      0%, 6% { opacity: 0; }
      14%, 84% { opacity: 1; }
      92%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <!-- Portrait frame -->
    <rect x="33" y="30" width="360" height="360" rx="10" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.2"/>
    <g>${portraitRects.join('')}</g>

    <!-- Pixel-font name contribution grid -->
    <g>${nameRects.join('')}</g>

    <!-- Divider -->
    <line x1="${textX}" y1="264" x2="${textRightX}" y2="264" stroke="${theme.border}" stroke-width="1.2"/>

    <!-- Role -->
    ${roleSvg}

    <!-- Location & handle footer -->
    <g class="h-fade" style="animation-delay:1.38s">
      <!-- Square map-pin icon -->
      <g transform="translate(${textX}, 354)" fill="none" stroke="${accentDeep}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 1.5a5.2 5.2 0 0 0-5.2 5.2c0 3.7 5.2 8.3 5.2 8.3s5.2-4.6 5.2-8.3A5.2 5.2 0 0 0 8 1.5Z"/>
        <rect x="6.3" y="5" width="3.4" height="3.4" rx="0.8" fill="${accentDeep}" stroke="none"/>
      </g>
      <text x="${fmt(textX + 24)}" y="366" font-size="13.5" font-weight="400" fill="${theme.secondary}">${escapeXml(config.location)}</text>

      <!-- Handle & contrib legend squares on right -->
      ${renderMiniSquares(textRightX - 42, 357, theme, 4, 8, 3)}
      <text x="${fmt(textRightX - 54)}" y="366" font-size="13" font-weight="700" fill="${theme.secondary}" text-anchor="end">@${escapeXml(config.username)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `${config.name} — ${config.role} (${config.location})`,
    extraCss,
    body,
  });
}

/**
 * 2. ABOUT CARD (1280 x 308)
 * git log --graph panel with deterministic short hashes, (HEAD -> main) on newest,
 * messages, dates, and a branch line that draws down as commits appear.
 */
export async function renderAboutCard({ config, theme, mode }) {
  const width = 1280;
  const commits = config.about || [];
  const rowStep = 54;
  const firstRowY = 98;
  const height = Math.max(240, firstRowY + Math.max(0, commits.length - 1) * rowStep + 52);

  const branchX = 54;
  const branchTop = firstRowY;
  const branchBottom = firstRowY + Math.max(0, commits.length - 1) * rowStep;
  const branchLen = Math.max(1, branchBottom - branchTop);

  const headColor = mode === 'dark' ? theme.squares[4] : theme.squares[3];
  const nodeShades = [headColor, theme.squares[3], theme.squares[2], theme.squares[1]];

  const commitRows = commits
    .map((item, i) => {
      const y = firstRowY + i * rowStep;
      const hash = shortHash(item.message);
      const isHead = i === 0;
      const delay = fmt(0.2 + i * 0.36);
      const nodeFill = nodeShades[Math.min(i, nodeShades.length - 1)];

      const headBadge = isHead
        ? `<g>
             <rect x="158" y="${y - 14}" width="124" height="22" rx="5" fill="${theme.squares[0]}" stroke="${headColor}" stroke-width="1.2"/>
             <text x="220" y="${y + 1}" font-size="11.5" font-weight="700" fill="${headColor}" text-anchor="middle">(HEAD -&gt; main)</text>
           </g>`
        : '';

      const msgX = isHead ? 296 : 158;
      const maxChars = isHead ? 92 : 108;
      const msgText =
        item.message.length > maxChars
          ? item.message.slice(0, maxChars - 3).trimEnd() + '...'
          : item.message;

      const dateStr = String(item.date || '');
      const dateW = Math.max(54, dateStr.length * 8 + 20);
      const dateX = 1240 - dateW;

      return `<g class="c-row" style="animation-delay:${delay}s">
        ${
          isHead
            ? `<rect x="${branchX - 10}" y="${y - 10}" width="20" height="20" rx="5" fill="${headColor}" opacity="0.18"/>`
            : ''
        }
        <rect x="${branchX - 6.5}" y="${y - 6.5}" width="13" height="13" rx="3" fill="${nodeFill}" stroke="${theme.card}" stroke-width="2"/>
        <text x="84" y="${y + 4}" font-size="13.5" font-weight="700" fill="${headColor}">${hash}</text>
        ${headBadge}
        <text x="${msgX}" y="${y + 4}" font-size="13.5" font-weight="400" fill="${theme.text}">${escapeXml(msgText)}</text>
        <rect x="${dateX}" y="${y - 12}" width="${dateW}" height="22" rx="5" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${fmt(dateX + dateW / 2)}" y="${y + 3}" font-size="11.5" font-weight="700" fill="${theme.secondary}" text-anchor="middle">${escapeXml(dateStr)}</text>
      </g>`;
    })
    .join('\n');

  const extraCss = `
    .branch-line {
      stroke-dasharray: ${branchLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes drawBranch {
      0%, 2% { stroke-dashoffset: ${branchLen}; }
      18%, 83% { stroke-dashoffset: 0; }
      91%, 100% { stroke-dashoffset: ${branchLen}; }
    }
    .c-row { animation: rowIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes rowIn {
      0% { opacity: 0; transform: translateY(-6px); }
      6% { opacity: 1; transform: translateY(0); }
      83% { opacity: 1; transform: translateY(0); }
      90%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const body = `
    <!-- Panel header -->
    ${renderMiniSquares(40, 26, theme, 3, 9, 3)}
    <text x="86" y="35" font-size="13.5" font-weight="700" fill="${theme.text}">$ git log --graph --oneline</text>
    <text x="1240" y="35" font-size="12" font-weight="400" fill="${theme.secondary}" text-anchor="end">main · ${commits.length} commits</text>
    <line x1="40" y1="54" x2="1240" y2="54" stroke="${theme.border}" stroke-width="1.2"/>

    <!-- Branch guide + animated branch line -->
    <line x1="${branchX}" y1="${branchTop}" x2="${branchX}" y2="${branchBottom}" stroke="${theme.squares[0]}" stroke-width="2.5" stroke-linecap="round"/>
    <line class="branch-line" x1="${branchX}" y1="${branchTop}" x2="${branchX}" y2="${branchBottom}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round"/>

    <!-- Commits -->
    ${commitRows}
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `About ${config.name} — git log timeline`,
    extraCss,
    body,
  });
}

/**
 * 3. STACK CARD (1280 x 386)
 * 8 square tiles per row, with logo and name, flipping in one by one.
 */
export async function renderStackCard({ config, theme, mode }) {
  const width = 1280;
  const items = config.stack || [];
  const cols = 8;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const tile = 130;
  const gap = 20;
  const step = tile + gap; // 150
  const startX = fmt((width - (cols * tile + (cols - 1) * gap)) / 2); // 50
  const startY = 72;
  const height = startY + rows * tile + (rows - 1) * gap + 36;
  const accent = mode === 'dark' ? theme.squares[4] : theme.squares[3];

  const tiles = items
    .map((item, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = fmt(startX + c * step);
      const y = fmt(startY + r * step);
      const cx = fmt(x + tile / 2);
      const cy = fmt(y + tile / 2);
      const delay = fmt(i * 0.09);

      const iconSvg = renderIcon(item.icon || item.name, {
        x: fmt(x + (tile - 38) / 2),
        y: fmt(y + 26),
        size: 38,
        color: theme.text,
      });

      const fontSize = item.name.length > 13 ? 11 : 12.5;
      const shadeIdx = (i % 3) + 2; // 2, 3, or 4

      return `<g class="s-tile" style="transform-origin:${cx}px ${cy}px;animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
        <rect x="${x + tile - 18}" y="${y + 10}" width="7" height="7" rx="1.8" fill="${theme.squares[shadeIdx]}" opacity="0.85"/>
        <rect x="${x + tile - 28}" y="${y + 10}" width="7" height="7" rx="1.8" fill="${theme.squares[Math.max(1, shadeIdx - 1)]}" opacity="0.55"/>
        ${iconSvg}
        <text x="${cx}" y="${y + 104}" font-size="${fontSize}" font-weight="700" fill="${theme.text}" text-anchor="middle">${escapeXml(item.name)}</text>
      </g>`;
    })
    .join('\n');

  const extraCss = `
    .s-tile { animation: tileFlip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
      6% { opacity: 1; transform: scaleX(1.04) scaleY(1); }
      9% { opacity: 1; transform: scaleX(1) scaleY(1); }
      82% { opacity: 1; transform: scaleX(1) scaleY(1); }
      89% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
      100% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
    }
  `;

  const body = `
    ${renderMiniSquares(50, 26, theme, 3, 9, 3)}
    <text x="96" y="35" font-size="13.5" font-weight="700" fill="${theme.text}">TECH STACK</text>
    <text x="1230" y="35" font-size="12" font-weight="400" fill="${theme.secondary}" text-anchor="end">${items.length} tools · ${rows}x${cols} grid</text>
    <line x1="50" y1="54" x2="1230" y2="54" stroke="${theme.border}" stroke-width="1.2"/>
    ${tiles}
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `Tech Stack: ${items.map((s) => s.name).join(', ')}`,
    extraCss,
    body,
  });
}

/**
 * 4. STATS CARD (630 x 340, half width)
 * Commits, PRs, Issues, Stars, Repos as towers of stacked squares dropping in,
 * with log scale so small numbers still show, and the value on top.
 */
export async function renderStatsCard({ config, theme, mode, data }) {
  const width = 630;
  const height = 340;
  const s = data.stats;

  const metrics = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos },
  ];

  const maxRows = 10;
  const colsPerTower = 3;
  const sq = 14;
  const sqGap = 3;
  const sqStep = sq + sqGap; // 17
  const towerW = colsPerTower * sq + (colsPerTower - 1) * sqGap; // 48
  const baseBottomY = 278;
  const maxVal = Math.max(100, ...metrics.map((m) => m.value));

  const colCenters = [85, 200, 315, 430, 545];
  const towersSvg = metrics
    .map((m, colIdx) => {
      const cx = colCenters[colIdx];
      const leftX = fmt(cx - towerW / 2);

      const filledRows =
        m.value <= 0
          ? 0
          : Math.max(
              1,
              Math.min(
                maxRows,
                Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxRows)
              )
            );

      const cells = [];
      // Crisp baseline platform of 3 empty squares under each tower
      for (let sc = 0; sc < colsPerTower; sc++) {
        const x = fmt(leftX + sc * sqStep);
        cells.push(
          `<rect x="${x}" y="${fmt(baseBottomY + 5)}" width="${sq}" height="4" rx="2" fill="${theme.border}"/>`
        );
      }

      // Filled blocks dropping in bottom-to-top
      for (let r = 0; r < filledRows; r++) {
        const y = fmt(baseBottomY - (r + 1) * sqStep + sqGap);
        const shadeLevel = Math.min(4, Math.max(1, 1 + Math.floor((r / Math.max(1, maxRows - 1)) * 3.5)));
        const fill = theme.squares[shadeLevel];

        for (let sc = 0; sc < colsPerTower; sc++) {
          const x = fmt(leftX + sc * sqStep);
          const delay = fmt(colIdx * 0.14 + r * 0.075 + sc * 0.025);
          cells.push(
            `<rect class="blk" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${fill}" style="animation-delay:${delay}s"/>`
          );
        }
      }

      const topBlockY = filledRows > 0 ? baseBottomY - filledRows * sqStep + sqGap : baseBottomY;
      const numY = Math.max(92, topBlockY - 12);
      const numDelay = fmt(colIdx * 0.14 + filledRows * 0.075 + 0.18);

      return `<g>
        ${cells.join('')}
        <text class="num" x="${cx}" y="${fmt(numY)}" font-size="16" font-weight="700" fill="${theme.text}" text-anchor="middle" style="animation-delay:${numDelay}s">${escapeXml(formatNumber(m.value))}</text>
        <text x="${cx}" y="304" font-size="12.5" font-weight="700" fill="${theme.secondary}" text-anchor="middle">${escapeXml(m.label)}</text>
      </g>`;
    })
    .join('\n');

  const extraCss = `
    .blk { animation: blkDrop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes blkDrop {
      0% { opacity: 0; transform: translateY(-26px); }
      6% { opacity: 1; transform: translateY(2px); }
      9% { opacity: 1; transform: translateY(0); }
      82% { opacity: 1; transform: translateY(0); }
      89%, 100% { opacity: 0; transform: translateY(10px); }
    }
    .num { animation: numPop 12s ease-out infinite both; }
    @keyframes numPop {
      0% { opacity: 0; transform: translateY(-8px); }
      7% { opacity: 1; transform: translateY(0); }
      82% { opacity: 1; transform: translateY(0); }
      89%, 100% { opacity: 0; transform: translateY(0); }
    }
  `;

  const rightHeader = data.isSample
    ? renderSampleBadge(594, 34, theme)
    : `<text x="594" y="35" font-size="11.5" font-weight="400" fill="${theme.secondary}" text-anchor="end">${escapeXml(formatNumber(s.followers))} followers · log scale</text>`;

  const body = `
    ${renderMiniSquares(36, 26, theme, 3, 9, 3)}
    <text x="82" y="35" font-size="13.5" font-weight="700" fill="${theme.text}">GITHUB STATS</text>
    ${rightHeader}
    <line x1="36" y1="54" x2="594" y2="54" stroke="${theme.border}" stroke-width="1.2"/>
    ${towersSvg}
    ${
      data.isSample
        ? `<text x="594" y="325" font-size="10" font-weight="400" fill="${theme.secondary}" text-anchor="end">log10 scale</text>`
        : ''
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `GitHub Stats: ${metrics.map((m) => `${m.label} ${m.value}`).join(', ')}${data.isSample ? ' (Sample data)' : ''}`,
    extraCss,
    body,
  });
}

/**
 * Largest-remainder rounding so integer percentages sum to exactly 100.
 */
function computeLanguageBuckets(languages, maxPrimary = 4) {
  const valid = (languages || []).filter((l) => l.size > 0);
  if (valid.length === 0) {
    return [{ name: 'No data', pct: 100 }];
  }

  const sorted = [...valid].sort((a, b) => b.size - a.size);
  let grouped;
  if (sorted.length <= maxPrimary + 1) {
    grouped = sorted.map((l) => ({ name: l.name, size: l.size }));
  } else {
    const top = sorted.slice(0, maxPrimary).map((l) => ({ name: l.name, size: l.size }));
    const otherSize = sorted.slice(maxPrimary).reduce((sum, l) => sum + l.size, 0);
    grouped = [...top, { name: 'Other', size: otherSize }];
  }

  const total = grouped.reduce((s, g) => s + g.size, 0);
  const exact = grouped.map((g, i) => {
    const raw = (g.size / total) * 100;
    return { i, name: g.name, floor: Math.floor(raw), frac: raw - Math.floor(raw) };
  });

  let remainder = 100 - exact.reduce((s, e) => s + e.floor, 0);
  const byFrac = [...exact].sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    byFrac[k % byFrac.length].floor += 1;
  }

  // Ensure any non-zero bucket gets at least 1% if possible (borrow from largest)
  for (const e of exact) {
    if (e.floor === 0) {
      const biggest = exact.reduce((a, b) => (b.floor > a.floor ? b : a));
      if (biggest.floor > 1) {
        biggest.floor -= 1;
        e.floor = 1;
      }
    }
  }

  return exact
    .filter((e) => e.floor > 0)
    .map((e) => ({ name: e.name, pct: e.floor }));
}

/**
 * 5. LANGUAGES CARD (630 x 340, half width)
 * 10x10 waffle grid where each square is 1%, filling in square by square, with a legend.
 */
export async function renderLanguagesCard({ theme, mode, data }) {
  const width = 630;
  const height = 340;
  const buckets = computeLanguageBuckets(data.languages, 4);

  const palette =
    mode === 'light'
      ? [
          theme.squares[3], // vivid red
          theme.squares[4], // deep crimson
          theme.squares[2], // coral
          theme.squares[1], // soft blush
          mixHex(theme.secondary, theme.card, 0.35), // warm taupe
        ]
      : [
          theme.squares[4], // bright coral-red
          theme.squares[3], // vivid red
          theme.squares[2], // deep crimson
          theme.squares[1], // dark maroon
          mixHex(theme.secondary, theme.card, 0.45), // muted stone
        ];

  // Expand buckets into exactly 100 square assignments
  const cells = [];
  buckets.forEach((b, bIdx) => {
    const color = palette[bIdx % palette.length];
    for (let k = 0; k < b.pct; k++) {
      cells.push({ color, bIdx });
    }
  });
  while (cells.length < 100) cells.push({ color: theme.squares[0], bIdx: buckets.length - 1 });

  const startX = 38;
  const startY = 78;
  const sq = 19;
  const gap = 4;
  const step = sq + gap; // 23 -> 226x226

  const baseGrid = [];
  const fillGrid = [];
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = fmt(startX + c * step);
    const y = fmt(startY + r * step);
    const cx = fmt(x + sq / 2);
    const cy = fmt(y + sq / 2);
    const delay = fmt(i * 0.02);

    baseGrid.push(
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${theme.squares[0]}"/>`
    );
    fillGrid.push(
      `<rect class="w-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${cells[i].color}" style="transform-origin:${cx}px ${cy}px;animation-delay:${delay}s"/>`
    );
  }

  // Right legend
  const legX = 298;
  const legRightX = 592;
  const legSpacing = buckets.length <= 4 ? 54 : 45;
  const legStartY = buckets.length <= 4 ? 98 : 88;

  let cumulativeSquares = 0;
  const legendRows = buckets
    .map((b, i) => {
      const y = legStartY + i * legSpacing;
      const color = palette[i % palette.length];
      const delay = fmt(cumulativeSquares * 0.02);
      cumulativeSquares += b.pct;

      // 10 mini squares representing 10% increments
      const filledMini = Math.max(1, Math.round(b.pct / 10));
      const miniBar = Array.from({ length: 10 }, (_, m) => {
        const mx = fmt(legX + 24 + m * 12);
        const mFill = m < filledMini ? color : theme.squares[0];
        return `<rect x="${mx}" y="${y + 11}" width="9" height="6" rx="1.5" fill="${mFill}"/>`;
      }).join('');

      return `<g class="l-row" style="animation-delay:${delay}s">
        <rect x="${legX}" y="${y - 11}" width="14" height="14" rx="3" fill="${color}"/>
        <text x="${legX + 24}" y="${y}" font-size="13.5" font-weight="700" fill="${theme.text}">${escapeXml(b.name)}</text>
        <text x="${legRightX}" y="${y}" font-size="13.5" font-weight="700" fill="${theme.secondary}" text-anchor="end">${b.pct}%</text>
        ${miniBar}
      </g>`;
    })
    .join('\n');

  const extraCss = `
    .w-sq { animation: wPop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes wPop {
      0% { opacity: 0; transform: scale(0.25); }
      5% { opacity: 1; transform: scale(1.08); }
      8% { opacity: 1; transform: scale(1); }
      82% { opacity: 1; transform: scale(1); }
      89%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .l-row { animation: lFade 12s ease-out infinite both; }
    @keyframes lFade {
      0% { opacity: 0; transform: translateX(6px); }
      7% { opacity: 1; transform: translateX(0); }
      82% { opacity: 1; transform: translateX(0); }
      89%, 100% { opacity: 0; transform: translateX(0); }
    }
  `;

  const rightHeader = data.isSample
    ? renderSampleBadge(594, 34, theme)
    : `<text x="594" y="35" font-size="11.5" font-weight="400" fill="${theme.secondary}" text-anchor="end">1 square = 1%</text>`;

  const body = `
    ${renderMiniSquares(36, 26, theme, 3, 9, 3)}
    <text x="82" y="35" font-size="13.5" font-weight="700" fill="${theme.text}">TOP LANGUAGES</text>
    ${rightHeader}
    <line x1="36" y1="54" x2="594" y2="54" stroke="${theme.border}" stroke-width="1.2"/>
    <g>${baseGrid.join('')}</g>
    <g>${fillGrid.join('')}</g>
    ${legendRows}
    ${
      data.isSample
        ? `<text x="38" y="324" font-size="10" font-weight="400" fill="${theme.secondary}">1 square = 1%</text>`
        : ''
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `Top Languages: ${buckets.map((b) => `${b.name} ${b.pct}%`).join(', ')}${data.isSample ? ' (Sample data)' : ''}`,
    extraCss,
    body,
  });
}

/**
 * 6. STREAK CARD (1280 x 300, full width)
 * Full year contribution graph, then the squares of the longest streak light up
 * one day at a time. Beside it: total contributions, current streak, longest streak with dates.
 */
export async function renderStreakCard({ theme, mode, data }) {
  const width = 1280;
  const height = 300;
  const weeks = (data.calendar?.weeks || []).slice(-53);
  const streaks = data.streaks || {
    current: { length: 0, start: null, end: null },
    longest: { length: 0, start: null, end: null, dates: [] },
  };
  const longestDates = streaks.longest?.dates || [];
  const longestIndexMap = new Map(longestDates.map((d, idx) => [d, idx]));

  const startX = 76;
  const startY = 92;
  const sq = 13;
  const gap = 3;
  const step = sq + gap; // 16 -> 53 * 16 - 3 = 845px (76..921)

  const streakGlow = mode === 'dark' ? '#FF5A5E' : '#E1141A';
  const streakRing = mode === 'dark' ? '#FBF3EC' : '#1E0B0C';

  // Month labels above columns
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels = [];
  let lastMonth = -1;
  let lastMonthCol = -10;

  weeks.forEach((week, colIdx) => {
    const firstDay = week[0];
    if (!firstDay) return;
    const m = Number(firstDay.date.slice(5, 7)) - 1;
    if (m !== lastMonth) {
      if (colIdx - lastMonthCol >= 3) {
        monthLabels.push(
          `<text x="${fmt(startX + colIdx * step)}" y="79" font-size="11" font-weight="400" fill="${theme.secondary}">${MONTH_NAMES[m]}</text>`
        );
        lastMonthCol = colIdx;
      }
      lastMonth = m;
    }
  });

  // Base year graph squares + streak highlight overlay squares
  const dayRects = [];
  const streakRects = [];

  weeks.forEach((week, wIdx) => {
    week.forEach((day) => {
      const r = day.weekday ?? 0;
      const x = fmt(startX + wIdx * step);
      const y = fmt(startY + r * step);
      const cx = fmt(x + sq / 2);
      const cy = fmt(y + sq / 2);
      const fill = theme.squares[Math.max(0, Math.min(4, day.level ?? 0))];
      const delay = fmt(wIdx * 0.032 + r * 0.01);

      dayRects.push(
        `<rect class="cal-d" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${fill}" style="transform-origin:${cx}px ${cy}px;animation-delay:${delay}s"/>`
      );

      if (longestIndexMap.has(day.date)) {
        const order = longestIndexMap.get(day.date);
        // Light up one day at a time right after the full-year graph builds (~2.0s)
        const sDelay = fmt(2.05 + order * 0.08);
        streakRects.push(
          `<rect class="stk-d" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${streakGlow}" stroke="${streakRing}" stroke-width="1.6" style="transform-origin:${cx}px ${cy}px;animation-delay:${sDelay}s"/>`
        );
      }
    });
  });

  // Date ranges for stats column
  const allDays = weeks.flat();
  const firstDate = allDays[0]?.date;
  const lastDate = allDays[allDays.length - 1]?.date;
  const totalRange =
    firstDate && lastDate ? `${formatShortDate(firstDate)} – ${formatDateWithYear(lastDate)}` : 'Past 12 months';

  const cur = streaks.current;
  const curVal = `${cur.length} ${cur.length === 1 ? 'day' : 'days'}`;
  const curRange =
    cur.length > 0 && cur.start && cur.end
      ? cur.start === cur.end
        ? formatDateWithYear(cur.start)
        : `${formatShortDate(cur.start)} – ${formatShortDate(cur.end)}`
      : 'No active streak';

  const lng = streaks.longest;
  const lngVal = `${lng.length} ${lng.length === 1 ? 'day' : 'days'}`;
  const lngRange =
    lng.length > 0 && lng.start && lng.end
      ? lng.start === lng.end
        ? formatDateWithYear(lng.start)
        : `${formatShortDate(lng.start)} – ${formatShortDate(lng.end)}`
      : '—';

  const extraCss = `
    .cal-d { animation: calPop 13s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes calPop {
      0% { opacity: 0; transform: scale(0.3); }
      5% { opacity: 1; transform: scale(1.05); }
      8% { opacity: 1; transform: scale(1); }
      84% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .stk-d { animation: stkLit 13s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes stkLit {
      0% { opacity: 0; transform: scale(0.5); }
      4% { opacity: 1; transform: scale(1.22); }
      8% { opacity: 1; transform: scale(1); }
      68% { opacity: 1; transform: scale(1); }
      76%, 100% { opacity: 0; transform: scale(0.6); }
    }
    .st-box { animation: stFade 13s ease-out infinite both; }
    @keyframes stFade {
      0%, 6% { opacity: 0; transform: translateY(5px); }
      14%, 84% { opacity: 1; transform: translateY(0); }
      92%, 100% { opacity: 0; transform: translateY(0); }
    }
  `;

  const rightHeader = data.isSample
    ? renderSampleBadge(1240, 34, theme)
    : `<text x="1240" y="35" font-size="11.5" font-weight="400" fill="${theme.secondary}" text-anchor="end">${escapeXml(totalRange)}</text>`;

  // Legend below graph
  const legendSwatches = theme.squares
    .map(
      (c, idx) =>
        `<rect x="${114 + idx * 17}" y="232" width="12" height="12" rx="2.5" fill="${c}"/>`
    )
    .join('');

  const body = `
    ${renderMiniSquares(40, 26, theme, 3, 9, 3)}
    <text x="86" y="35" font-size="13.5" font-weight="700" fill="${theme.text}">CONTRIBUTION STREAK</text>
    ${rightHeader}
    <line x1="40" y1="54" x2="1240" y2="54" stroke="${theme.border}" stroke-width="1.2"/>

    <!-- Month & weekday labels -->
    ${monthLabels.join('')}
    <text x="40" y="119" font-size="10.5" fill="${theme.secondary}">Mon</text>
    <text x="40" y="151" font-size="10.5" fill="${theme.secondary}">Wed</text>
    <text x="40" y="183" font-size="10.5" fill="${theme.secondary}">Fri</text>

    <!-- Full-year contribution graph -->
    <g>${dayRects.join('')}</g>
    <!-- Longest streak day-by-day highlight -->
    <g>${streakRects.join('')}</g>

    <!-- Legend -->
    <text x="76" y="242" font-size="11" fill="${theme.secondary}">Less</text>
    ${legendSwatches}
    <text x="206" y="242" font-size="11" fill="${theme.secondary}">More</text>

    <rect x="782" y="232" width="12" height="12" rx="2.5" fill="${streakGlow}" stroke="${streakRing}" stroke-width="1.5"/>
    <text x="802" y="242" font-size="11" font-weight="700" fill="${theme.secondary}">Longest streak</text>

    <!-- Vertical separator -->
    <line x1="944" y1="72" x2="944" y2="274" stroke="${theme.border}" stroke-width="1.2"/>

    <!-- Right metrics column -->
    <g class="st-box" style="animation-delay:0.4s">
      <text x="970" y="88" font-size="10.5" font-weight="700" fill="${theme.secondary}">TOTAL CONTRIBUTIONS</text>
      <text x="970" y="114" font-size="22" font-weight="700" fill="${theme.text}">${escapeXml(formatNumber(data.calendar?.totalContributions ?? 0))}</text>
      <text x="970" y="131" font-size="11" fill="${theme.secondary}">${escapeXml(totalRange)}</text>
    </g>

    <line x1="970" y1="145" x2="1240" y2="145" stroke="${theme.border}" stroke-width="1"/>

    <g class="st-box" style="animation-delay:0.8s">
      <text x="970" y="164" font-size="10.5" font-weight="700" fill="${theme.secondary}">CURRENT STREAK</text>
      <text x="970" y="190" font-size="22" font-weight="700" fill="${theme.text}">${escapeXml(curVal)}</text>
      <text x="970" y="207" font-size="11" fill="${theme.secondary}">${escapeXml(curRange)}</text>
    </g>

    <line x1="970" y1="221" x2="1240" y2="221" stroke="${theme.border}" stroke-width="1"/>

    <g class="st-box" style="animation-delay:1.8s">
      <text x="970" y="240" font-size="10.5" font-weight="700" fill="${streakGlow}">LONGEST STREAK</text>
      <text x="970" y="266" font-size="22" font-weight="700" fill="${streakGlow}">${escapeXml(lngVal)}</text>
      <text x="970" y="283" font-size="11" fill="${theme.secondary}">${escapeXml(lngRange)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `Contribution Streak: ${data.calendar?.totalContributions ?? 0} total, ${curVal} current, ${lngVal} longest${data.isSample ? ' (Sample data)' : ''}`,
    extraCss,
    body,
  });
}

/**
 * 6b. 3D ISOMETRIC CONTRIBUTIONS CARD (1280 x 476, full width)
 * Full year contribution calendar rendered as shaded 3D isometric pillars
 * whose height represents daily contribution count, with active days,
 * longest streak, and average per active day.
 */
export async function renderContributions3DCard({ theme, mode, data }) {
  const width = 1280;
  const height = 476;
  const weeks = (data.calendar?.weeks || []).slice(-53);
  const allDays = weeks.flat();
  const activeDays = allDays.filter((d) => (d.count ?? 0) > 0).length;
  const totalContribs = data.calendar?.totalContributions ?? allDays.reduce((s, d) => s + (d.count ?? 0), 0);
  const avgActive = activeDays > 0 ? (totalContribs / activeDays).toFixed(1) : '0.0';
  const longestLen = data.streaks?.longest?.length ?? 0;
  const maxCount = Math.max(1, ...allDays.map((d) => d.count ?? 0));

  const accent = mode === 'dark' ? theme.squares[4] : theme.squares[3];
  const subtleEmpty = mode === 'dark' ? '#1E1112' : '#EFE1DC';
  const baseStroke = mode === 'dark' ? '#2A1618' : '#E5CFC8';

  // Isometric basis vectors
  const uX = 18.2;
  const uY = 3.2;
  const vX = -19.2;
  const vY = 10.6;
  const g = 0.8;
  const originX = 214;
  const originY = 212;
  const maxH = 74;

  const pt = (x, y) => `${fmt(x)},${fmt(y)}`;

  // Build shaded 3-face colors per contribution level (1..4)
  const faceColors =
    mode === 'dark'
      ? {
          1: { top: '#8B1A20', left: '#5E1015', right: '#3E0A0E' },
          2: { top: '#C41E25', left: '#8E1218', right: '#5E0C10' },
          3: { top: '#F03D42', left: '#B8161C', right: '#7D0F14' },
          4: { top: '#FF8689', left: '#E1141A', right: '#9A0B10' },
        }
      : {
          1: { top: '#F9D1CB', left: '#EBB0A7', right: '#D9948A' },
          2: { top: '#F49D94', left: '#DE786E', right: '#BF5B52' },
          3: { top: '#EA3238', left: '#C41016', right: '#910B10' },
          4: { top: '#A80E14', left: '#7D080D', right: '#540407' },
        };

  // Painter's order: draw back-to-front
  const tiles = [];
  weeks.forEach((week, col) => {
    week.forEach((day) => {
      const row = day.weekday ?? 0;
      tiles.push({ col, row, day });
    });
  });
  tiles.sort((a, b) => a.row - b.row || a.col - b.col);

  const barsSvg = [];
  for (const { col, row, day } of tiles) {
    const ox = originX + col * uX + row * vX;
    const oy = originY + col * uY + row * vY;

    const p0x = ox;
    const p0y = oy;
    const p1x = ox + uX * g;
    const p1y = oy + uY * g;
    const p2x = ox + uX * g + vX * g;
    const p2y = oy + uY * g + vY * g;
    const p3x = ox + vX * g;
    const p3y = oy + vY * g;

    const count = day.count ?? 0;
    const basePoly = `<polygon points="${pt(p0x, p0y)} ${pt(p1x, p1y)} ${pt(p2x, p2y)} ${pt(p3x, p3y)}" fill="${subtleEmpty}" stroke="${baseStroke}" stroke-width="0.6"/>`;

    if (count <= 0) {
      barsSvg.push(basePoly);
      continue;
    }

    // Smooth height scale: blends linear and sqrt so peaks stand out while small days remain clearly 3D
    const norm = Math.pow(count / maxCount, 0.72);
    const h = Math.max(8, Math.round(norm * maxH));
    const lvl = Math.max(1, Math.min(4, day.level ?? 1));
    const fc = faceColors[lvl];
    const delay = fmt(col * 0.032 + row * 0.045);

    barsSvg.push(
      basePoly +
        `<g class="iso-bar" style="animation-delay:${delay}s">` +
        `<polygon points="${pt(p3x, p3y)} ${pt(p2x, p2y)} ${pt(p2x, p2y - h)} ${pt(p3x, p3y - h)}" fill="${fc.left}"/>` +
        `<polygon points="${pt(p2x, p2y)} ${pt(p1x, p1y)} ${pt(p1x, p1y - h)} ${pt(p2x, p2y - h)}" fill="${fc.right}"/>` +
        `<polygon points="${pt(p0x, p0y - h)} ${pt(p1x, p1y - h)} ${pt(p2x, p2y - h)} ${pt(p3x, p3y - h)}" fill="${fc.top}"/>` +
        `</g>`
    );
  }

  // Month labels along front-bottom edge (row = 7)
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels = [];
  let lastMonth = -1;
  let lastCol = -10;
  weeks.forEach((week, col) => {
    const first = week[0];
    if (!first) return;
    const m = Number(first.date.slice(5, 7)) - 1;
    if (m !== lastMonth && col - lastCol >= 3) {
      const lx = fmt(originX + col * uX + 7.2 * vX);
      const ly = fmt(originY + col * uY + 7.2 * vY + 12);
      monthLabels.push(
        `<text x="${lx}" y="${ly}" font-size="11" font-weight="400" fill="${theme.secondary}">${MONTH_NAMES[m]}</text>`
      );
      lastMonth = m;
      lastCol = col;
    }
  });

  // Weekday labels along left edge (col = -1.8)
  const weekdayLabels = [
    { row: 1, label: 'Mon' },
    { row: 3, label: 'Wed' },
    { row: 5, label: 'Fri' },
  ]
    .map(({ row, label }) => {
      const lx = fmt(originX + -1.8 * uX + (row + 0.5) * vX);
      const ly = fmt(originY + -1.8 * uY + (row + 0.5) * vY + 4);
      return `<text x="${lx}" y="${ly}" font-size="10.5" font-weight="400" fill="${theme.secondary}" text-anchor="end">${label}</text>`;
    })
    .join('');

  // Mini 3D height legend
  const legendHeights = [5, 10, 16, 23];
  const legendBars = legendHeights
    .map((lh, i) => {
      const lx = 1094 + i * 16;
      const fill = theme.squares[i + 1];
      return `<rect x="${lx}" y="${95 - lh}" width="11" height="${lh}" rx="2" fill="${fill}"/>`;
    })
    .join('');

  const extraCss = `
    .iso-bar { animation: isoRise 13s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes isoRise {
      0% { opacity: 0; transform: translateY(14px); }
      6% { opacity: 1; transform: translateY(-2px); }
      10% { opacity: 1; transform: translateY(0); }
      83% { opacity: 1; transform: translateY(0); }
      91%, 100% { opacity: 0; transform: translateY(10px); }
    }
    .iso-stat { animation: isoFade 13s ease-out infinite both; }
    @keyframes isoFade {
      0%, 5% { opacity: 0; transform: translateY(4px); }
      13%, 84% { opacity: 1; transform: translateY(0); }
      92%, 100% { opacity: 0; transform: translateY(0); }
    }
  `;

  const rightHeader = data.isSample
    ? renderSampleBadge(1240, 34, theme)
    : `<text x="1240" y="35" font-size="13.5" font-weight="700" fill="${theme.text}" text-anchor="end">${escapeXml(formatNumber(totalContribs))} contributions</text>`;

  const body = `
    <!-- Top header -->
    ${renderMiniSquares(40, 26, theme, 3, 9, 3)}
    <text x="86" y="35" font-size="13.5" font-weight="700" fill="${theme.text}">CONTRIBUTIONS · 3D SKYLINE</text>
    ${rightHeader}

    <!-- Metrics row -->
    <g class="iso-stat" style="animation-delay:0.2s">
      <rect x="40" y="54" width="24" height="3.5" rx="1.5" fill="${theme.squares[2]}"/>
      <text x="40" y="83" font-size="22" font-weight="700" fill="${theme.text}">${escapeXml(formatNumber(activeDays))}</text>
      <text x="40" y="100" font-size="11" fill="${theme.secondary}">active days</text>
    </g>

    <g class="iso-stat" style="animation-delay:0.4s">
      <rect x="190" y="54" width="24" height="3.5" rx="1.5" fill="${accent}"/>
      <text x="190" y="83" font-size="22" font-weight="700" fill="${theme.text}">${longestLen} ${longestLen === 1 ? 'day' : 'days'}</text>
      <text x="190" y="100" font-size="11" fill="${theme.secondary}">longest streak</text>
    </g>

    <g class="iso-stat" style="animation-delay:0.6s">
      <rect x="370" y="54" width="24" height="3.5" rx="1.5" fill="${theme.squares[4]}"/>
      <text x="370" y="83" font-size="22" font-weight="700" fill="${theme.text}">${escapeXml(avgActive)}</text>
      <text x="370" y="100" font-size="11" fill="${theme.secondary}">avg per active day</text>
    </g>

    <!-- Height legend -->
    <text x="1084" y="94" font-size="10.5" fill="${theme.secondary}" text-anchor="end">Less</text>
    ${legendBars}
    <text x="1166" y="94" font-size="10.5" fill="${theme.secondary}">More</text>
    <text x="1240" y="110" font-size="10.5" fill="${theme.secondary}" text-anchor="end">height = contributions/day</text>

    <line x1="40" y1="120" x2="1240" y2="120" stroke="${theme.border}" stroke-width="1"/>

    <!-- Isometric 3D grid -->
    <g>${barsSvg.join('')}</g>

    <!-- Axis labels -->
    ${weekdayLabels}
    ${monthLabels.join('')}
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `3D Contribution Skyline: ${totalContribs} contributions, ${activeDays} active days, ${longestLen} day longest streak, ${avgActive} avg per active day${data.isSample ? ' (Sample data)' : ''}`,
    extraCss,
    body,
  });
}

/**
 * 7a. TERMINAL SECTION HEADER CARD (1280 x 72, full width)
 */
export async function renderTerminalHeaderCard({
  config,
  theme,
  mode,
  indexLabel = '01',
  command = 'ls projects/ --featured',
  rightLabel = 'PROJECTS',
}) {
  const width = 1280;
  const height = 72;
  const accent = mode === 'dark' ? theme.squares[4] : theme.squares[3];
  const promptText = `${config.username}@github:~$`;
  const cmdX = Math.round(76 + promptText.length * 8.4 + 12);
  const cursorX = Math.round(cmdX + command.length * 8.4 + 8);

  const extraCss = `
    .term-cur { animation: termBlink 1.4s steps(1, end) infinite; }
    @keyframes termBlink {
      0%, 55% { opacity: 1; }
      56%, 100% { opacity: 0.15; }
    }
    .term-sq { animation: termPop 11s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes termPop {
      0% { opacity: 0; transform: scale(0.4); }
      6% { opacity: 1; transform: scale(1.08); }
      10% { opacity: 1; transform: scale(1); }
      83% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.4); }
    }
  `;

  const body = `
    <!-- Left accent bar -->
    <rect x="20" y="20" width="5" height="32" rx="2.5" fill="${accent}"/>

    <!-- Section number -->
    <text x="40" y="42" font-size="13.5" font-weight="700" fill="${theme.secondary}">${escapeXml(indexLabel)}</text>

    <!-- Terminal prompt + command + blinking square cursor -->
    <text x="76" y="42" font-size="14" font-weight="700" fill="${accent}">${escapeXml(promptText)}</text>
    <text x="${cmdX}" y="42" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(command)}</text>
    <rect class="term-cur" x="${cursorX}" y="27" width="10" height="19" rx="2" fill="${accent}"/>

    <!-- Right label + mini squares -->
    <text x="1240" y="41" font-size="12" font-weight="700" fill="${theme.secondary}" text-anchor="end">${escapeXml(rightLabel)}</text>
    <g>
      <rect class="term-sq" x="1118" y="32" width="8" height="8" rx="2" fill="${theme.squares[1]}" style="transform-origin:1122px 36px;animation-delay:0.1s"/>
      <rect class="term-sq" x="1130" y="32" width="8" height="8" rx="2" fill="${theme.squares[2]}" style="transform-origin:1134px 36px;animation-delay:0.18s"/>
      <rect class="term-sq" x="1142" y="32" width="8" height="8" rx="2" fill="${theme.squares[3]}" style="transform-origin:1146px 36px;animation-delay:0.26s"/>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `${rightLabel}: ${command}`,
    extraCss,
    body,
  });
}

export async function renderProjectsHeaderCard({ config, theme, mode = 'dark' }) {
  return renderTerminalHeaderCard({
    config,
    theme,
    mode,
    indexLabel: '01',
    command: 'ls projects/ --featured',
    rightLabel: 'PROJECTS',
  });
}

/**
 * 7b. PROJECT CARD (630 x 252 half width, or 1280 x 216 full width)
 * Category eyebrow, status pill (PUBLIC / IN PROGRESS), repo name, description,
 * language dot, and tag pills.
 */
export async function renderProjectCard({ project, index, theme, mode, fullWidth = false }) {
  const width = fullWidth ? 1280 : 630;
  const height = fullWidth ? 216 : 252;
  const accent = mode === 'dark' ? theme.squares[4] : theme.squares[3];
  const baseDelay = fmt((index % 2) * 0.22);

  const padX = fullWidth ? 36 : 32;
  const innerRight = width - padX;
  const descMaxChars = fullWidth ? 124 : 58;
  const descMaxLines = fullWidth ? 2 : 3;

  const category = String(project.category || (project.tags || []).slice(0, 2).join(' · ') || 'PROJECT').toUpperCase();
  const status = String(project.status || 'PUBLIC').toUpperCase();
  const isBuilding = status.includes('PROGRESS') || status.includes('BUILDING');

  const statusColor = isBuilding ? accent : mode === 'dark' ? theme.secondary : theme.secondary;
  const statusDot = isBuilding ? accent : mode === 'dark' ? theme.squares[3] : theme.squares[2];
  const statusW = Math.round(status.length * 7.2 + 30);
  const statusX = innerRight - statusW;

  const descLines = wrapText(project.description, descMaxChars, descMaxLines);
  const descSvg = descLines
    .map(
      (line, i) =>
        `<text class="pr-fade" x="${padX}" y="${112 + i * 22}" font-size="13.5" font-weight="400" fill="${theme.secondary}" style="animation-delay:${fmt(baseDelay + 0.22 + i * 0.1)}s">${escapeXml(line)}</text>`
    )
    .join('\n');

  const dividerY = height - 66;
  const footerTextY = height - 30;

  // Language square-dot + name on bottom left
  const langName = project.language || (project.tags && project.tags[0]) || 'Code';
  const langWidth = 18 + langName.length * 8;

  // Tag pills flowing to the right of language dot
  const tags = project.tags || [];
  let curX = padX + langWidth + 20;
  const tagPills = [];
  tags.forEach((tag, i) => {
    const tStr = String(tag);
    const pillW = Math.round(tStr.length * 6.9 + 18);
    if (curX + pillW > innerRight - 24) return;
    const tx = curX;
    const cx = fmt(tx + pillW / 2);
    tagPills.push(
      `<g class="pr-tag" style="transform-origin:${cx}px ${footerTextY - 4}px;animation-delay:${fmt(baseDelay + 0.45 + i * 0.08)}s">
        <rect x="${tx}" y="${footerTextY - 16}" width="${pillW}" height="24" rx="5" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${cx}" y="${footerTextY}" font-size="11" font-weight="700" fill="${theme.secondary}" text-anchor="middle">${escapeXml(tStr)}</text>
      </g>`
    );
    curX += pillW + 8;
  });

  const extraCss = `
    .pr-sq, .pr-tag { animation: prPop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes prPop {
      0% { opacity: 0; transform: scale(0.4); }
      6% { opacity: 1; transform: scale(1.06); }
      10% { opacity: 1; transform: scale(1); }
      83% { opacity: 1; transform: scale(1); }
      90%, 100% { opacity: 0; transform: scale(0.45); }
    }
    .pr-fade { animation: prFade 12s ease-out infinite both; }
    @keyframes prFade {
      0% { opacity: 0; transform: translateY(4px); }
      8% { opacity: 1; transform: translateY(0); }
      83% { opacity: 1; transform: translateY(0); }
      90%, 100% { opacity: 0; transform: translateY(0); }
    }
  `;

  const body = `
    <!-- Subtle top accent line -->
    <rect x="${padX}" y="0.75" width="${fullWidth ? 180 : 120}" height="3" rx="1.5" fill="${isBuilding ? accent : theme.squares[2]}" opacity="0.85"/>

    <!-- Category eyebrow -->
    <text class="pr-fade" x="${padX}" y="38" font-size="10.5" font-weight="700" fill="${accent}" style="animation-delay:${baseDelay}s">${escapeXml(category)}</text>

    <!-- Status pill -->
    <g class="pr-fade" style="animation-delay:${fmt(baseDelay + 0.12)}s">
      <rect x="${statusX}" y="22" width="${statusW}" height="24" rx="12" fill="${theme.squares[0]}" stroke="${isBuilding ? accent : theme.border}" stroke-width="1"/>
      <rect x="${statusX + 10}" y="31" width="6" height="6" rx="1.5" fill="${statusDot}"/>
      <text x="${statusX + 22}" y="38" font-size="10" font-weight="700" fill="${statusColor}">${escapeXml(status)}</text>
    </g>

    <!-- Repo title -->
    <text class="pr-fade" x="${padX}" y="72" font-size="${fullWidth ? 22 : 18}" font-weight="700" fill="${theme.text}" style="animation-delay:${fmt(baseDelay + 0.06)}s">${escapeXml(project.name)}</text>

    <!-- External arrow -->
    <g transform="translate(${innerRight - 18}, 55)" fill="none" stroke="${theme.secondary}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 13 13 5"/>
      <path d="M6.5 5H13v6.5"/>
    </g>

    <line x1="${padX}" y1="86" x2="${innerRight}" y2="86" stroke="${theme.border}" stroke-width="1"/>

    <!-- Description -->
    ${descSvg}

    <!-- Bottom divider -->
    <line x1="${padX}" y1="${dividerY}" x2="${innerRight}" y2="${dividerY}" stroke="${theme.border}" stroke-width="1"/>

    <!-- Language dot & tags -->
    <g class="pr-fade" style="animation-delay:${fmt(baseDelay + 0.38)}s">
      <rect x="${padX}" y="${footerTextY - 10}" width="11" height="11" rx="2.5" fill="${accent}"/>
      <text x="${padX + 18}" y="${footerTextY}" font-size="12.5" font-weight="700" fill="${theme.text}">${escapeXml(langName)}</text>
    </g>
    ${tagPills.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `${status} project ${project.name}: ${project.description}`,
    extraCss,
    body,
  });
}

/**
 * 8. LINK BUTTON CARD (304 x 96, rendered at 23% width in README)
 * Small button with logo, label, handle, and mini square ripple.
 */
export async function renderLinkCard({ link, index, theme, mode }) {
  const width = 304;
  const height = 96;
  const accent = mode === 'dark' ? theme.squares[4] : theme.squares[3];
  const baseDelay = fmt(index * 0.14);

  const iconSvg = renderIcon(link.icon || link.label, {
    x: 32,
    y: 34,
    size: 28,
    color: accent,
  });

  const handle = link.handle || link.url.replace(/^https?:\/\/(www\.)?/, '');
  const handleFontSize = handle.length > 24 ? 9.8 : handle.length > 18 ? 11 : 12;

  const miniSquares = [1, 2, 3]
    .map((lvl, i) => {
      const x = 250 + i * 12;
      const y = 18;
      return `<rect class="lk-sq" x="${x}" y="${y}" width="8" height="8" rx="2" fill="${theme.squares[lvl]}" style="transform-origin:${x + 4}px ${y + 4}px;animation-delay:${fmt(baseDelay + 0.25 + i * 0.08)}s"/>`;
    })
    .join('');

  const extraCss = `
    .lk-ico, .lk-sq { animation: lkPop 11s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes lkPop {
      0% { opacity: 0; transform: scale(0.45); }
      7% { opacity: 1; transform: scale(1.06); }
      11% { opacity: 1; transform: scale(1); }
      83% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.5); }
    }
    .lk-txt { animation: lkFade 11s ease-out infinite both; }
    @keyframes lkFade {
      0% { opacity: 0; transform: translateX(4px); }
      9% { opacity: 1; transform: translateX(0); }
      83% { opacity: 1; transform: translateX(0); }
      91%, 100% { opacity: 0; transform: translateX(0); }
    }
  `;

  const body = `
    <!-- Icon square tile -->
    <g class="lk-ico" style="transform-origin:46px 48px;animation-delay:${baseDelay}s">
      <rect x="18" y="20" width="56" height="56" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
      ${iconSvg}
    </g>

    <!-- Label & handle -->
    <g class="lk-txt" style="animation-delay:${fmt(baseDelay + 0.14)}s">
      <text x="88" y="45" font-size="15.5" font-weight="700" fill="${theme.text}">${escapeXml(link.label)}</text>
      <text x="88" y="66" font-size="${handleFontSize}" font-weight="400" fill="${theme.secondary}">${escapeXml(handle)}</text>
    </g>

    ${miniSquares}
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `${link.label}: ${handle}`,
    extraCss,
    body,
  });
}

/**
 * 9. FOOTER CARD (1280 x 104, full width)
 * "$ git push origin main", a bar of squares filling up, then "Everything up-to-date".
 */
export async function renderFooterCard({ config, theme, mode }) {
  const width = 1280;
  const height = 104;
  const cmd = config.footer?.command || 'git push origin main';
  const status = config.footer?.status || 'Everything up-to-date';
  const accent = mode === 'dark' ? theme.squares[4] : theme.squares[3];

  const barCount = 32;
  const sq = 14;
  const gap = 5;
  const step = sq + gap; // 19 -> 603px
  const barStartX = 316;
  const barY = 45;

  const baseBar = [];
  const fillBar = [];
  for (let i = 0; i < barCount; i++) {
    const x = fmt(barStartX + i * step);
    const cx = fmt(x + sq / 2);
    const cy = fmt(barY + sq / 2);
    const shadeIdx = i < 8 ? 1 : i < 16 ? 2 : i < 25 ? 3 : 4;
    const delay = fmt(0.2 + i * 0.055);

    baseBar.push(
      `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[0]}"/>`
    );
    fillBar.push(
      `<rect class="ft-sq" x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[shadeIdx]}" style="transform-origin:${cx}px ${cy}px;animation-delay:${delay}s"/>`
    );
  }

  const doneDelay = fmt(0.2 + barCount * 0.055 + 0.08);

  const extraCss = `
    .ft-sq { animation: ftFill 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    @keyframes ftFill {
      0% { opacity: 0; transform: scale(0.3); }
      5% { opacity: 1; transform: scale(1.12); }
      9% { opacity: 1; transform: scale(1); }
      82% { opacity: 1; transform: scale(1); }
      90%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .ft-done { animation: ftDone 10s ease-out infinite both; }
    @keyframes ftDone {
      0% { opacity: 0; transform: translateX(-6px); }
      8% { opacity: 1; transform: translateX(0); }
      68% { opacity: 1; transform: translateX(0); }
      78%, 100% { opacity: 0; transform: translateX(0); }
    }
  `;

  const body = `
    <!-- Command -->
    <text x="40" y="57" font-size="14.5" font-weight="700" fill="${accent}">$</text>
    <text x="58" y="57" font-size="14.5" font-weight="700" fill="${theme.text}">${escapeXml(cmd)}</text>

    <!-- Progress bar slot -->
    <rect x="${barStartX - 10}" y="${barY - 9}" width="${barCount * step - gap + 20}" height="${sq + 18}" rx="8" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.2"/>
    <g>${baseBar.join('')}</g>
    <g>${fillBar.join('')}</g>

    <!-- Completion status -->
    <g class="ft-done" style="animation-delay:${doneDelay}s">
      <rect x="964" y="43" width="18" height="18" rx="4.5" fill="${accent}"/>
      <path d="M968.5 52.2l3 3 6-6.2" fill="none" stroke="${theme.card}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="992" y="57" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(status)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `${cmd} — ${status}`,
    extraCss,
    body,
  });
}
