import sharp from 'sharp';

/**
 * Loads the avatar image with sharp, crops to the face, resizes to 40x40,
 * segments out the plain background into empty cells (level = -1), and
 * quantizes foreground pixels into 7 luminance levels (0 = darkest .. 6 = brightest).
 */
export async function buildPortraitMatrix(avatarPath, { size = 40, crop } = {}) {
  const image = sharp(avatarPath).rotate();
  const meta = await image.metadata();
  const imgW = meta.width || 400;
  const imgH = meta.height || 400;

  // Default face-centered square crop (configurable via config.json if desired)
  const cropFrac = {
    left: crop?.left ?? 0.1,
    top: crop?.top ?? 0.02,
    size: crop?.size ?? 0.8,
  };

  const minDim = Math.min(imgW, imgH);
  const extractSize = Math.max(16, Math.min(minDim, Math.round(minDim * cropFrac.size)));
  const extractLeft = Math.max(
    0,
    Math.min(imgW - extractSize, Math.round((imgW - minDim) / 2 + minDim * cropFrac.left))
  );
  const extractTop = Math.max(
    0,
    Math.min(imgH - extractSize, Math.round(minDim * cropFrac.top))
  );

  const { data } = await image
    .extract({ left: extractLeft, top: extractTop, width: extractSize, height: extractSize })
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgbAt = (x, y) => {
    const idx = (y * size + x) * 3;
    return [data[idx], data[idx + 1], data[idx + 2]];
  };

  const colorDist = (a, b) =>
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // Estimate plain studio background from top-left and top-right corner patches
  const bgSamples = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 7; x++) {
      bgSamples.push(rgbAt(x, y));
      bgSamples.push(rgbAt(size - 1 - x, y));
    }
  }
  const bgRef = [
    bgSamples.reduce((s, c) => s + c[0], 0) / bgSamples.length,
    bgSamples.reduce((s, c) => s + c[1], 0) / bgSamples.length,
    bgSamples.reduce((s, c) => s + c[2], 0) / bgSamples.length,
  ];

  // Flood-fill plain background from top & upper-side borders
  const isBg = new Uint8Array(size * size);
  const queue = [];

  const trySeed = (x, y) => {
    const pos = y * size + x;
    if (isBg[pos]) return;
    const c = rgbAt(x, y);
    if (colorDist(c, bgRef) <= 55) {
      isBg[pos] = 1;
      queue.push([x, y]);
    }
  };

  for (let x = 0; x < size; x++) trySeed(x, 0);
  for (let y = 0; y < Math.floor(size * 0.78); y++) {
    trySeed(0, y);
    trySeed(size - 1, y);
  }

  let head = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    const curRgb = rgbAt(cx, cy);

    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      const npos = ny * size + nx;
      if (isBg[npos]) continue;

      const nRgb = rgbAt(nx, ny);
      const [r, g, b] = nRgb;

      // Guard warm skin tones, dark suit/hair, and bright white shirt collar
      const isWarmSkin = r - b > 16 && r > 95;
      const isDarkForeground = r < 72 && g < 72 && b < 80;
      const isBrightShirt = r > 185 && g > 180 && b > 175;
      if (isWarmSkin || isDarkForeground || isBrightShirt) continue;

      if (colorDist(nRgb, curRgb) <= 28 && colorDist(nRgb, bgRef) <= 72) {
        isBg[npos] = 1;
        queue.push([nx, ny]);
      }
    }
  }

  // Compute perceptual luminance for foreground pixels
  const lumGrid = new Float32Array(size * size);
  const fgLums = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pos = y * size + x;
      const [r, g, b] = rgbAt(x, y);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lumGrid[pos] = lum;
      if (!isBg[pos]) fgLums.push(lum);
    }
  }

  fgLums.sort((a, b) => a - b);
  const lo = fgLums.length ? fgLums[Math.floor(fgLums.length * 0.03)] : 0;
  const hi = fgLums.length ? fgLums[Math.floor(fgLums.length * 0.97)] : 255;
  const span = Math.max(1, hi - lo);

  // Return 2D matrix of -1 (empty background) or 0..6 (darkest .. brightest)
  const matrix = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const pos = y * size + x;
      if (isBg[pos]) {
        row.push(-1);
      } else {
        const norm = Math.max(0, Math.min(1, (lumGrid[pos] - lo) / span));
        // Gentle gamma to preserve facial shadow/highlight contrast across 7 bins
        const shaped = Math.pow(norm, 0.92);
        const level = Math.max(0, Math.min(6, Math.round(shaped * 6)));
        row.push(level);
      }
    }
    matrix.push(row);
  }

  return matrix;
}
