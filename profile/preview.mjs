import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function renderReadmeStack(config, mode) {
  const img = (name, alt, width) =>
    `<img src="/profile/cards/${name}-${mode}.svg" alt="${alt.replace(/"/g, '&quot;')}" style="width:${width};height:auto;display:inline-block;vertical-align:top;">`;
  const linked = (url, name, alt, width) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;width:${width};">${img(name, alt, '100%')}</a>`;

  const projects = config.projects || [];
  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2);
    projectRows.push(
      `<div class="row pair">${pair
        .map((p, o) => linked(p.url, `project-${i + o}`, p.name, '49%'))
        .join('')}</div>`
    );
  }

  const building = config.building || [];
  const buildingRows =
    building.length === 0
      ? ''
      : `<div class="row">${img('building-header', 'In Progress', '100%')}</div>` +
        (building.length === 1
          ? `<div class="row">${linked(building[0].url, 'building-0', building[0].name, '100%')}</div>`
          : `<div class="row pair">${building.map((b, idx) => linked(b.url, `building-${idx}`, b.name, '49%')).join('')}</div>`);

  const links = config.links || [];
  const linksRow = `<div class="row links">${links
    .map((l, idx) => linked(l.url, `link-${idx}`, l.label, '23.5%'))
    .join('')}</div>`;

  return `
    <div class="gh-frame gh-${mode}">
      <div class="gh-bar">
        <span class="gh-file">${config.username} <span>/</span> <strong>README.md</strong></span>
        <span class="gh-badge">${mode.toUpperCase()} MODE · 896px GitHub width</span>
      </div>
      <div class="gh-body">
        <div class="row">${img('header', config.name, '100%')}</div>
        <div class="row">${img('about', 'About timeline', '100%')}</div>
        <div class="row">${img('stack', 'Tech Stack', '100%')}</div>
        <div class="row pair">
          ${img('stats', 'GitHub Stats', '49%')}
          ${img('languages', 'Top Languages', '49%')}
        </div>
        <div class="row">${img('streak', 'Contribution Streak', '100%')}</div>
        <div class="row">${img('contributions-3d', '3D Contribution Skyline', '100%')}</div>
        <div class="row">${img('projects-header', 'Selected Projects', '100%')}</div>
        ${projectRows.join('\n')}
        ${buildingRows}
        ${linksRow}
        <div class="row">${img('footer', 'Footer', '100%')}</div>
      </div>
    </div>
  `;
}

async function buildHtml() {
  const config = JSON.parse(await readFile(resolve(__dirname, 'config.json'), 'utf8'));
  const lightPane = renderReadmeStack(config, 'light');
  const darkPane = renderReadmeStack(config, 'dark');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${config.username} — GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #161b22;
      color: #e6edf3;
      padding: 24px 16px 64px;
    }
    .toolbar {
      max-width: 928px;
      margin: 0 auto 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: #0d1117;
      border: 1px solid #30363d;
      border-radius: 10px;
      padding: 12px 16px;
    }
    .toolbar h1 {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
    }
    .controls {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      background: #21262d;
      color: #e6edf3;
      border: 1px solid #30363d;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 13px;
      cursor: pointer;
    }
    button.active {
      background: #e1141a;
      border-color: #ff5a5e;
      color: #fff;
      font-weight: 600;
    }
    .stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 32px;
    }
    .gh-frame {
      width: 100%;
      max-width: 928px; /* 896px GitHub README content + 16px padding each side */
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    }
    .gh-light {
      background: #ffffff;
      color: #1f2328;
      border: 1px solid #d0d7de;
    }
    .gh-dark {
      background: #0d1117;
      color: #e6edf3;
      border: 1px solid #30363d;
    }
    .gh-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 16px;
      font-size: 12px;
      border-bottom: 1px solid currentColor;
    }
    .gh-light .gh-bar {
      background: #f6f8fa;
      border-bottom-color: #d0d7de;
      color: #656d76;
    }
    .gh-dark .gh-bar {
      background: #161b22;
      border-bottom-color: #30363d;
      color: #8b949e;
    }
    .gh-bar strong { color: inherit; }
    .gh-badge {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
    }
    .gh-body {
      max-width: 896px;
      margin: 0 auto;
      padding: 20px 16px 24px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .row {
      width: 100%;
      display: flex;
      justify-content: center;
    }
    .row.pair {
      justify-content: space-between;
    }
    .row.links {
      justify-content: space-between;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>${config.username} — Profile README Preview</h1>
    <div class="controls">
      <button id="btn-both" class="active" onclick="setView('both')">Light &amp; Dark</button>
      <button id="btn-light" onclick="setView('light')">Light Only</button>
      <button id="btn-dark" onclick="setView('dark')">Dark Only</button>
      <button onclick="restart()">Replay Animations</button>
    </div>
  </div>
  <div class="stage">
    <div id="pane-light" style="width:100%;display:flex;justify-content:center;">${lightPane}</div>
    <div id="pane-dark" style="width:100%;display:flex;justify-content:center;">${darkPane}</div>
  </div>
  <script>
    function setView(mode) {
      document.getElementById('pane-light').classList.toggle('hidden', mode === 'dark');
      document.getElementById('pane-dark').classList.toggle('hidden', mode === 'light');
      ['both', 'light', 'dark'].forEach(m => {
        document.getElementById('btn-' + m).classList.toggle('active', m === mode);
      });
    }
    function restart() {
      const t = Date.now();
      document.querySelectorAll('img').forEach(img => {
        const base = img.src.split('?')[0];
        img.src = base + '?t=' + t;
      });
    }
  </script>
</body>
</html>`;
}

const server = createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const html = await buildHtml();
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    const safeRel = urlPath.replace(/^\/+/, '');
    const fullPath = resolve(ROOT, safeRel);
    if (!fullPath.startsWith(ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    const buf = await readFile(fullPath);
    const ext = extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(buf);
  } catch {
    res.writeHead(404);
    res.end('Not Found');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://localhost:${PORT}`);
});
