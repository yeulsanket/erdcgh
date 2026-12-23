import { useState, useRef, useEffect, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  makeCirclesDataset,
  makeXORDataset,
  makeMoonsDataset,
  mulberry32,
  probToRgba,
  toPixel,
  PALETTE,
} from '../canvasUtils';

const RANGE = 5;

function gini(pts) {
  if (!pts.length) return 0;
  const p1 = pts.filter((p) => p.label === 1).length / pts.length;
  return 1 - p1 * p1 - (1 - p1) * (1 - p1);
}

function buildRandTree(pts, depth, maxDepth, rng) {
  const c1 = pts.filter((p) => p.label === 1).length;
  const prob = pts.length ? c1 / pts.length : 0.5;
  if (depth >= maxDepth || pts.length < 4 || c1 === 0 || c1 === pts.length) {
    return { leaf: true, prob };
  }
  const imp = gini(pts);
  let bestGain = 1e-5;
  let best = null;
  // Random feature pick + subset of thresholds for variance diversity
  const axes = rng() < 0.5 ? ['x', 'y'] : ['y', 'x'];
  const tryAxes = rng() < 0.65 ? [axes[0]] : axes;
  for (const axis of tryAxes) {
    for (let t = 0; t < 10; t++) {
      const a = pts[Math.floor(rng() * pts.length)][axis];
      const thr = a + (rng() - 0.5) * 0.4;
      const left = pts.filter((p) => p[axis] <= thr);
      const right = pts.filter((p) => p[axis] > thr);
      if (left.length < 2 || right.length < 2) continue;
      const g = imp - (left.length / pts.length) * gini(left) - (right.length / pts.length) * gini(right);
      if (g > bestGain) {
        bestGain = g;
        best = { axis, thr, left, right };
      }
    }
  }
  if (!best) return { leaf: true, prob };
  return {
    leaf: false,
    axis: best.axis,
    thr: best.thr,
    left: buildRandTree(best.left, depth + 1, maxDepth, rng),
    right: buildRandTree(best.right, depth + 1, maxDepth, rng),
  };
}

function evalTree(n, x, y) {
  if (n.leaf) return n.prob;
  return (n.axis === 'x' ? x : y) <= n.thr ? evalTree(n.left, x, y) : evalTree(n.right, x, y);
}

export default function RandomForestLab() {
  const [dataset, setDataset] = useState('moons');
  const [seed, setSeed] = useState(21);
  const [nTrees, setNTrees] = useState(18);
  const [maxDepth, setMaxDepth] = useState(5);
  const [inspectMode, setInspectMode] = useState('forest'); // 'forest' | 'single'
  const [singleIdx, setSingleIdx] = useState(0);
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
    if (dataset === 'circles') return makeCirclesDataset(seed, 26);
    if (dataset === 'xor') return makeXORDataset(seed, 14);
    return makeMoonsDataset(seed, 26);
  }, [dataset, seed]);

  const forest = useMemo(() => {
    const rng = mulberry32(seed * 31 + maxDepth * 7);
    const trees = [];
    for (let b = 0; b < nTrees; b++) {
      // Bootstrap sample with replacement
      const sample = Array.from({ length: pts.length }, () => pts[Math.floor(rng() * pts.length)]);
      trees.push(buildRandTree(sample, 0, maxDepth, rng));
    }
    return trees;
  }, [pts, nTrees, maxDepth, seed]);

  const activeSingle = Math.min(singleIdx, forest.length - 1);

  const stats = useMemo(() => {
    const singleAcc =
      pts.filter((p) => (evalTree(forest[activeSingle], p.x, p.y) >= 0.5 ? 1 : 0) === p.label).length /
      pts.length;
    const forestAcc =
      pts.filter((p) => {
        const avg = forest.reduce((s, t) => s + evalTree(t, p.x, p.y), 0) / forest.length;
        return (avg >= 0.5 ? 1 : 0) === p.label;
      }).length / pts.length;
    return { singleAcc, forestAcc };
  }, [pts, forest, activeSingle]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(420, Math.max(290, width * 0.59)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, false);

    const cell = 11;
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        const prob =
          inspectMode === 'single'
            ? evalTree(forest[activeSingle], x, y)
            : forest.reduce((s, t) => s + evalTree(t, x, y), 0) / forest.length;
        ctx.fillStyle = probToRgba(prob, 0.52);
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    for (const p of pts) {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      ctx.beginPath();
      ctx.arc(px, py, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = p.label === 1 ? PALETTE.cyan : PALETTE.rose;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#070C17';
      ctx.stroke();
    }
  }, [forest, pts, inspectMode, activeSingle, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">
            {inspectMode === 'forest'
              ? `Ensemble Heatmap (${nTrees} Bootstrapped Trees)`
              : `Inspecting Single Tree #${activeSingle + 1}`}
          </div>
          <div className="lab-hint">Toggle Single Tree vs Full Forest to see variance vanish</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} />
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Ensemble Controls</div>
        <ToggleGroup
          label="View Mode"
          value={inspectMode}
          onChange={setInspectMode}
          options={[
            { label: 'Full Forest', value: 'forest' },
            { label: 'Single Tree', value: 'single' },
          ]}
        />
        {inspectMode === 'single' && (
          <SliderControl
            label="Inspect Tree #"
            value={activeSingle + 1}
            min={1}
            max={nTrees}
            step={1}
            onChange={(v) => setSingleIdx(v - 1)}
          />
        )}
        <SliderControl label="Number of Trees (B)" value={nTrees} min={3} max={45} step={2} onChange={setNTrees} />
        <SliderControl label="Max Depth / Tree" value={maxDepth} min={2} max={7} step={1} onChange={setMaxDepth} />
        <ToggleGroup
          label="Dataset"
          value={dataset}
          onChange={setDataset}
          options={[
            { label: 'Moons', value: 'moons' },
            { label: 'Circles', value: 'circles' },
            { label: 'XOR', value: 'xor' },
          ]}
        />
        <div className="metrics-grid">
          <MetricTile label={`Tree #${activeSingle + 1} Acc`} value={`${(stats.singleAcc * 100).toFixed(0)}%`} color={PALETTE.amber} />
          <MetricTile label="Forest Acc" value={`${(stats.forestAcc * 100).toFixed(0)}%`} color={PALETTE.mint} />
        </div>
        <button type="button" className="lab-btn" onClick={() => setSeed((s) => s + 13)}>
          <Sparkles size={14} /> Resample Data
        </button>
        <div className="lab-callout">
          <strong>Key Insight:</strong> Individual trees carve noisy stripes, while the averaged Forest melts them into a smooth probability ribbon!
        </div>
      </aside>
    </div>
  );
}
