import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw, Sparkles } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  getPointerCoords,
  toPixel,
  sigmoid,
  probToRgba,
  makeBlobsDataset,
  PALETTE,
  drawLossChart,
} from '../canvasUtils';

const RANGE = 5;

function evalLogLoss(pts, w1, w2, b) {
  if (!pts.length) return { loss: 0, acc: 0 };
  let loss = 0;
  let correct = 0;
  for (const p of pts) {
    const z = w1 * p.x + w2 * p.y + b;
    const pr = Math.min(1 - 1e-6, Math.max(1e-6, sigmoid(z)));
    loss += -(p.label * Math.log(pr) + (1 - p.label) * Math.log(1 - pr));
    if ((pr >= 0.5 ? 1 : 0) === p.label) correct++;
  }
  return { loss: loss / pts.length, acc: correct / pts.length };
}

export default function LogisticRegressionLab() {
  const [pts, setPts] = useState(() => makeBlobsDataset(9, 18));
  const [activeClass, setActiveClass] = useState(1);
  const [lr, setLr] = useState(0.25);
  const [threshold, setThreshold] = useState(0.5);
  const [playing, setPlaying] = useState(true);
  const [w, setW] = useState({ w1: -0.3, w2: 0.25, b: 0 });
  const [lossHist, setLossHist] = useState([]);
  const [width, setWidth] = useState(640);

  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const sigRef = useRef(null);
  const lossRef = useRef(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stepTrain = useCallback(() => {
    if (!pts.length) return;
    setW((prev) => {
      let dw1 = 0;
      let dw2 = 0;
      let db = 0;
      for (const p of pts) {
        const pr = sigmoid(prev.w1 * p.x + prev.w2 * p.y + prev.b);
        const diff = pr - p.label;
        dw1 += diff * p.x;
        dw2 += diff * p.y;
        db += diff;
      }
      const n = pts.length;
      const next = {
        w1: prev.w1 - lr * (dw1 / n),
        w2: prev.w2 - lr * (dw2 / n),
        b: prev.b - lr * (db / n),
      };
      setLossHist((h) => [...h.slice(-85), evalLogLoss(pts, next.w1, next.w2, next.b).loss]);
      return next;
    });
  }, [pts, lr]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(stepTrain, 55);
    return () => clearInterval(id);
  }, [playing, stepTrain]);

  const metrics = evalLogLoss(pts, w.w1, w.w2, w.b);

  // Main decision boundary canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(410, Math.max(280, width * 0.58)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, false);

    // Probability heatmap
    const cell = 12;
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        const p = sigmoid(w.w1 * x + w.w2 * y + w.b);
        ctx.fillStyle = probToRgba(p, 0.36);
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    drawGrid(ctx, width, height, 48, true);
    // Redraw heatmap softly on top of grid
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        const p = sigmoid(w.w1 * x + w.w2 * y + w.b);
        ctx.fillStyle = probToRgba(p, 0.42);
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    // Decision line at selected threshold logit
    const targetZ = Math.log(threshold / (1 - threshold));
    if (Math.abs(w.w2) > 1e-4) {
      const yA = (targetZ - w.b - w.w1 * -RANGE) / w.w2;
      const yB = (targetZ - w.b - w.w1 * RANGE) / w.w2;
      const a = toPixel(-RANGE, yA, width, height, RANGE);
      const b = toPixel(RANGE, yB, width, height, RANGE);
      ctx.save();
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
      ctx.restore();
    }

    // Points
    for (const p of pts) {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      const col = p.label === 1 ? PALETTE.cyan : PALETTE.rose;
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#070C17';
      ctx.stroke();
    }
  }, [pts, w, threshold, width]);

  // Companion Sigmoid curve
  useEffect(() => {
    const c = sigRef.current;
    if (!c) return;
    const sw = Math.max(140, Math.floor((width - 12) / 2));
    const sh = 112;
    const ctx = setupCanvas(c, sw, sh);
    ctx.fillStyle = '#060B15';
    ctx.fillRect(0, 0, sw, sh);

    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, sh * (1 - threshold));
    ctx.lineTo(sw, sh * (1 - threshold));
    ctx.stroke();

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText(`SIGMOID σ(z) · THR ${threshold.toFixed(2)}`, 10, 15);

    ctx.strokeStyle = PALETTE.mint;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const z = -6 + (i / 80) * 12;
      const p = sigmoid(z);
      const px = 10 + (i / 80) * (sw - 20);
      const py = 22 + (1 - p) * (sh - 34);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Project points onto sigmoid curve
    for (const pt of pts) {
      const z = Math.max(-6, Math.min(6, w.w1 * pt.x + w.w2 * pt.y + w.b));
      const p = sigmoid(z);
      const px = 10 + ((z + 6) / 12) * (sw - 20);
      const py = 22 + (1 - p) * (sh - 34);
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = pt.label === 1 ? PALETTE.cyan : PALETTE.rose;
      ctx.fill();
    }
  }, [pts, w, threshold, width]);

  useEffect(() => {
    const c = lossRef.current;
    if (!c) return;
    const lw = Math.max(140, Math.floor((width - 12) / 2));
    const ctx = setupCanvas(c, lw, 112);
    drawLossChart(ctx, lw, 112, lossHist, PALETTE.rose, 'Log Loss (BCE)');
  }, [lossHist, width]);

  const handleClick = (e) => {
    const c = getPointerCoords(e, canvasRef.current, RANGE);
    setPts((prev) => [...prev, { x: c.x, y: c.y, label: activeClass }]);
  };

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Sigmoid Probability Field</div>
          <div className="lab-hint">Click anywhere to add Class {activeClass} points</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} onClick={handleClick} style={{ cursor: 'crosshair' }} />
        </div>
        <div className="lab-subgrid">
          <div className="lab-canvas-box">
            <canvas ref={sigRef} />
          </div>
          <div className="lab-canvas-box">
            <canvas ref={lossRef} />
          </div>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Controls</div>
        <ToggleGroup
          label="Click to Place Class"
          value={activeClass}
          onChange={setActiveClass}
          options={[
            { label: '● Class 0 (Rose)', value: 0 },
            { label: '● Class 1 (Cyan)', value: 1 },
          ]}
        />
        <SliderControl
          label="Learning Rate (α)"
          value={lr}
          min={0.05}
          max={0.8}
          step={0.05}
          onChange={setLr}
          displayValue={lr.toFixed(2)}
        />
        <SliderControl
          label="Decision Threshold"
          value={threshold}
          min={0.1}
          max={0.9}
          step={0.05}
          onChange={setThreshold}
          displayValue={threshold.toFixed(2)}
        />
        <div className="btn-row">
          <button type="button" className="lab-btn primary" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause' : 'Train'}
          </button>
          <button
            type="button"
            className="lab-btn"
            onClick={() => {
              setW({ w1: -0.2, w2: 0.2, b: 0 });
              setLossHist([]);
            }}
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>
        <div className="metrics-grid">
          <MetricTile label="Log Loss" value={metrics.loss.toFixed(3)} color={PALETTE.rose} />
          <MetricTile label="Accuracy" value={`${(metrics.acc * 100).toFixed(0)}%`} color={PALETTE.mint} />
          <MetricTile label="Weight w₁" value={w.w1.toFixed(2)} color={PALETTE.cyan} />
          <MetricTile label="Weight w₂" value={w.w2.toFixed(2)} color={PALETTE.amber} />
        </div>
        <button
          type="button"
          className="lab-btn"
          onClick={() => {
            setPts(makeBlobsDataset(Math.floor(Math.random() * 999), 18));
            setW({ w1: -0.2, w2: 0.2, b: 0 });
            setLossHist([]);
          }}
        >
          <Sparkles size={14} /> Shuffle Dataset
        </button>
        <div className="lab-callout">
          <strong>Notice:</strong> Lower the threshold to 0.20 for high recall (catch every positive) or raise to 0.80 for strict precision!
        </div>
      </aside>
    </div>
  );
}
