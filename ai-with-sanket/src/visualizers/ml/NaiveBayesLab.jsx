import { useState, useRef, useEffect, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  getPointerCoords,
  toPixel,
  mulberry32,
  randNormal,
  CLASS_COLORS,
  PALETTE,
} from '../canvasUtils';

const RANGE = 5;

function makeGaussianSet(seed = 12) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < 20; i++) {
    pts.push({ x: -1.6 + randNormal(rng) * 0.9, y: 1.0 + randNormal(rng) * 1.15, label: 0 });
    pts.push({ x: 1.8 + randNormal(rng) * 1.25, y: -0.9 + randNormal(rng) * 0.8, label: 1 });
  }
  return pts;
}

function fitGNB(pts) {
  return [0, 1].map((c) => {
    const sub = pts.filter((p) => p.label === c);
    const n = Math.max(1, sub.length);
    const mx = sub.reduce((s, p) => s + p.x, 0) / n;
    const my = sub.reduce((s, p) => s + p.y, 0) / n;
    const vx = Math.max(0.12, sub.reduce((s, p) => s + (p.x - mx) ** 2, 0) / n);
    const vy = Math.max(0.12, sub.reduce((s, p) => s + (p.y - my) ** 2, 0) / n);
    const prior = pts.length ? sub.length / pts.length : 0.5;
    return { c, mx, my, sx: Math.sqrt(vx), sy: Math.sqrt(vy), vx, vy, prior };
  });
}

function gauss(x, mu, v) {
  return (1 / Math.sqrt(2 * Math.PI * v)) * Math.exp(-((x - mu) ** 2) / (2 * v));
}

function predictGNB(stats, x, y) {
  const scores = stats.map((s) => {
    const lx = gauss(x, s.mx, s.vx);
    const ly = gauss(y, s.my, s.vy);
    const unnorm = s.prior * lx * ly;
    return { c: s.c, prior: s.prior, lx, ly, likelihood: lx * ly, unnorm };
  });
  const sum = Math.max(1e-20, scores.reduce((a, b) => a + b.unnorm, 0));
  return scores.map((s) => ({ ...s, posterior: s.unnorm / sum }));
}

export default function NaiveBayesLab() {
  const [pts, setPts] = useState(() => makeGaussianSet(12));
  const [probe, setProbe] = useState({ x: 0.1, y: 0.2 });
  const [mode, setMode] = useState('probe');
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

  const stats = useMemo(() => fitGNB(pts), [pts]);
  const bayes = useMemo(() => predictGNB(stats, probe.x, probe.y), [stats, probe]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(410, Math.max(285, width * 0.58)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, false);

    // Quadratic posterior heatmap
    const cell = 12;
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        const p = predictGNB(stats, x, y);
        const p1 = p[1].posterior;
        ctx.fillStyle =
          p1 >= 0.5
            ? `rgba(255,77,106,${0.12 + (p1 - 0.5) * 0.65})`
            : `rgba(53,216,255,${0.12 + (0.5 - p1) * 0.65})`;
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    drawGrid(ctx, width, height, 48, true);
    // Gaussian 1σ and 2σ ellipse contours
    const sxPx = width / (2 * RANGE);
    const syPx = height / (2 * RANGE);
    stats.forEach((s, i) => {
      const center = toPixel(s.mx, s.my, width, height, RANGE);
      const col = CLASS_COLORS[i];
      [1, 2].forEach((mult) => {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = mult === 1 ? 0.85 : 0.42;
        ctx.lineWidth = mult === 1 ? 2 : 1.4;
        ctx.setLineDash(mult === 2 ? [5, 5] : []);
        ctx.beginPath();
        ctx.ellipse(center.px, center.py, s.sx * mult * sxPx, s.sy * mult * syPx, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
      // Mean crosshair
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(center.px, center.py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    for (const p of pts) {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = CLASS_COLORS[p.label];
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#070C17';
      ctx.stroke();
    }

    // Probe point
    const pr = toPixel(probe.x, probe.y, width, height, RANGE);
    ctx.save();
    ctx.shadowColor = '#FFFFFF';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(pr.px, pr.py, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = '#070C17';
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    const win = bayes[1].posterior >= 0.5 ? 1 : 0;
    ctx.beginPath();
    ctx.arc(pr.px, pr.py, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = CLASS_COLORS[win];
    ctx.fill();
    ctx.restore();
  }, [pts, stats, probe, bayes, width]);

  const handleClick = (e) => {
    const c = getPointerCoords(e, canvasRef.current, RANGE);
    if (mode === 'probe') setProbe({ x: c.x, y: c.y });
    else setPts((prev) => [...prev, { x: c.x, y: c.y, label: Number(mode) }]);
  };

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Gaussian Bell Contours & Bayes Posterior</div>
          <div className="lab-hint">1σ & 2σ density ellipses · Click to move probe or add points</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} onClick={handleClick} style={{ cursor: 'crosshair' }} />
        </div>
        {/* Live Bayes Breakdown Bars */}
        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {bayes.map((b, i) => (
            <div key={i} className="metric-tile" style={{ padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: CLASS_COLORS[i] }}>
                  P(Class {i} | x)
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 700, color: CLASS_COLORS[i] }}>
                  {(b.posterior * 100).toFixed(1)}%
                </span>
              </div>
              <div className="progress-bar-track" style={{ height: 8, marginBottom: 8 }}>
                <div
                  style={{
                    height: '100%',
                    width: `${b.posterior * 100}%`,
                    background: CLASS_COLORS[i],
                    borderRadius: 99,
                    transition: 'width 0.18s ease',
                  }}
                />
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-2)' }}>
                Prior {b.prior.toFixed(2)} × L(x₁) {b.lx.toFixed(2)} × L(x₂) {b.ly.toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Bayes Controls</div>
        <ToggleGroup
          label="Click Action"
          value={mode}
          onChange={setMode}
          options={[
            { label: 'Move Probe', value: 'probe' },
            { label: 'Add C0', value: '0' },
            { label: 'Add C1', value: '1' },
          ]}
        />
        <div className="metrics-grid">
          <MetricTile label="Probe x₁" value={probe.x.toFixed(2)} />
          <MetricTile label="Probe x₂" value={probe.y.toFixed(2)} />
          <MetricTile label="C0 σ₁ / σ₂" value={`${stats[0].sx.toFixed(1)}/${stats[0].sy.toFixed(1)}`} color={PALETTE.cyan} />
          <MetricTile label="C1 σ₁ / σ₂" value={`${stats[1].sx.toFixed(1)}/${stats[1].sy.toFixed(1)}`} color={PALETTE.rose} />
        </div>
        <button
          type="button"
          className="lab-btn"
          onClick={() => setPts(makeGaussianSet(Math.floor(Math.random() * 999)))}
        >
          <Sparkles size={14} /> New Distributions
        </button>
        <div className="lab-callout">
          <strong>Notice:</strong> Even with zero kernels, unequal Gaussian spreads produce a naturally <strong>curved quadratic</strong> decision boundary!
        </div>
      </aside>
    </div>
  );
}
