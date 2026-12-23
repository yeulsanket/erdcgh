import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { SliderControl, ToggleGroup } from '../../components/LabUI';
import { setupCanvas } from '../canvasUtils';

const LANDSCAPES = {
  ravine: {
    name: 'Elongated Ravine',
    start: { x: -2.6, y: 2.0 },
    range: 3.2,
    f: (x, y) => 0.14 * x * x + 1.9 * y * y,
    grad: (x, y) => [0.28 * x, 3.8 * y],
  },
  saddle: {
    name: 'Saddle Point',
    start: { x: -0.18, y: 2.2 },
    range: 3.2,
    f: (x, y) => 0.55 * y * y - 0.55 * x * x + 0.08 * x ** 4,
    grad: (x, y) => [-1.1 * x + 0.32 * x ** 3, 1.1 * y],
  },
  hills: {
    name: 'Multi-Valley',
    start: { x: -2.3, y: 1.9 },
    range: 3.2,
    f: (x, y) => 0.18 * (x * x + y * y) + 0.65 * Math.sin(x * 1.45) * Math.cos(y * 1.45) + 0.7,
    grad: (x, y) => [
      0.36 * x + 0.65 * 1.45 * Math.cos(x * 1.45) * Math.cos(y * 1.45),
      0.36 * y - 0.65 * 1.45 * Math.sin(x * 1.45) * Math.sin(y * 1.45),
    ],
  },
};

const OPTS = [
  { id: 'sgd', label: 'SGD', color: '#FF4D6A' },
  { id: 'momentum', label: 'Momentum', color: '#FFB547' },
  { id: 'rmsprop', label: 'RMSProp', color: '#B27CFF' },
  { id: 'adam', label: 'Adam', color: '#35D8FF' },
];

function initState(start) {
  return {
    t: 0,
    sgd: { x: start.x, y: start.y, path: [[start.x, start.y]] },
    momentum: { x: start.x, y: start.y, vx: 0, vy: 0, path: [[start.x, start.y]] },
    rmsprop: { x: start.x, y: start.y, sx: 0, sy: 0, path: [[start.x, start.y]] },
    adam: { x: start.x, y: start.y, mx: 0, my: 0, vx: 0, vy: 0, path: [[start.x, start.y]] },
  };
}

export default function OptimizersLab() {
  const [landKey, setLandKey] = useState('ravine');
  const [lr, setLr] = useState(0.18);
  const [beta, setBeta] = useState(0.86);
  const [playing, setPlaying] = useState(true);
  const [width, setWidth] = useState(640);
  const [tick, setTick] = useState(0);

  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef(initState(LANDSCAPES.ravine.start));
  const startRef = useRef(LANDSCAPES.ravine.start);

  const land = LANDSCAPES[landKey];

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const restart = useCallback((customStart, key = landKey) => {
    const s = customStart || LANDSCAPES[key].start;
    startRef.current = s;
    stateRef.current = initState(s);
    setTick((t) => t + 1);
  }, [landKey]);

  const stepOptimizers = useCallback(() => {
    const st = stateRef.current;
    const { grad, range } = LANDSCAPES[landKey];
    const clampP = (v) => Math.max(-range, Math.min(range, v));
    st.t += 1;

    // 1. SGD
    {
      const [gx, gy] = grad(st.sgd.x, st.sgd.y);
      st.sgd.x = clampP(st.sgd.x - lr * gx);
      st.sgd.y = clampP(st.sgd.y - lr * gy);
      st.sgd.path.push([st.sgd.x, st.sgd.y]);
      if (st.sgd.path.length > 140) st.sgd.path.shift();
    }
    // 2. Momentum
    {
      const [gx, gy] = grad(st.momentum.x, st.momentum.y);
      st.momentum.vx = beta * st.momentum.vx + gx;
      st.momentum.vy = beta * st.momentum.vy + gy;
      st.momentum.x = clampP(st.momentum.x - lr * 0.45 * st.momentum.vx);
      st.momentum.y = clampP(st.momentum.y - lr * 0.45 * st.momentum.vy);
      st.momentum.path.push([st.momentum.x, st.momentum.y]);
      if (st.momentum.path.length > 140) st.momentum.path.shift();
    }
    // 3. RMSProp
    {
      const [gx, gy] = grad(st.rmsprop.x, st.rmsprop.y);
      st.rmsprop.sx = 0.9 * st.rmsprop.sx + 0.1 * gx * gx;
      st.rmsprop.sy = 0.9 * st.rmsprop.sy + 0.1 * gy * gy;
      st.rmsprop.x = clampP(st.rmsprop.x - (lr * 0.65 * gx) / (Math.sqrt(st.rmsprop.sx) + 1e-4));
      st.rmsprop.y = clampP(st.rmsprop.y - (lr * 0.65 * gy) / (Math.sqrt(st.rmsprop.sy) + 1e-4));
      st.rmsprop.path.push([st.rmsprop.x, st.rmsprop.y]);
      if (st.rmsprop.path.length > 140) st.rmsprop.path.shift();
    }
    // 4. Adam
    {
      const [gx, gy] = grad(st.adam.x, st.adam.y);
      const b1 = 0.9;
      const b2 = 0.999;
      st.adam.mx = b1 * st.adam.mx + (1 - b1) * gx;
      st.adam.my = b1 * st.adam.my + (1 - b1) * gy;
      st.adam.vx = b2 * st.adam.vx + (1 - b2) * gx * gx;
      st.adam.vy = b2 * st.adam.vy + (1 - b2) * gy * gy;
      const mhx = st.adam.mx / (1 - b1 ** st.t);
      const mhy = st.adam.my / (1 - b1 ** st.t);
      const vhx = st.adam.vx / (1 - b2 ** st.t);
      const vhy = st.adam.vy / (1 - b2 ** st.t);
      st.adam.x = clampP(st.adam.x - (lr * 0.72 * mhx) / (Math.sqrt(vhx) + 1e-4));
      st.adam.y = clampP(st.adam.y - (lr * 0.72 * mhy) / (Math.sqrt(vhy) + 1e-4));
      st.adam.path.push([st.adam.x, st.adam.y]);
      if (st.adam.path.length > 140) st.adam.path.shift();
    }
    setTick((t) => t + 1);
  }, [landKey, lr, beta]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      if (stateRef.current.t < 110) stepOptimizers();
    }, 65);
    return () => clearInterval(id);
  }, [playing, stepOptimizers]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const h = Math.round(Math.min(430, Math.max(300, width * 0.62)));
    const ctx = setupCanvas(canvas, width, h);
    const { f, range } = land;

    // Render contour heatmap
    const cell = 8;
    for (let py = 0; py < h; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * range - range;
        const y = range - (py / h) * 2 * range;
        const val = f(x, y);
        const norm = Math.tanh((val + (landKey === 'saddle' ? 3.5 : 0)) * 0.25);
        const r = Math.round(6 + norm * 38);
        const g = Math.round(14 + (1 - Math.abs(norm - 0.5) * 2) * 38);
        const b = Math.round(34 + (1 - norm) * 58);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px, py, cell + 1, cell + 1);

        // Crisp contour ring bands
        const band = Math.abs((val * 1.4) % 1);
        if (band < 0.08) {
          ctx.fillStyle = 'rgba(53,216,255,0.1)';
          ctx.fillRect(px, py, cell + 1, cell + 1);
        }
      }
    }

    const toPx = (x, y) => ({
      px: ((x + range) / (2 * range)) * width,
      py: ((range - y) / (2 * range)) * h,
    });

    // Global minimum star for ravine
    if (landKey === 'ravine') {
      const m = toPx(0, 0);
      ctx.fillStyle = '#22E5A8';
      ctx.font = '700 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', m.px, m.py + 6);
      ctx.textAlign = 'left';
    }

    // Start pin
    const sp = toPx(startRef.current.x, startRef.current.y);
    ctx.beginPath();
    ctx.arc(sp.px, sp.py, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Draw trajectories
    const st = stateRef.current;
    OPTS.forEach((opt) => {
      const trail = st[opt.id].path;
      ctx.save();
      ctx.strokeStyle = opt.color;
      ctx.shadowColor = opt.color;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      trail.forEach(([x, y], i) => {
        const pp = toPx(x, y);
        if (i === 0) ctx.moveTo(pp.px, pp.py);
        else ctx.lineTo(pp.px, pp.py);
      });
      ctx.stroke();

      const head = toPx(st[opt.id].x, st[opt.id].y);
      ctx.beginPath();
      ctx.arc(head.px, head.py, 6, 0, Math.PI * 2);
      ctx.fillStyle = opt.color;
      ctx.fill();
      ctx.strokeStyle = '#070C17';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    });
  }, [land, landKey, tick, width]);

  const handleClick = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 * land.range - land.range;
    const y = land.range - ((e.clientY - rect.top) / rect.height) * 2 * land.range;
    restart({ x, y }, landKey);
    setPlaying(true);
  };

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">2D Loss Landscape Optimizer Race</div>
          <div className="lab-hint">Click ANY spot on the contour map to drop all 4 optimizers from there!</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} onClick={handleClick} style={{ cursor: 'crosshair' }} />
        </div>
        <div className="lab-legend">
          {OPTS.map((o) => (
            <span className="legend-item" key={o.id}>
              <span className="legend-swatch" style={{ background: o.color }} />
              {o.label}
            </span>
          ))}
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Race Controls</div>
        <ToggleGroup
          label="Loss Landscape"
          value={landKey}
          onChange={(v) => {
            setLandKey(v);
            restart(LANDSCAPES[v].start, v);
            setPlaying(true);
          }}
          options={[
            { label: 'Ravine', value: 'ravine' },
            { label: 'Saddle', value: 'saddle' },
            { label: 'Multi-Valley', value: 'hills' },
          ]}
        />
        <SliderControl
          label="Learning Rate (α)"
          value={lr}
          min={0.04}
          max={0.42}
          step={0.02}
          onChange={setLr}
          displayValue={lr.toFixed(2)}
        />
        <SliderControl
          label="Momentum (β)"
          value={beta}
          min={0.3}
          max={0.96}
          step={0.02}
          onChange={setBeta}
          displayValue={beta.toFixed(2)}
        />
        <div className="btn-row">
          <button type="button" className="lab-btn primary" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause' : 'Race'}
          </button>
          <button type="button" className="lab-btn" onClick={() => restart(startRef.current, landKey)}>
            <RotateCcw size={14} /> Restart
          </button>
        </div>

        {/* Live Loss Readout List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {OPTS.map((o) => {
            const st = stateRef.current[o.id];
            const loss = land.f(st.x, st.y);
            return (
              <div key={o.id} className="metric-tile" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: o.color }}>{o.label}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>L = {loss.toFixed(3)}</span>
              </div>
            );
          })}
        </div>

        <div className="lab-callout">
          <strong>Watch this:</strong> On the <strong>Elongated Ravine</strong>, red SGD zig-zags wildly up and down the steep walls while cyan <strong>Adam</strong> zips directly into the ★!
        </div>
      </aside>
    </div>
  );
}
