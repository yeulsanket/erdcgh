import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw, Sparkles } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  getPointerCoords,
  toPixel,
  CLASS_COLORS,
  mulberry32,
  randNormal,
  makeCirclesDataset,
  drawLossChart,
  PALETTE,
} from '../canvasUtils';

const RANGE = 5;

function makeKMeansBlobs(seed = 8) {
  const rng = mulberry32(seed);
  const centers = [
    [-2.5, 2.0],
    [2.5, 1.8],
    [-1.8, -2.2],
    [2.3, -2.0],
  ];
  const pts = [];
  for (const [cx, cy] of centers) {
    for (let i = 0; i < 16; i++) {
      pts.push({ x: cx + randNormal(rng) * 0.72, y: cy + randNormal(rng) * 0.72, cluster: -1 });
    }
  }
  return pts;
}

function initCentroids(k, seed = 42) {
  const rng = mulberry32(seed);
  return Array.from({ length: k }, () => ({
    x: (rng() - 0.5) * 6.5,
    y: (rng() - 0.5) * 6.5,
    trail: [],
  }));
}

export default function KMeansLab() {
  const [preset, setPreset] = useState('blobs');
  const [k, setK] = useState(4);
  const [pts, setPts] = useState(() => makeKMeansBlobs(8));
  const [centroids, setCentroids] = useState(() => initCentroids(4, 15));
  const [phase, setPhase] = useState('assign'); // next action: 'assign' | 'move'
  const [inertiaHist, setInertiaHist] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [width, setWidth] = useState(640);

  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const lossRef = useRef(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const calcInertia = (points, cents) => {
    let sum = 0;
    for (const p of points) {
      if (p.cluster >= 0 && cents[p.cluster]) {
        const c = cents[p.cluster];
        sum += (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
      }
    }
    return sum;
  };

  const stepLloyd = useCallback(() => {
    if (phase === 'assign') {
      const updated = pts.map((p) => {
        let best = 0;
        let bd = Infinity;
        centroids.forEach((c, idx) => {
          const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
          if (d < bd) {
            bd = d;
            best = idx;
          }
        });
        return { ...p, cluster: best };
      });
      setPts(updated);
      setInertiaHist((h) => [...h.slice(-24), calcInertia(updated, centroids)]);
      setPhase('move');
    } else {
      const moved = centroids.map((c, idx) => {
        const members = pts.filter((p) => p.cluster === idx);
        if (!members.length) return c;
        const nx = members.reduce((s, p) => s + p.x, 0) / members.length;
        const ny = members.reduce((s, p) => s + p.y, 0) / members.length;
        return { x: nx, y: ny, trail: [...c.trail.slice(-8), { x: c.x, y: c.y }] };
      });
      setCentroids(moved);
      setInertiaHist((h) => [...h.slice(-24), calcInertia(pts, moved)]);
      setPhase('assign');
    }
  }, [phase, pts, centroids]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(stepLloyd, 520);
    return () => clearInterval(id);
  }, [playing, stepLloyd]);

  const resetAll = (nextPreset = preset, nextK = k) => {
    setPlaying(false);
    const seed = Math.floor(Math.random() * 999);
    const newPts =
      nextPreset === 'rings'
        ? makeCirclesDataset(seed, 30).map((p) => ({ x: p.x, y: p.y, cluster: -1 }))
        : makeKMeansBlobs(seed);
    setPts(newPts);
    setCentroids(initCentroids(nextK, seed + 17));
    setPhase('assign');
    setInertiaHist([]);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(410, Math.max(285, width * 0.58)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, false);

    // Subtle Voronoi shading
    const cell = 14;
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        let best = 0;
        let bd = Infinity;
        centroids.forEach((c, idx) => {
          const d = (x - c.x) ** 2 + (y - c.y) ** 2;
          if (d < bd) {
            bd = d;
            best = idx;
          }
        });
        ctx.fillStyle = `${CLASS_COLORS[best]}1C`;
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    drawGrid(ctx, width, height, 48, true);

    // Centroid motion trails
    centroids.forEach((c, idx) => {
      if (!c.trail.length) return;
      ctx.strokeStyle = CLASS_COLORS[idx];
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      c.trail.forEach((t, i) => {
        const pp = toPixel(t.x, t.y, width, height, RANGE);
        if (i === 0) ctx.moveTo(pp.px, pp.py);
        else ctx.lineTo(pp.px, pp.py);
      });
      const cur = toPixel(c.x, c.y, width, height, RANGE);
      ctx.lineTo(cur.px, cur.py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    });

    // Points
    for (const p of pts) {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = p.cluster >= 0 ? CLASS_COLORS[p.cluster] : '#7B90B4';
      ctx.fill();
      ctx.strokeStyle = '#070C17';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Centroids (glowing X markers)
    centroids.forEach((c, idx) => {
      const { px, py } = toPixel(c.x, c.y, width, height, RANGE);
      ctx.save();
      ctx.shadowColor = CLASS_COLORS[idx];
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#070C17';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = CLASS_COLORS[idx];
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();
    });
  }, [pts, centroids, width]);

  useEffect(() => {
    const c = lossRef.current;
    if (!c) return;
    const ctx = setupCanvas(c, Math.min(width, 640), 104);
    drawLossChart(ctx, Math.min(width, 640), 104, inertiaHist, PALETTE.mint, 'WCSS Inertia (Lower = Tighter)');
  }, [inertiaHist, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Lloyd’s Algorithm & Voronoi Regions</div>
          <div className="lab-hint">Click anywhere to add extra unlabeled points</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas
            ref={canvasRef}
            onClick={(e) => {
              const c = getPointerCoords(e, canvasRef.current, RANGE);
              setPts((prev) => [...prev, { x: c.x, y: c.y, cluster: -1 }]);
            }}
            style={{ cursor: 'crosshair' }}
          />
        </div>
        <div className="lab-canvas-box" style={{ marginTop: 12 }}>
          <canvas ref={lossRef} />
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Clustering Controls</div>
        <SliderControl
          label="Clusters (K)"
          value={k}
          min={2}
          max={5}
          step={1}
          onChange={(v) => {
            setK(v);
            setCentroids(initCentroids(v, Math.floor(Math.random() * 999)));
            setPts((prev) => prev.map((p) => ({ ...p, cluster: -1 })));
            setInertiaHist([]);
            setPhase('assign');
          }}
        />
        <ToggleGroup
          label="Dataset Geometry"
          value={preset}
          onChange={(v) => {
            setPreset(v);
            resetAll(v, v === 'rings' ? 2 : k);
            if (v === 'rings') setK(2);
          }}
          options={[
            { label: 'Blobs', value: 'blobs' },
            { label: 'Rings (Trap!)', value: 'rings' },
          ]}
        />
        <div className="btn-row">
          <button type="button" className="lab-btn primary" onClick={stepLloyd}>
            {phase === 'assign' ? '1. Assign Points' : '2. Move Centroids'}
          </button>
          <button type="button" className="lab-btn" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
        </div>
        <div className="metrics-grid">
          <MetricTile label="Inertia" value={calcInertia(pts, centroids).toFixed(1)} color={PALETTE.mint} />
          <MetricTile label="Next Step" value={phase === 'assign' ? 'Assign' : 'Move μ'} color={PALETTE.cyan} />
        </div>
        <div className="btn-row">
          <button type="button" className="lab-btn" onClick={() => resetAll(preset, k)}>
            <Sparkles size={14} /> New Init
          </button>
          <button
            type="button"
            className="lab-btn"
            onClick={() => {
              setPlaying(false);
              setCentroids(initCentroids(k, Math.floor(Math.random() * 999)));
              setPts((prev) => prev.map((p) => ({ ...p, cluster: -1 })));
              setPhase('assign');
            }}
          >
            <RotateCcw size={14} /> Re-seed μ
          </button>
        </div>
        <div className="lab-callout">
          <strong>Try this:</strong> Switch to <strong>Rings</strong> — watch K-Means chop concentric circles in half because Voronoi borders are always straight lines!
        </div>
      </aside>
    </div>
  );
}
