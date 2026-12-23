import { useState, useRef, useEffect, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  getPointerCoords,
  toPixel,
  CLASS_COLORS,
  makeMoonsDataset,
  makeCirclesDataset,
  mulberry32,
  PALETTE,
} from '../canvasUtils';

const RANGE = 5;

function makeNoisyMoons(seed = 13) {
  const rng = mulberry32(seed + 99);
  const base = makeMoonsDataset(seed, 30).map((p) => ({ x: p.x, y: p.y }));
  for (let i = 0; i < 8; i++) {
    base.push({ x: (rng() - 0.5) * 8.6, y: (rng() - 0.5) * 8.6 });
  }
  return base;
}

function makeNoisyRings(seed = 11) {
  const rng = mulberry32(seed + 77);
  const base = makeCirclesDataset(seed, 30).map((p) => ({ x: p.x, y: p.y }));
  for (let i = 0; i < 7; i++) {
    base.push({ x: (rng() - 0.5) * 8.6, y: (rng() - 0.5) * 8.6 });
  }
  return base;
}

function runDBSCAN(pts, eps, minPts) {
  const n = pts.length;
  const labels = new Array(n).fill(-1);
  const types = new Array(n).fill('noise'); // 'core' | 'border' | 'noise'
  const visited = new Array(n).fill(false);

  const nbrsOf = (i) => {
    const out = [];
    for (let j = 0; j < n; j++) {
      if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) <= eps) out.push(j);
    }
    return out;
  };

  let cid = 0;
  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    const nbrs = nbrsOf(i);
    if (nbrs.length < minPts) continue;
    types[i] = 'core';
    labels[i] = cid;
    const q = [...nbrs];
    while (q.length) {
      const j = q.shift();
      if (!visited[j]) {
        visited[j] = true;
        const jn = nbrsOf(j);
        if (jn.length >= minPts) {
          types[j] = 'core';
          for (const k of jn) if (!q.includes(k)) q.push(k);
        }
      }
      if (labels[j] === -1) {
        labels[j] = cid;
        if (types[j] !== 'core') types[j] = 'border';
      }
    }
    cid++;
  }
  return { labels, types, numClusters: cid };
}

export default function DBSCANLab() {
  const [preset, setPreset] = useState('moons');
  const [seed, setSeed] = useState(13);
  const [eps, setEps] = useState(0.85);
  const [minPts, setMinPts] = useState(4);
  const [hoverIdx, setHoverIdx] = useState(-1);
  const [width, setWidth] = useState(640);

  const boxRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = useMemo(() => {
    return preset === 'rings' ? makeNoisyRings(seed) : makeNoisyMoons(seed);
  }, [preset, seed]);

  const res = useMemo(() => runDBSCAN(pts, eps, minPts), [pts, eps, minPts]);
  const noiseCount = res.types.filter((t) => t === 'noise').length;
  const coreCount = res.types.filter((t) => t === 'core').length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(430, Math.max(300, width * 0.6)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, true);

    const sx = width / (2 * RANGE);
    const sy = height / (2 * RANGE);

    // Draw hover ε-neighborhood circle
    if (hoverIdx >= 0 && pts[hoverIdx]) {
      const hp = toPixel(pts[hoverIdx].x, pts[hoverIdx].y, width, height, RANGE);
      const col = res.labels[hoverIdx] >= 0 ? CLASS_COLORS[res.labels[hoverIdx] % CLASS_COLORS.length] : PALETTE.rose;
      ctx.save();
      ctx.fillStyle = `${col}20`;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(hp.px, hp.py, eps * sx, eps * sy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    pts.forEach((p, i) => {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      const lbl = res.labels[i];
      const tp = res.types[i];
      if (tp === 'noise') {
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(px - 4.5, py - 4.5);
        ctx.lineTo(px + 4.5, py + 4.5);
        ctx.moveTo(px + 4.5, py - 4.5);
        ctx.lineTo(px - 4.5, py + 4.5);
        ctx.stroke();
      } else {
        const col = CLASS_COLORS[lbl % CLASS_COLORS.length];
        ctx.beginPath();
        ctx.arc(px, py, tp === 'core' ? 6.2 : 5.2, 0, Math.PI * 2);
        if (tp === 'core') {
          ctx.fillStyle = col;
          ctx.fill();
          ctx.strokeStyle = '#070C17';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          ctx.fillStyle = '#070C17';
          ctx.fill();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }
    });
  }, [pts, res, eps, hoverIdx, width]);

  const handleMove = (e) => {
    const c = getPointerCoords(e, canvasRef.current, RANGE);
    let best = -1;
    let bd = 18;
    pts.forEach((p, i) => {
      const pp = toPixel(p.x, p.y, c.w, c.h, RANGE);
      const d = Math.hypot(pp.px - c.px, pp.py - c.py);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    setHoverIdx(best);
  };

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Density Reachability Explorer</div>
          <div className="lab-hint">Hover any point to inspect its live ε-radius circle</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas
            ref={canvasRef}
            onPointerMove={handleMove}
            onPointerLeave={() => setHoverIdx(-1)}
          />
        </div>
        <div className="lab-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.cyan, borderRadius: '50%' }} />
            Core Point (≥ minPts)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ border: `2px solid ${PALETTE.cyan}`, borderRadius: '50%' }} />
            Border Point
          </span>
          <span className="legend-item">✕ Noise Outlier</span>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Density Parameters</div>
        <ToggleGroup
          label="Non-Convex Dataset"
          value={preset}
          onChange={setPreset}
          options={[
            { label: 'Moons', value: 'moons' },
            { label: 'Rings', value: 'rings' },
          ]}
        />
        <SliderControl
          label="Radius ε (Epsilon)"
          value={eps}
          min={0.3}
          max={2.0}
          step={0.05}
          onChange={setEps}
          displayValue={eps.toFixed(2)}
        />
        <SliderControl label="Min Points (minPts)" value={minPts} min={2} max={10} step={1} onChange={setMinPts} />
        <div className="metrics-grid cols-3">
          <MetricTile label="Clusters" value={res.numClusters} color={PALETTE.mint} />
          <MetricTile label="Core Pts" value={coreCount} color={PALETTE.cyan} />
          <MetricTile label="Noise" value={noiseCount} color={PALETTE.rose} />
        </div>
        <button type="button" className="lab-btn" onClick={() => setSeed((s) => s + 9)}>
          <Sparkles size={14} /> Regenerate
        </button>
        <div className="lab-callout">
          <strong>Watch closely:</strong> Unlike K-Means, DBSCAN cleanly separates both Moons AND Rings while marking scattered outliers with ✕ automatically!
        </div>
      </aside>
    </div>
  );
}
