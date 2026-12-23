import { useState, useRef, useEffect, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  makeBlobsDataset,
  makeCirclesDataset,
  makeXORDataset,
  toPixel,
  probToRgba,
  sigmoid,
  PALETTE,
} from '../canvasUtils';

const RANGE = 5;

function kernelFn(a, b, kernel, gamma) {
  if (kernel === 'linear') return a.x * b.x + a.y * b.y;
  if (kernel === 'poly') return (a.x * b.x + a.y * b.y + 1) ** 2 * 0.2;
  const d2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  return Math.exp(-gamma * d2);
}

// Simple dual coordinate ascent (SMO-style) soft-margin SVM solver
function trainSVM(pts, C, kernel, gamma) {
  const n = pts.length;
  const y = pts.map((p) => (p.label === 1 ? 1 : -1));
  const alpha = new Float64Array(n);
  let b = 0;

  const K = Array.from({ length: n }, (_, i) =>
    Float64Array.from({ length: n }, (_, j) => kernelFn(pts[i], pts[j], kernel, gamma))
  );

  for (let pass = 0; pass < 36; pass++) {
    for (let i = 0; i < n; i++) {
      let fi = b;
      for (let k = 0; k < n; k++) fi += alpha[k] * y[k] * K[k][i];
      const Ei = fi - y[i];
      if ((y[i] * Ei < -1e-2 && alpha[i] < C) || (y[i] * Ei > 1e-2 && alpha[i] > 0)) {
        const j = (i + 7 + pass * 3) % n;
        if (j === i) continue;
        let fj = b;
        for (let k = 0; k < n; k++) fj += alpha[k] * y[k] * K[k][j];
        const Ej = fj - y[j];
        const aiOld = alpha[i];
        const ajOld = alpha[j];
        const L = y[i] !== y[j] ? Math.max(0, ajOld - aiOld) : Math.max(0, aiOld + ajOld - C);
        const H = y[i] !== y[j] ? Math.min(C, C + ajOld - aiOld) : Math.min(C, aiOld + ajOld);
        if (L >= H) continue;
        const eta = 2 * K[i][j] - K[i][i] - K[j][j];
        if (eta >= -1e-6) continue;
        let aj = ajOld - (y[j] * (Ei - Ej)) / eta;
        aj = Math.max(L, Math.min(H, aj));
        if (Math.abs(aj - ajOld) < 1e-4) continue;
        const ai = aiOld + y[i] * y[j] * (ajOld - aj);
        const b1 = b - Ei - y[i] * (ai - aiOld) * K[i][i] - y[j] * (aj - ajOld) * K[i][j];
        const b2 = b - Ej - y[i] * (ai - aiOld) * K[i][j] - y[j] * (aj - ajOld) * K[j][j];
        b = ai > 0 && ai < C ? b1 : aj > 0 && aj < C ? b2 : (b1 + b2) / 2;
        alpha[i] = ai;
        alpha[j] = aj;
      }
    }
  }

  const svIndices = [];
  for (let i = 0; i < n; i++) if (alpha[i] > 1e-3) svIndices.push(i);

  const predict = (x, ptY) => {
    let s = b;
    const p = { x, y: ptY };
    for (let i = 0; i < n; i++) {
      if (alpha[i] > 1e-5) s += alpha[i] * y[i] * kernelFn(pts[i], p, kernel, gamma);
    }
    return s;
  };

  let marginWidth = 0;
  if (kernel === 'linear') {
    let w1 = 0;
    let w2 = 0;
    for (let i = 0; i < n; i++) {
      w1 += alpha[i] * y[i] * pts[i].x;
      w2 += alpha[i] * y[i] * pts[i].y;
    }
    const norm = Math.hypot(w1, w2);
    marginWidth = norm > 1e-5 ? 2 / norm : 0;
  }

  return { alpha, b, svIndices, predict, marginWidth };
}

export default function SVMLab() {
  const [dataset, setDataset] = useState('blobs');
  const [kernel, setKernel] = useState('linear');
  const [C, setC] = useState(2.5);
  const [gamma, setGamma] = useState(0.5);
  const [seed, setSeed] = useState(7);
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
    if (dataset === 'circles') return makeCirclesDataset(seed, 20);
    if (dataset === 'xor') return makeXORDataset(seed, 10);
    return makeBlobsDataset(seed, 18);
  }, [dataset, seed]);

  const model = useMemo(() => trainSVM(pts, C, kernel, gamma), [pts, C, kernel, gamma]);

  const acc = useMemo(() => {
    return (
      pts.filter((p) => (model.predict(p.x, p.y) >= 0 ? 1 : 0) === p.label).length / pts.length
    );
  }, [pts, model]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(420, Math.max(290, width * 0.59)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, false);

    // Decision surface & margin contours
    const cell = 10;
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        const f = model.predict(x, y);
        const absF = Math.abs(f);
        if (absF < 0.08) {
          ctx.fillStyle = '#FFFFFF';
        } else if (Math.abs(absF - 1) < 0.07) {
          ctx.fillStyle = 'rgba(255, 181, 71, 0.72)';
        } else {
          ctx.fillStyle = probToRgba(sigmoid(f * 1.4), absF < 1 ? 0.16 : 0.42);
        }
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    const svSet = new Set(model.svIndices);
    pts.forEach((p, idx) => {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      if (svSet.has(idx)) {
        ctx.beginPath();
        ctx.arc(px, py, 11, 0, Math.PI * 2);
        ctx.strokeStyle = PALETTE.amber;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(px, py, 5.8, 0, Math.PI * 2);
      ctx.fillStyle = p.label === 1 ? PALETTE.cyan : PALETTE.rose;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#070C17';
      ctx.stroke();
    });
  }, [pts, model, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Maximum-Margin Hyperplane & Kernel Map</div>
          <div className="lab-hint">Amber rings highlight the exact Support Vectors holding up the street</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} />
        </div>
        <div className="lab-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#FFFFFF' }} />
            Decision boundary f(x) = 0
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.amber }} />
            Margin curbs f(x) = ±1 & Support Vectors
          </span>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">SVM Hyperparameters</div>
        <ToggleGroup
          label="Kernel Function"
          value={kernel}
          onChange={setKernel}
          options={[
            { label: 'Linear', value: 'linear' },
            { label: 'Poly²', value: 'poly' },
            { label: 'RBF', value: 'rbf' },
          ]}
        />
        <ToggleGroup
          label="Dataset"
          value={dataset}
          onChange={(v) => {
            setDataset(v);
            if (v !== 'blobs' && kernel === 'linear') setKernel('rbf');
          }}
          options={[
            { label: 'Blobs', value: 'blobs' },
            { label: 'Circles', value: 'circles' },
            { label: 'XOR', value: 'xor' },
          ]}
        />
        <SliderControl
          label="Penalty C (Strictness)"
          value={C}
          min={0.2}
          max={10}
          step={0.2}
          onChange={setC}
          displayValue={C.toFixed(1)}
        />
        {kernel === 'rbf' && (
          <SliderControl
            label="RBF Gamma (γ)"
            value={gamma}
            min={0.1}
            max={2.0}
            step={0.05}
            onChange={setGamma}
            displayValue={gamma.toFixed(2)}
          />
        )}
        <div className="metrics-grid">
          <MetricTile label="Accuracy" value={`${(acc * 100).toFixed(0)}%`} color={PALETTE.mint} />
          <MetricTile label="Support Vecs" value={model.svIndices.length} color={PALETTE.amber} />
        </div>
        {kernel === 'linear' && model.marginWidth > 0 && (
          <MetricTile label="Margin Street Width" value={model.marginWidth.toFixed(2)} color={PALETTE.cyan} />
        )}
        <button type="button" className="lab-btn" onClick={() => setSeed((s) => s + 5)}>
          <Sparkles size={14} /> New Sample
        </button>
        <div className="lab-callout">
          <strong>Try this:</strong> Switch Dataset to <strong>Circles</strong> with Linear kernel, then click <strong>RBF</strong> — watch the non-linear ring snap apart effortlessly!
        </div>
      </aside>
    </div>
  );
}
