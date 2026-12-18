import { access, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderContributions3DCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeaderCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard,
  renderTerminalHeaderCard,
} from './lib/cards.mjs';
import { buildPortraitMatrix } from './lib/portrait.mjs';
import { buildSampleData } from './lib/sample-data.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(__dirname, 'config.json');
const DATA_PATH = resolve(__dirname, 'data', 'github.json');
const CARDS_DIR = resolve(__dirname, 'cards');
const README_PATH = resolve(ROOT, 'README.md');

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function loadGitHubData(username) {
  try {
    await access(DATA_PATH);
    const raw = await readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    console.log(`Using fetched GitHub data from profile/data/github.json (fetchedAt: ${parsed.fetchedAt || 'unknown'}).`);
    return parsed;
  } catch {
    console.log('No profile/data/github.json found — rendering Stats, Languages, and Streak with clearly labeled sample data.');
    return buildSampleData(username);
  }
}

function pictureTag(name, alt, width) {
  const dark = `profile/cards/${name}-dark.svg`;
  const light = `profile/cards/${name}-light.svg`;
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${dark}"><source media="(prefers-color-scheme: light)" srcset="${light}"><img alt="${escapeAttr(alt)}" src="${light}" width="${width}"></picture>`;
}

function linkedPictureTag(url, name, alt, width) {
  return `<a href="${escapeAttr(url)}">${pictureTag(name, alt, width)}</a>`;
}

function buildReadme(config, data) {
  const lines = [];
  const sampleNote = data.isSample ? ' (Sample data)' : '';

  // 1. Header
  lines.push(
    `<p align="center">\n  ${pictureTag(
      'header',
      `${config.name} — ${config.role} (${config.location})`,
      '100%'
    )}\n</p>`
  );

  // 2. About
  lines.push(
    `<p align="center">\n  ${pictureTag(
      'about',
      `About ${config.name} — git log timeline`,
      '100%'
    )}\n</p>`
  );

  // 3. Stack
  lines.push(
    `<p align="center">\n  ${pictureTag(
      'stack',
      `Tech Stack: ${(config.stack || []).map((s) => s.name).join(', ')}`,
      '100%'
    )}\n</p>`
  );

  // 4 & 5. Stats + Languages pair (49% each)
  lines.push(
    `<p align="center">\n  ${pictureTag(
      'stats',
      `GitHub Stats for ${config.username}${sampleNote}`,
      '49%'
    )}&nbsp;${pictureTag(
      'languages',
      `Top Languages for ${config.username}${sampleNote}`,
      '49%'
    )}\n</p>`
  );

  // 6. Streak + 3D Contributions Skyline
  lines.push(
    `<p align="center">\n  ${pictureTag(
      'streak',
      `GitHub Contribution Streak for ${config.username}${sampleNote}`,
      '100%'
    )}\n</p>`
  );

  lines.push(
    `<p align="center">\n  ${pictureTag(
      'contributions-3d',
      `3D Contribution Skyline for ${config.username}${sampleNote}`,
      '100%'
    )}\n</p>`
  );

  // 7. Projects heading + project card pairs (49% each, wrapped in links)
  lines.push(
    `<p align="center">\n  ${pictureTag(
      'projects-header',
      `Selected Projects (${(config.projects || []).length} repositories)`,
      '100%'
    )}\n</p>`
  );

  const projects = config.projects || [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2);
    const rendered = pair
      .map((proj, offset) =>
        linkedPictureTag(
          proj.url,
          `project-${i + offset}`,
          `${proj.name}: ${proj.description}`,
          '49%'
        )
      )
      .join('&nbsp;');
    lines.push(`<p align="center">\n  ${rendered}\n</p>`);
  }

  // 7b. In Progress / Building section
  const building = config.building || [];
  if (building.length > 0) {
    lines.push(
      `<p align="center">\n  ${pictureTag(
        'building-header',
        `In Progress (${building.length} project${building.length === 1 ? '' : 's'})`,
        '100%'
      )}\n</p>`
    );

    if (building.length === 1) {
      const b = building[0];
      lines.push(
        `<p align="center">\n  ${linkedPictureTag(
          b.url,
          'building-0',
          `${b.name} (in progress): ${b.description}`,
          '100%'
        )}\n</p>`
      );
    } else {
      for (let i = 0; i < building.length; i += 2) {
        const pair = building.slice(i, i + 2);
        const rendered = pair
          .map((proj, offset) =>
            linkedPictureTag(
              proj.url,
              `building-${i + offset}`,
              `${proj.name} (in progress): ${proj.description}`,
              '49%'
            )
          )
          .join('&nbsp;');
        lines.push(`<p align="center">\n  ${rendered}\n</p>`);
      }
    }
  }

  // 8. Links (23% each, wrapped in links)
  const links = config.links || [];
  if (links.length > 0) {
    const renderedLinks = links
      .map((link, idx) =>
        linkedPictureTag(
          link.url,
          `link-${idx}`,
          `${link.label} (${link.handle || link.url})`,
          '23%'
        )
      )
      .join('&nbsp;');
    lines.push(`<p align="center">\n  ${renderedLinks}\n</p>`);
  }

  // 9. Footer
  lines.push(
    `<p align="center">\n  ${pictureTag(
      'footer',
      `${config.footer?.command || 'git push origin main'} — ${config.footer?.status || 'Everything up-to-date'}`,
      '100%'
    )}\n</p>`
  );

  return lines.join('\n\n') + '\n';
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const data = await loadGitHubData(config.username);

  const avatarPath = resolve(ROOT, config.avatar || 'profile/avatar.jpg');
  const portraitMatrix = await buildPortraitMatrix(avatarPath, {
    size: 40,
    crop: config.avatarCrop,
  });

  await mkdir(CARDS_DIR, { recursive: true });
  // Remove stale SVG files before rendering fresh ones
  const existingFiles = await readdir(CARDS_DIR);
  for (const file of existingFiles) {
    if (file.endsWith('.svg')) {
      await rm(resolve(CARDS_DIR, file));
    }
  }

  const generatedFiles = [];
  const modes = ['light', 'dark'];

  for (const mode of modes) {
    const theme = config.colors[mode];

    const outputs = [
      ['header', await renderHeaderCard({ config, theme, mode, portraitMatrix })],
      ['about', await renderAboutCard({ config, theme, mode })],
      ['stack', await renderStackCard({ config, theme, mode })],
      ['stats', await renderStatsCard({ config, theme, mode, data })],
      ['languages', await renderLanguagesCard({ theme, mode, data })],
      ['streak', await renderStreakCard({ theme, mode, data })],
      ['contributions-3d', await renderContributions3DCard({ theme, mode, data })],
      ['projects-header', await renderProjectsHeaderCard({ config, theme, mode })],
      ['footer', await renderFooterCard({ config, theme, mode })],
    ];

    const building = config.building || [];
    if (building.length > 0) {
      outputs.push([
        'building-header',
        await renderTerminalHeaderCard({
          config,
          theme,
          mode,
          indexLabel: '02',
          command: 'git checkout in-progress',
          rightLabel: 'BUILDING',
        }),
      ]);
      for (let i = 0; i < building.length; i++) {
        outputs.push([
          `building-${i}`,
          await renderProjectCard({
            project: building[i],
            index: i,
            theme,
            mode,
            fullWidth: building.length === 1,
          }),
        ]);
      }
    }

    for (let i = 0; i < (config.projects || []).length; i++) {
      outputs.push([
        `project-${i}`,
        await renderProjectCard({
          project: config.projects[i],
          index: i,
          theme,
          mode,
        }),
      ]);
    }

    for (let i = 0; i < (config.links || []).length; i++) {
      outputs.push([
        `link-${i}`,
        await renderLinkCard({
          link: config.links[i],
          index: i,
          theme,
          mode,
        }),
      ]);
    }

    for (const [name, svg] of outputs) {
      const filename = `${name}-${mode}.svg`;
      await writeFile(resolve(CARDS_DIR, filename), svg, 'utf8');
      generatedFiles.push(filename);
    }
  }

  const readme = buildReadme(config, data);
  await writeFile(README_PATH, readme, 'utf8');

  console.log(`Rendered ${generatedFiles.length} SVG cards into profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error('Render failed:', err);
  process.exit(1);
});
