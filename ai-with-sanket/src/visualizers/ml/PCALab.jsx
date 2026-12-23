import { useState, useRef, useEffect, useMemo } from 'react';
import { SliderControl, MetricTile } from '../../components/LabUI';
import { setupCanvas, drawGrid, toPixel, mulberry32, randNormal, PALETTE } from '../canvasUtils';

const RANGE = 5;

function computePCA2D(pts) {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  let cxx = 0;
  let cxy = 0;
  let cyy = 0;
  for (const p of pts) {
    const dx = p.x - mx;
    const dy = p.y - my;
    cxx += dx * dx;
    cxy += dx * dy;
    cyy += dy * dy;
  }
  cxx /= n - 1;
  cxy /= n - 1;
  cyy /= n - 1;

  // Exact 2x2 symmetric eigendecomposition
  const tr = cxx + cyy;
  const diff = Math.sqrt(Math.max(0, (cxx - cyy) ** 2 + 4 * cxy * cxy));
  const l1 = (tr + diff) / 2;
  const l2 = Math.max(0, (tr - diff) / 2);

  let vx = 1;
  let vy = 0;
  if (Math.abs(cxy) > 1e-6) {
    vx = l1 - cyy;
    vy = cxy;
  } else if (cyy > cxx) {
    vx = 0;
    vy = 1;
  }
  const len = Math.hypot(vx, vy) || 1;
  const pc1 = { x: vx / len, y: vy / len, val: l1 };
  const pc2 = { x: -pc1.y, y: pc1.x, val: l2 };
  const total = Math.max(1e-6, l1 + l2);
  return { mx, my, pc1, pc2, evr1: l1 / total, evr2: l2 / total };
}

export default function PCALab() {
  const [angleDeg, setAngleDeg] = useState(34);
  const [spread, setSpread] = useState(0.75);
  const [showProj, setShowProj] = useState(true);
  const [collapse, setCollapse] = useState(0); // 0 = 2D, 1 = projected to 1D PC1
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
    const rng = mulberry32(42);
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const out = [];
    for (let i = 0; i < 42; i++) {
      const u = randNormal(rng) * 2.15;
      const v = randNormal(rng) * spread;
      out.push({ x: u * cos - v * sin, y: u * sin + v * cos });
    }
    return out;
  }, [angleDeg, spread]);

  const pca = useMemo(() => computePCA2D(pts), [pts]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(430, Math.max(300, width * 0.6)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, true);

    const { mx, my, pc1, pc2 } = pca;

    // Extended PC1 axis line
    const pA = toPixel(mx - pc1.x * 8, my - pc1.y * 8, width, height, RANGE);
    const pB = toPixel(mx + pc1.x * 8, my + pc1.y * 8, width, height, RANGE);
    ctx.strokeStyle = 'rgba(53,216,255,0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pA.px, pA.py);
    ctx.lineTo(pB.px, pB.py);
    ctx.stroke();

    // Points + perpendicular projection lines
    for (const p of pts) {
      const dx = p.x - mx;
      const dy = p.y - my;
      const z1 = dx * pc1.x + dy * pc1.y;
      const projX = mx + z1 * pc1.x;
      const projY = my + z1 * pc1.y;

      const curX = p.x + (projX - p.x) * collapse;
      const curY = p.y + (projY - p.y) * collapse;

      if (showProj) {
        const a = toPixel(p.x, p.y, width, height, RANGE);
        const b = toPixel(projX, projY, width, height, RANGE);
        ctx.strokeStyle = 'rgba(255,77,106,0.42)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const cp = toPixel(curX, curY, width, height, RANGE);
      ctx.beginPath();
      ctx.arc(cp.px, cp.py, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = collapse > 0.8 ? PALETTE.cyan : '#7FE6FF';
      ctx.fill();
      ctx.strokeStyle = '#070C17';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Draw scaled Eigenvector Arrows
    const drawArrow = (vec, color, label) => {
      const len = Math.sqrt(vec.val) * 1.45;
      const start = toPixel(mx, my, width, height, RANGE);
      const end = toPixel(mx + vec.x * len, my + vec.y * len, width, height, RANGE);
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(start.px, start.py);
      ctx.lineTo(end.px, end.py);
      ctx.stroke();
      const ang = Math.atan2(end.py - start.py, end.px - start.px);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(end.px, end.py);
      ctx.lineTo(end.px - 11 * Math.cos(ang - 0.42), end.py - 11 * Math.sin(ang - 0.42));
      ctx.lineTo(end.px - 11 * Math.cos(ang + 0.42), end.py - 11 * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(label, end.px + 8, end.py - 6);
      ctx.restore();
    };
    drawArrow(pc1, PALETTE.cyan, `PC1 ${(pca.evr1 * 100).toFixed(0)}%`);
    drawArrow(pc2, PALETTE.amber, `PC2 ${(pca.evr2 * 100).toFixed(0)}%`);
  }, [pts, pca, showProj, collapse, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Eigenvectors & Orthogonal Projection</div>
          <div className="lab-hint">Drag “Project to 1D” to watch dimensionality reduction live</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} />
        </div>
        {/* Explained Variance Stacked Bar */}
        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
            <span style={{ color: PALETTE.cyan }}>PC1 Explained: {(pca.evr1 * 100).toFixed(1)}%</span>
            <span style={{ color: PALETTE.amber }}>PC2 Lost if dropped: {(pca.evr2 * 100).toFixed(1)}%</span>
          </div>
          <div style={{ display: 'flex', height: 10, borderRadius: 99, overflow: 'hidden', background: '#0F172A' }}>
            <div style={{ width: `${pca.evr1 * 100}%`, background: PALETTE.cyan, transition: 'width 0.15s ease' }} />
            <div style={{ width: `${pca.evr2 * 100}%`, background: PALETTE.amber, transition: 'width 0.15s ease' }} />
          </div>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Geometry Controls</div>
        <SliderControl label="Cloud Angle" value={angleDeg} min={-85} max={85} step={1} onChange={setAngleDeg} suffix="°" />
        <SliderControl
          label="Noise Spread (σ₂)"
          value={spread}
          min={0.1}
          max={2.1}
          step={0.05}
          onChange={setSpread}
          displayValue={spread.toFixed(2)}
        />
        <SliderControl
          label="Project 2D → 1D (PC1)"
          value={collapse}
          min={0}
          max={1}
          step={0.02}
          onChange={setCollapse}
          displayValue={`${Math.round(collapse * 100)}%`}
        />
        <button
          type="button"
          className={`lab-btn ${showProj ? 'active' : ''}`}
          onClick={() => setShowProj((s) => !s)}
        >
          {showProj ? 'Hide Residual Drops' : 'Show Residual Drops'}
        </button>
        <div className="metrics-grid">
          <MetricTile label="Eigenvalue λ₁" value={pca.pc1.val.toFixed(2)} color={PALETTE.cyan} />
          <MetricTile label="Eigenvalue λ₂" value={pca.pc2.val.toFixed(2)} color={PALETTE.amber} />
        </div>
        <div className="lab-callout">
          <strong>Key Intuition:</strong> Shrink Noise Spread to 0.15 and PC1 captures ~99% of all variance — you can drop half the dimensions almost for free!
        </div>
      </aside>
    </div>
  );
}
