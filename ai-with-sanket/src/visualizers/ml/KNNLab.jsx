import { useState, useRef, useEffect, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  getPointerCoords,
  toPixel,
  CLASS_COLORS,
  mulberry32,
  randNormal,
} from '../canvasUtils';

const RANGE = 5;

function makeThreeClass(seed = 5) {
  const rng = mulberry32(seed);
  const centers = [
    [-2.2, 1.8, 0],
    [2.2, 1.6, 1],
    [0.0, -2.1, 2],
  ];
  const pts = [];
  for (const [cx, cy, label] of centers) {
    for (let i = 0; i < 12; i++) {
      pts.push({ x: cx + randNormal(rng) * 1.15, y: cy + randNormal(rng) * 1.15, label });
    }
  }
  return pts;
}

function dist(a, b, metric) {
  if (metric === 'manhattan') return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export default function KNNLab() {
  const [pts, setPts] = useState(() => makeThreeClass(5));
  const [k, setK] = useState(5);
  const [metric, setMetric] = useState('euclidean');
  const [weighted, setWeighted] = useState('uniform');
  const [query, setQuery] = useState({ x: 0.2, y: 0.3 });
  const [addMode, setAddMode] = useState('query'); // 'query' | 0 | 1 | 2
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

  const queryInfo = useMemo(() => {
    const ranked = pts
      .map((p, idx) => ({ ...p, idx, d: dist(query, p, metric) }))
      .sort((a, b) => a.d - b.d);
    const neighbors = ranked.slice(0, Math.min(k, pts.length));
    const scores = [0, 0, 0];
    for (const nb of neighbors) {
      const w = weighted === 'distance' ? 1 / (nb.d + 0.08) : 1;
      scores[nb.label] += w;
    }
    const maxS = Math.max(...scores);
    const pred = scores.indexOf(maxS);
    const radius = neighbors.length ? neighbors[neighbors.length - 1].d : 0;
    return { neighbors, scores, pred, radius };
  }, [pts, query, k, metric, weighted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(430, Math.max(300, width * 0.6)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, true);

    // Decision boundary grid
    const cell = 14;
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        const top = pts
          .map((p) => ({ l: p.label, d: dist({ x, y }, p, metric) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, Math.min(k, pts.length));
        const sc = [0, 0, 0];
        for (const t of top) sc[t.l] += weighted === 'distance' ? 1 / (t.d + 0.1) : 1;
        const win = sc.indexOf(Math.max(...sc));
        ctx.fillStyle = `${CLASS_COLORS[win]}26`;
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    const qp = toPixel(query.x, query.y, width, height, RANGE);
    const scaleX = width / (2 * RANGE);
    const scaleY = height / (2 * RANGE);

    // Expanding radius shape (circle for Euclidean, diamond for Manhattan)
    ctx.save();
    ctx.strokeStyle = CLASS_COLORS[queryInfo.pred];
    ctx.fillStyle = `${CLASS_COLORS[queryInfo.pred]}14`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    if (metric === 'euclidean') {
      ctx.ellipse(qp.px, qp.py, queryInfo.radius * scaleX, queryInfo.radius * scaleY, 0, 0, Math.PI * 2);
    } else {
      const rx = queryInfo.radius * scaleX;
      const ry = queryInfo.radius * scaleY;
      ctx.moveTo(qp.px, qp.py - ry);
      ctx.lineTo(qp.px + rx, qp.py);
      ctx.lineTo(qp.px, qp.py + ry);
      ctx.lineTo(qp.px - rx, qp.py);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Connector lines to K nearest neighbors
    const nbSet = new Set(queryInfo.neighbors.map((n) => n.idx));
    for (const nb of queryInfo.neighbors) {
      const np = toPixel(nb.x, nb.y, width, height, RANGE);
      ctx.strokeStyle = CLASS_COLORS[nb.label];
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(qp.px, qp.py);
      ctx.lineTo(np.px, np.py);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Data points
    pts.forEach((p, idx) => {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      const isNb = nbSet.has(idx);
      ctx.beginPath();
      ctx.arc(px, py, isNb ? 7.5 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = CLASS_COLORS[p.label];
      ctx.fill();
      ctx.lineWidth = isNb ? 2.6 : 1.5;
      ctx.strokeStyle = isNb ? '#FFFFFF' : '#070C17';
      ctx.stroke();
    });

    // Query star point
    ctx.save();
    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(qp.px, qp.py, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#070C17';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(qp.px, qp.py, 4, 0, Math.PI * 2);
    ctx.fillStyle = CLASS_COLORS[queryInfo.pred];
    ctx.fill();
    ctx.restore();
  }, [pts, query, k, metric, weighted, queryInfo, width]);

  const handleInteract = (e, isMove = false) => {
    const c = getPointerCoords(e, canvasRef.current, RANGE);
    if (addMode === 'query') {
      setQuery({ x: c.x, y: c.y });
    } else if (!isMove) {
      setPts((prev) => [...prev, { x: c.x, y: c.y, label: Number(addMode) }]);
    }
  };

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Voronoi & Distance Radius Explorer</div>
          <div className="lab-hint">
            {addMode === 'query' ? 'Move or click to probe any query coordinate' : `Click to drop Class ${addMode} dot`}
          </div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas
            ref={canvasRef}
            onClick={(e) => handleInteract(e, false)}
            onPointerMove={(e) => {
              if (addMode === 'query' && e.buttons === 1) handleInteract(e, true);
            }}
            style={{ cursor: addMode === 'query' ? 'grab' : 'crosshair' }}
          />
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Neighborhood Controls</div>
        <SliderControl label="Neighbors (K)" value={k} min={1} max={15} step={2} onChange={setK} />
        <ToggleGroup
          label="Distance Metric"
          value={metric}
          onChange={setMetric}
          options={[
            { label: 'Euclidean (L2)', value: 'euclidean' },
            { label: 'Manhattan (L1)', value: 'manhattan' },
          ]}
        />
        <ToggleGroup
          label="Voting Rule"
          value={weighted}
          onChange={setWeighted}
          options={[
            { label: 'Uniform', value: 'uniform' },
            { label: '1 / Distance', value: 'distance' },
          ]}
        />
        <ToggleGroup
          label="Pointer Mode"
          value={addMode}
          onChange={setAddMode}
          options={[
            { label: 'Probe', value: 'query' },
            { label: 'C0', value: '0' },
            { label: 'C1', value: '1' },
            { label: 'C2', value: '2' },
          ]}
        />
        <div className="metrics-grid cols-3">
          {['Cyan', 'Rose', 'Mint'].map((name, i) => (
            <MetricTile
              key={name}
              label={name}
              value={weighted === 'distance' ? queryInfo.scores[i].toFixed(1) : Math.round(queryInfo.scores[i])}
              color={CLASS_COLORS[i]}
            />
          ))}
        </div>
        <div className="metric-tile">
          <div className="metric-lbl">Predicted Class</div>
          <div className="metric-val" style={{ color: CLASS_COLORS[queryInfo.pred] }}>
            Class {queryInfo.pred} ({['Cyan', 'Rose', 'Mint'][queryInfo.pred]})
          </div>
        </div>
        <button
          type="button"
          className="lab-btn"
          onClick={() => setPts(makeThreeClass(Math.floor(Math.random() * 999)))}
        >
          <Sparkles size={14} /> Regenerate Blobs
        </button>
        <div className="lab-callout">
          <strong>Try this:</strong> Switch to <strong>Manhattan (L1)</strong> to watch the circular radius turn into a crisp diamond!
        </div>
      </aside>
    </div>
  );
}
