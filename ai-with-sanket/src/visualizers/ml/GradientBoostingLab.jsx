import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { SliderControl, MetricTile } from '../../components/LabUI';
import { setupCanvas, PALETTE, mulberry32, randNormal } from '../canvasUtils';

function makeWaveData(seed = 3) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < 28; i++) {
    const x = -4 + (i / 27) * 8;
    const y = Math.sin(x * 0.95) * 2.1 + Math.cos(x * 0.45) * 0.7 + randNormal(rng) * 0.25;
    pts.push({ x, y });
  }
  return pts;
}

// Fit a 1D regression stump (best single threshold)
function fitStump(pts, targets) {
  let bestErr = Infinity;
  let best = { thr: 0, lVal: 0, rVal: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const thr = (pts[i].x + pts[i + 1].x) / 2;
    let ls = 0;
    let lc = 0;
    let rs = 0;
    let rc = 0;
    for (let j = 0; j < pts.length; j++) {
      if (pts[j].x <= thr) {
        ls += targets[j];
        lc++;
      } else {
        rs += targets[j];
        rc++;
      }
    }
    if (!lc || !rc) continue;
    const lv = ls / lc;
    const rv = rs / rc;
    let err = 0;
    for (let j = 0; j < pts.length; j++) {
      const p = pts[j].x <= thr ? lv : rv;
      err += (targets[j] - p) ** 2;
    }
    if (err < bestErr) {
      bestErr = err;
      best = { thr, lVal: lv, rVal: rv };
    }
  }
  return best;
}

export default function GradientBoostingLab() {
  const [seed, setSeed] = useState(3);
  const [rounds, setRounds] = useState(6);
  const [lr, setLr] = useState(0.45);
  const [width, setWidth] = useState(640);

  const boxRef = useRef(null);
  const mainRef = useRef(null);
  const resRef = useRef(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = useMemo(() => makeWaveData(seed), [seed]);

  const boosted = useMemo(() => {
    const f0 = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const preds = pts.map(() => f0);
    const stumps = [];
    let residuals = pts.map((p, i) => p.y - preds[i]);
    for (let m = 0; m < rounds; m++) {
      const stump = fitStump(pts, residuals);
      stumps.push(stump);
      for (let i = 0; i < pts.length; i++) {
        const val = pts[i].x <= stump.thr ? stump.lVal : stump.rVal;
        preds[i] += lr * val;
        residuals[i] = pts[i].y - preds[i];
      }
    }
    const mse = residuals.reduce((s, r) => s + r * r, 0) / pts.length;
    const predictX = (x) => {
      let y = f0;
      for (const s of stumps) y += lr * (x <= s.thr ? s.lVal : s.rVal);
      return y;
    };
    return { f0, stumps, preds, residuals, mse, predictX };
  }, [pts, rounds, lr]);

  const lastStump = boosted.stumps[boosted.stumps.length - 1];

  // Top canvas: ensemble curve F_m(x)
  useEffect(() => {
    const c = mainRef.current;
    if (!c) return;
    const h = 250;
    const ctx = setupCanvas(c, width, h);
    ctx.fillStyle = '#070C17';
    ctx.fillRect(0, 0, width, h);

    const toPx = (x, y) => ({
      px: 34 + ((x + 4.3) / 8.6) * (width - 54),
      py: h / 2 - (y / 3.4) * (h * 0.43),
    });

    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(width, h / 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText(`CUMULATIVE ENSEMBLE F_${rounds}(x)`, 14, 18);

    // Baseline dashed
    const bL = toPx(-4.3, boosted.f0);
    const bR = toPx(4.3, boosted.f0);
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.beginPath();
    ctx.moveTo(bL.px, bL.py);
    ctx.lineTo(bR.px, bR.py);
    ctx.stroke();
    ctx.restore();

    // Residual vertical connectors
    pts.forEach((p, i) => {
      const a = toPx(p.x, p.y);
      const b = toPx(p.x, boosted.preds[i]);
      ctx.strokeStyle = 'rgba(255,77,106,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
    });

    // Ensemble step curve
    ctx.save();
    ctx.shadowColor = PALETTE.cyan;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 220; i++) {
      const x = -4.2 + (i / 220) * 8.4;
      const pp = toPx(x, boosted.predictX(x));
      if (i === 0) ctx.moveTo(pp.px, pp.py);
      else ctx.lineTo(pp.px, pp.py);
    }
    ctx.stroke();
    ctx.restore();

    for (const p of pts) {
      const { px, py } = toPx(p.x, p.y);
      ctx.beginPath();
      ctx.arc(px, py, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.mint;
      ctx.fill();
      ctx.strokeStyle = '#070C17';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }, [pts, boosted, rounds, width]);

  // Bottom canvas: residual plot + latest stump fit
  useEffect(() => {
    const c = resRef.current;
    if (!c) return;
    const h = 155;
    const ctx = setupCanvas(c, width, h);
    ctx.fillStyle = '#060B15';
    ctx.fillRect(0, 0, width, h);

    const toPx = (x, r) => ({
      px: 34 + ((x + 4.3) / 8.6) * (width - 54),
      py: h / 2 - (r / 3.4) * (h * 0.42),
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(width, h / 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText('LEFTOVER RESIDUALS  rᵢ = yᵢ − F(xᵢ)', 14, 18);

    // Draw bars for residuals
    pts.forEach((p, i) => {
      const zero = toPx(p.x, 0);
      const top = toPx(p.x, boosted.residuals[i]);
      ctx.strokeStyle = PALETTE.rose;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(zero.px, zero.py);
      ctx.lineTo(top.px, top.py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(top.px, top.py, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.rose;
      ctx.fill();
    });

    // Latest weak stump line overlay
    if (lastStump) {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      const p1 = toPx(-4.2, lastStump.lVal);
      const p2 = toPx(lastStump.thr, lastStump.lVal);
      const p3 = toPx(lastStump.thr, lastStump.rVal);
      const p4 = toPx(4.2, lastStump.rVal);
      ctx.beginPath();
      ctx.moveTo(p1.px, p1.py);
      ctx.lineTo(p2.px, p2.py);
      ctx.lineTo(p3.px, p3.py);
      ctx.lineTo(p4.px, p4.py);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [pts, boosted, lastStump, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Sequential Residual Boosting</div>
          <div className="lab-hint">Step rounds 0 → 20 and watch residuals flatten toward zero</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={mainRef} />
        </div>
        <div className="lab-canvas-box" style={{ marginTop: 12 }}>
          <canvas ref={resRef} />
        </div>
        <div className="lab-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.cyan }} />
            Cumulative F(x)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.rose }} />
            Remaining residuals
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.amber }} />
            Latest weak stump hₘ(x)
          </span>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Boosting Stage Controls</div>
        <SliderControl label="Boosting Rounds (M)" value={rounds} min={0} max={24} step={1} onChange={setRounds} />
        <div className="btn-row">
          <button type="button" className="lab-btn" onClick={() => setRounds((r) => Math.max(0, r - 1))}>
            <ChevronLeft size={14} /> Prev
          </button>
          <button type="button" className="lab-btn primary" onClick={() => setRounds((r) => Math.min(24, r + 1))}>
            Next Round <ChevronRight size={14} />
          </button>
        </div>
        <SliderControl
          label="Learning Rate (η)"
          value={lr}
          min={0.1}
          max={1.0}
          step={0.05}
          onChange={setLr}
          displayValue={lr.toFixed(2)}
        />
        <div className="metrics-grid">
          <MetricTile label="Current MSE" value={boosted.mse.toFixed(3)} color={PALETTE.rose} />
          <MetricTile label="Trees Added" value={rounds} color={PALETTE.cyan} />
        </div>
        <button type="button" className="lab-btn" onClick={() => setSeed((s) => s + 11)}>
          <Sparkles size={14} /> New Wave Data
        </button>
        <div className="lab-callout">
          <strong>Aha moment:</strong> Set Learning Rate η = 1.0 vs η = 0.25 — smaller shrinkage steps glide smoothly without wild staircase jumps!
        </div>
      </aside>
    </div>
  );
}
