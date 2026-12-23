import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  getPointerCoords,
  toPixel,
  PALETTE,
  drawLossChart,
  mulberry32,
  randNormal,
} from '../canvasUtils';

const RANGE = 5;

function makeLinearData(seed = 1, noise = 0.75) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const x = -4.1 + (i / 17) * 8.2 + (rng() - 0.5) * 0.45;
    const y = 0.68 * x + 0.45 + randNormal(rng) * noise;
    pts.push({ x, y: Math.max(-4.6, Math.min(4.6, y)) });
  }
  return pts;
}

function computeOLS(pts) {
  if (pts.length < 2) return { w: 0, b: 0 };
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) * (p.x - mx);
  }
  const w = den > 1e-6 ? num / den : 0;
  const b = my - w * mx;
  return { w, b };
}

function computeMetrics(pts, w, b) {
  if (pts.length === 0) return { mse: 0, r2: 0 };
  const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  let sse = 0;
  let sst = 0;
  for (const p of pts) {
    const e = w * p.x + b - p.y;
    sse += e * e;
    sst += (p.y - my) ** 2;
  }
  const mse = sse / pts.length;
  const r2 = sst > 1e-6 ? 1 - sse / sst : 1;
  return { mse, r2 };
}

export default function LinearRegressionLab() {
  const [pts, setPts] = useState(() => makeLinearData(1, 0.7));
  const [mode, setMode] = useState('gd'); // 'gd' | 'ols'
  const [lr, setLr] = useState(0.05);
  const [showResiduals, setShowResiduals] = useState(true);
  const [showSquares, setShowSquares] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [params, setParams] = useState({ w: -0.5, b: -1.8 });
  const [epoch, setEpoch] = useState(0);
  const [lossHist, setLossHist] = useState([]);
  const [width, setWidth] = useState(640);

  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const lossCanvasRef = useRef(null);
  const dragIdx = useRef(-1);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setWidth(Math.max(280, Math.floor(entries[0].contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ols = computeOLS(pts);
  const activeW = mode === 'ols' ? ols.w : params.w;
  const activeB = mode === 'ols' ? ols.b : params.b;
  const metrics = computeMetrics(pts, activeW, activeB);

  const stepGD = useCallback(() => {
    if (pts.length === 0) return;
    setParams((prev) => {
      let dw = 0;
      let db = 0;
      for (const p of pts) {
        const err = prev.w * p.x + prev.b - p.y;
        dw += err * p.x;
        db += err;
      }
      const n = pts.length;
      const nw = prev.w - lr * ((2 / n) * dw);
      const nb = prev.b - lr * ((2 / n) * db);
      const m = computeMetrics(pts, nw, nb);
      setLossHist((h) => [...h.slice(-90), m.mse]);
      return { w: Math.max(-6, Math.min(6, nw)), b: Math.max(-6, Math.min(6, nb)) };
    });
    setEpoch((e) => e + 1);
  }, [pts, lr]);

  useEffect(() => {
    if (!playing || mode !== 'gd') return;
    const id = setInterval(stepGD, 45);
    return () => clearInterval(id);
  }, [playing, mode, stepGD]);

  // Draw main canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(430, Math.max(300, width * 0.6)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, true);

    // OLS ghost line when in GD mode
    if (mode === 'gd' && pts.length >= 2) {
      const a = toPixel(-RANGE, ols.w * -RANGE + ols.b, width, height, RANGE);
      const b = toPixel(RANGE, ols.w * RANGE + ols.b, width, height, RANGE);
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(34, 229, 168, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
      ctx.restore();
    }

    // Residual boxes & lines
    if (showResiduals || showSquares) {
      for (const p of pts) {
        const yHat = activeW * p.x + activeB;
        const pReal = toPixel(p.x, p.y, width, height, RANGE);
        const pPred = toPixel(p.x, yHat, width, height, RANGE);
        const dy = pPred.py - pReal.py;

        if (showSquares && Math.abs(dy) > 2) {
          const side = Math.abs(dy);
          const xStart = pReal.px;
          const yStart = Math.min(pReal.py, pPred.py);
          ctx.fillStyle = 'rgba(255, 77, 106, 0.11)';
          ctx.strokeStyle = 'rgba(255, 77, 106, 0.35)';
          ctx.lineWidth = 1;
          ctx.fillRect(xStart, yStart, side * (p.x > 0 ? -1 : 1), side);
          ctx.strokeRect(xStart, yStart, side * (p.x > 0 ? -1 : 1), side);
        }

        if (showResiduals) {
          ctx.strokeStyle = 'rgba(255, 77, 106, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pReal.px, pReal.py);
          ctx.lineTo(pPred.px, pPred.py);
          ctx.stroke();
        }
      }
    }

    // Main fitted line
    const p1 = toPixel(-RANGE, activeW * -RANGE + activeB, width, height, RANGE);
    const p2 = toPixel(RANGE, activeW * RANGE + activeB, width, height, RANGE);
    ctx.save();
    ctx.shadowColor = PALETTE.cyan;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p1.px, p1.py);
    ctx.lineTo(p2.px, p2.py);
    ctx.stroke();
    ctx.restore();

    // Points
    for (const p of pts) {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = '#070C17';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#60E2FF';
      ctx.stroke();
    }

    // Equation overlay badge
    ctx.fillStyle = 'rgba(7, 12, 23, 0.82)';
    ctx.fillRect(12, 12, 210, 30);
    ctx.strokeStyle = 'rgba(53, 216, 255, 0.35)';
    ctx.strokeRect(12, 12, 210, 30);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    const sign = activeB >= 0 ? '+' : '−';
    ctx.fillText(`ŷ = ${activeW.toFixed(2)}x ${sign} ${Math.abs(activeB).toFixed(2)}`, 22, 31);
  }, [pts, activeW, activeB, mode, ols, showResiduals, showSquares, width]);

  // Draw loss sparkline
  useEffect(() => {
    const c = lossCanvasRef.current;
    if (!c) return;
    const ctx = setupCanvas(c, Math.min(width, 640), 108);
    drawLossChart(ctx, Math.min(width, 640), 108, lossHist, PALETTE.cyan, 'MSE Loss Curve');
  }, [lossHist, width]);

  const handlePointerDown = (e) => {
    const c = getPointerCoords(e, canvasRef.current, RANGE);
    const hit = pts.findIndex((p) => {
      const pp = toPixel(p.x, p.y, c.w, c.h, RANGE);
      return Math.hypot(pp.px - c.px, pp.py - c.py) < 12;
    });
    if (hit !== -1) {
      dragIdx.current = hit;
    } else {
      setPts((prev) => [...prev, { x: c.x, y: c.y }]);
    }
  };

  const handlePointerMove = (e) => {
    if (dragIdx.current === -1) return;
    const c = getPointerCoords(e, canvasRef.current, RANGE);
    setPts((prev) =>
      prev.map((p, i) =>
        i === dragIdx.current
          ? { x: Math.max(-4.8, Math.min(4.8, c.x)), y: Math.max(-4.8, Math.min(4.8, c.y)) }
          : p
      )
    );
  };

  const handlePointerUp = () => {
    dragIdx.current = -1;
  };

  const resetGD = () => {
    setPlaying(false);
    setParams({ w: -0.5, b: -1.8 });
    setEpoch(0);
    setLossHist([computeMetrics(pts, -0.5, -1.8).mse]);
  };

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Interactive Regression Canvas</div>
          <div className="lab-hint">Click empty space to add points · Drag any dot to bend the line</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            style={{ cursor: 'crosshair' }}
          />
        </div>
        <div className="lab-canvas-box" style={{ marginTop: 12 }}>
          <canvas ref={lossCanvasRef} />
        </div>
        <div className="lab-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.cyan }} />
            Active model line
          </span>
          {mode === 'gd' && (
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: PALETTE.mint }} />
              Exact OLS target
            </span>
          )}
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.rose }} />
            Squared residual error boxes
          </span>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Controls & Solver</div>
        <ToggleGroup
          label="Optimization Solver"
          value={mode}
          onChange={(v) => {
            setMode(v);
            if (v === 'ols') setPlaying(false);
          }}
          options={[
            { label: 'Gradient Descent', value: 'gd' },
            { label: 'Exact OLS', value: 'ols' },
          ]}
        />

        {mode === 'gd' && (
          <>
            <SliderControl
              label="Learning Rate (α)"
              value={lr}
              min={0.005}
              max={0.14}
              step={0.005}
              onChange={setLr}
              displayValue={lr.toFixed(3)}
            />
            <div className="btn-row">
              <button
                type="button"
                className="lab-btn primary"
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? 'Pause' : 'Train GD'}
              </button>
              <button type="button" className="lab-btn" onClick={stepGD}>
                Step
              </button>
              <button type="button" className="lab-btn" onClick={resetGD} title="Reset weights">
                <RotateCcw size={14} />
              </button>
            </div>
          </>
        )}

        <div className="btn-row">
          <button
            type="button"
            className={`lab-btn ${showResiduals ? 'active' : ''}`}
            onClick={() => setShowResiduals((s) => !s)}
          >
            Residuals
          </button>
          <button
            type="button"
            className={`lab-btn ${showSquares ? 'active' : ''}`}
            onClick={() => setShowSquares((s) => !s)}
          >
            Error Boxes
          </button>
        </div>

        <div className="metrics-grid">
          <MetricTile label="MSE Loss" value={metrics.mse.toFixed(3)} color={PALETTE.rose} />
          <MetricTile label="R² Score" value={metrics.r2.toFixed(3)} color={PALETTE.mint} />
          <MetricTile label="Slope (w)" value={activeW.toFixed(2)} color={PALETTE.cyan} />
          <MetricTile label="Intercept (b)" value={activeB.toFixed(2)} color={PALETTE.amber} />
        </div>

        {mode === 'gd' && (
          <div className="metric-tile">
            <div className="metric-lbl">GD Epoch</div>
            <div className="metric-val">{epoch}</div>
          </div>
        )}

        <div className="btn-row">
          <button
            type="button"
            className="lab-btn"
            onClick={() => {
              const seed = Math.floor(Math.random() * 1000);
              setPts(makeLinearData(seed, 0.75));
              setLossHist([]);
              setEpoch(0);
            }}
          >
            <Sparkles size={14} /> New Data
          </button>
          <button
            type="button"
            className="lab-btn danger"
            onClick={() => {
              setPlaying(false);
              setPts([]);
              setLossHist([]);
            }}
          >
            <Trash2 size={14} /> Clear
          </button>
        </div>

        <div className="lab-callout">
          <strong>Try this:</strong> Drag one single point far away from the line and watch the red squared box explode — that’s why MSE is super sensitive to outliers!
        </div>
      </aside>
    </div>
  );
}
