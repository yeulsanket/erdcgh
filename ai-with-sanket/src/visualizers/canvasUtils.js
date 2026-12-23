// Shared Canvas2D, math, color, and synthetic dataset utilities for all interactive labs

export const PALETTE = {
  bg: '#070C17',
  grid: 'rgba(53, 216, 255, 0.08)',
  axis: 'rgba(148, 163, 184, 0.3)',
  cyan: '#35D8FF',
  blue: '#287BFF',
  mint: '#22E5A8',
  rose: '#FF4D6A',
  amber: '#FFB547',
  violet: '#B27CFF',
  text: '#E2ECFF',
  muted: '#7B90B4',
};

export const CLASS_COLORS = ['#35D8FF', '#FF4D6A', '#22E5A8', '#FFB547', '#B27CFF'];

export function setupCanvas(canvas, width, height) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function drawGrid(ctx, width, height, step = 48, showAxes = true) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  if (showAxes) {
    ctx.strokeStyle = PALETTE.axis;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, height / 2 + 0.5);
    ctx.lineTo(width, height / 2 + 0.5);
    ctx.moveTo(width / 2 + 0.5, 0);
    ctx.lineTo(width / 2 + 0.5, height);
    ctx.stroke();
  }
}

export function getPointerCoords(e, canvas, range = 5) {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const nx = (px / rect.width) * 2 * range - range;
  const ny = range - (py / rect.height) * 2 * range;
  return { px, py, x: nx, y: ny, w: rect.width, h: rect.height };
}

export function toPixel(x, y, w, h, range = 5) {
  return {
    px: ((x + range) / (2 * range)) * w,
    py: ((range - y) / (2 * range)) * h,
  };
}

// Seeded PRNG for deterministic datasets
export function mulberry32(seed = 42) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randNormal(rng) {
  const u1 = Math.max(rng(), 1e-9);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function sigmoid(z) {
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Hex to RGB
export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Interpolate color between Rose (0) -> Dark Navy (0.5) -> Cyan (1)
export function probToRgba(p, alpha = 0.42) {
  const t = clamp(p, 0, 1);
  if (t >= 0.5) {
    const u = (t - 0.5) * 2;
    const r = Math.round(14 + (53 - 14) * u);
    const g = Math.round(24 + (216 - 24) * u);
    const b = Math.round(44 + (255 - 44) * u);
    return `rgba(${r},${g},${b},${alpha})`;
  } else {
    const u = (0.5 - t) * 2;
    const r = Math.round(14 + (255 - 14) * u);
    const g = Math.round(24 + (77 - 24) * u);
    const b = Math.round(44 + (106 - 44) * u);
    return `rgba(${r},${g},${b},${alpha})`;
  }
}

export function makeBlobsDataset(seed = 7, perClass = 22) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < perClass; i++) {
    pts.push({ x: -1.7 + randNormal(rng) * 0.9, y: -1.2 + randNormal(rng) * 0.9, label: 0 });
    pts.push({ x: 1.7 + randNormal(rng) * 0.9, y: 1.3 + randNormal(rng) * 0.9, label: 1 });
  }
  return pts;
}

export function makeCirclesDataset(seed = 11, perClass = 28) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < perClass; i++) {
    const a1 = rng() * Math.PI * 2;
    const r1 = 0.6 + rng() * 1.1;
    pts.push({ x: Math.cos(a1) * r1, y: Math.sin(a1) * r1, label: 0 });
    const a2 = rng() * Math.PI * 2;
    const r2 = 2.6 + rng() * 1.0;
    pts.push({ x: Math.cos(a2) * r2, y: Math.sin(a2) * r2, label: 1 });
  }
  return pts;
}

export function makeXORDataset(seed = 19, perQuad = 12) {
  const rng = mulberry32(seed);
  const pts = [];
  const quads = [
    [-2.1, 2.1, 0],
    [2.1, -2.1, 0],
    [2.1, 2.1, 1],
    [-2.1, -2.1, 1],
  ];
  for (const [cx, cy, label] of quads) {
    for (let i = 0; i < perQuad; i++) {
      pts.push({
        x: cx + randNormal(rng) * 0.8,
        y: cy + randNormal(rng) * 0.8,
        label,
      });
    }
  }
  return pts;
}

export function makeSpiralDataset(seed = 23, perClass = 36) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < perClass; i++) {
      const r = (i / perClass) * 4.0 + 0.3;
      const t = (1.75 * i) / perClass * 2 * Math.PI + (c === 0 ? 0 : Math.PI);
      pts.push({
        x: r * Math.sin(t) + randNormal(rng) * 0.16,
        y: r * Math.cos(t) + randNormal(rng) * 0.16,
        label: c,
      });
    }
  }
  return pts;
}

export function makeMoonsDataset(seed = 13, perMoon = 34) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < perMoon; i++) {
    const t = (i / (perMoon - 1)) * Math.PI;
    pts.push({
      x: Math.cos(t) * 2.3 - 0.8 + randNormal(rng) * 0.22,
      y: Math.sin(t) * 2.0 - 0.5 + randNormal(rng) * 0.22,
      label: 0,
    });
    pts.push({
      x: Math.cos(t) * 2.3 + 0.9 + randNormal(rng) * 0.22,
      y: -Math.sin(t) * 2.0 + 0.6 + randNormal(rng) * 0.22,
      label: 1,
    });
  }
  return pts;
}

// Draw small SVG-style sparkline / loss chart on canvas
export function drawLossChart(ctx, width, height, values, color = PALETTE.cyan, label = 'Loss') {
  ctx.fillStyle = '#060B15';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const y = (height / 4) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText(label.toUpperCase(), 10, 15);

  if (!values || values.length < 2) return;

  const padX = 10;
  const padTop = 24;
  const padBot = 12;
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const span = Math.max(maxV - minV, 1e-6);

  ctx.fillStyle = color;
  ctx.textAlign = 'right';
  ctx.fillText(values[values.length - 1].toFixed(3), width - 10, 15);
  ctx.textAlign = 'left';

  ctx.beginPath();
  values.forEach((v, i) => {
    const x = padX + (i / (values.length - 1)) * (width - padX * 2);
    const y = padTop + (1 - (v - minV) / span) * (height - padTop - padBot);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  const lastX = width - padX;
  const lastY = padTop + (1 - (values[values.length - 1] - minV) / span) * (height - padTop - padBot);
  ctx.lineTo(lastX, height - padBot);
  ctx.lineTo(padX, height - padBot);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, padTop, 0, height - padBot);
  const [r, g, b] = hexToRgb(color);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.28)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0.0)`);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(lastX, lastY, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
