import { useState, useRef, useEffect } from 'react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import { setupCanvas, PALETTE } from '../canvasUtils';

const ACTIVATIONS = {
  relu: {
    name: 'ReLU',
    fn: (z) => Math.max(0, z),
    df: (z) => (z > 0 ? 1 : 0),
    color: PALETTE.cyan,
    note: 'Sparse & fast; kills negative gradients (dying ReLU risk).',
  },
  leaky: {
    name: 'Leaky ReLU',
    fn: (z) => (z >= 0 ? z : 0.1 * z),
    df: (z) => (z >= 0 ? 1 : 0.1),
    color: PALETTE.mint,
    note: 'Tiny negative slope 0.1 keeps gradients flowing everywhere.',
  },
  sigmoid: {
    name: 'Sigmoid',
    fn: (z) => 1 / (1 + Math.exp(-z)),
    df: (z) => {
      const s = 1 / (1 + Math.exp(-z));
      return s * (1 - s);
    },
    color: PALETTE.rose,
    note: 'Maps to (0,1). Max derivative is ONLY 0.25 → vanishing gradients!',
  },
  tanh: {
    name: 'Tanh',
    fn: (z) => Math.tanh(z),
    df: (z) => 1 - Math.tanh(z) ** 2,
    color: PALETTE.amber,
    note: 'Zero-centered (−1, 1), still saturates at large |z|.',
  },
  gelu: {
    name: 'GELU',
    fn: (z) => 0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z ** 3))),
    df: (z) => {
      const h = 1e-4;
      const g = (x) => 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x ** 3)));
      return (g(z + h) - g(z - h)) / (2 * h);
    },
    color: PALETTE.violet,
    note: 'Smooth probabilistic gating used in GPT, BERT & Gemini.',
  },
};

export default function PerceptronLab() {
  const [x1, setX1] = useState(1.2);
  const [x2, setX2] = useState(-0.6);
  const [w1, setW1] = useState(1.1);
  const [w2, setW2] = useState(-0.8);
  const [bias, setBias] = useState(0.2);
  const [actKey, setActKey] = useState('gelu');
  const [showDeriv, setShowDeriv] = useState(true);
  const [width, setWidth] = useState(640);

  const boxRef = useRef(null);
  const plotRef = useRef(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const act = ACTIVATIONS[actKey];
  const z = w1 * x1 + w2 * x2 + bias;
  const out = act.fn(z);
  const grad = act.df(z);

  useEffect(() => {
    const c = plotRef.current;
    if (!c) return;
    const h = 250;
    const ctx = setupCanvas(c, width, h);
    ctx.fillStyle = '#070C17';
    ctx.fillRect(0, 0, width, h);

    const zMin = -5;
    const zMax = 5;
    const yMin = actKey === 'sigmoid' ? -0.35 : -2.2;
    const yMax = actKey === 'sigmoid' ? 1.35 : 4.2;

    const pxOf = (zv) => 38 + ((zv - zMin) / (zMax - zMin)) * (width - 58);
    const pyOf = (yv) => h - 28 - ((yv - yMin) / (yMax - yMin)) * (h - 52);

    // Axes
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(38, pyOf(0));
    ctx.lineTo(width - 20, pyOf(0));
    ctx.moveTo(pxOf(0), 18);
    ctx.lineTo(pxOf(0), h - 22);
    ctx.stroke();

    // Derivative curve
    if (showDeriv) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(255, 181, 71, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const zv = zMin + (i / 180) * (zMax - zMin);
        const dv = act.df(zv);
        const px = pxOf(zv);
        const py = pyOf(dv);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Activation curve
    ctx.save();
    ctx.shadowColor = act.color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = act.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const zv = zMin + (i / 180) * (zMax - zMin);
      const fv = act.fn(zv);
      const px = pxOf(zv);
      const py = pyOf(fv);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Active neuron marker (z, f(z))
    const clampedZ = Math.max(zMin, Math.min(zMax, z));
    const mx = pxOf(clampedZ);
    const my = pyOf(out);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(mx, pyOf(0));
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = act.color;
    ctx.stroke();

    ctx.fillStyle = '#E2ECFF';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(`f(${z.toFixed(2)}) = ${out.toFixed(2)}`, Math.min(width - 140, Math.max(44, mx + 12)), Math.max(22, my - 10));
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${act.name.toUpperCase()} & DERIVATIVE f′(z)`, 44, 18);
  }, [act, actKey, z, out, showDeriv, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Live Artificial Neuron Forward Flow</div>
          <div className="lab-hint">Drag inputs/weights on the right to watch z and f(z) travel live</div>
        </div>
        {/* Clean SVG Single Neuron Schematic */}
        <div className="lab-canvas-box" ref={boxRef} style={{ marginBottom: 12, padding: '8px 0' }}>
          <svg viewBox="0 0 640 165" style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Edges */}
            <line x1="120" y1="42" x2="295" y2="82" stroke={w1 >= 0 ? PALETTE.cyan : PALETTE.rose} strokeWidth={Math.max(1.5, Math.abs(w1) * 3)} strokeOpacity="0.85" />
            <line x1="120" y1="122" x2="295" y2="82" stroke={w2 >= 0 ? PALETTE.cyan : PALETTE.rose} strokeWidth={Math.max(1.5, Math.abs(w2) * 3)} strokeOpacity="0.85" />
            <line x1="345" y1="82" x2="435" y2="82" stroke={PALETTE.amber} strokeWidth="2.5" />
            <line x1="485" y1="82" x2="555" y2="82" stroke={act.color} strokeWidth="2.5" />

            {/* Input Nodes */}
            <circle cx="95" cy="42" r="26" fill="#0F172A" stroke={PALETTE.cyan} strokeWidth="2.2" />
            <text x="95" y="39" textAnchor="middle" fill="#8CA0C2" fontSize="10" fontFamily="JetBrains Mono">x₁</text>
            <text x="95" y="53" textAnchor="middle" fill="#F4F8FF" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono">{x1.toFixed(1)}</text>

            <circle cx="95" cy="122" r="26" fill="#0F172A" stroke={PALETTE.cyan} strokeWidth="2.2" />
            <text x="95" y="119" textAnchor="middle" fill="#8CA0C2" fontSize="10" fontFamily="JetBrains Mono">x₂</text>
            <text x="95" y="133" textAnchor="middle" fill="#F4F8FF" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono">{x2.toFixed(1)}</text>

            {/* Weight Pills */}
            <rect x="172" y="42" width="60" height="22" rx="6" fill="#070C17" stroke={w1 >= 0 ? PALETTE.cyan : PALETTE.rose} />
            <text x="202" y="57" textAnchor="middle" fill="#F4F8FF" fontSize="11" fontFamily="JetBrains Mono">w₁={w1.toFixed(1)}</text>

            <rect x="172" y="100" width="60" height="22" rx="6" fill="#070C17" stroke={w2 >= 0 ? PALETTE.cyan : PALETTE.rose} />
            <text x="202" y="115" textAnchor="middle" fill="#F4F8FF" fontSize="11" fontFamily="JetBrains Mono">w₂={w2.toFixed(1)}</text>

            {/* Sum Node */}
            <circle cx="320" cy="82" r="34" fill="#0F172A" stroke={PALETTE.amber} strokeWidth="2.6" />
            <text x="320" y="75" textAnchor="middle" fill="#FFB547" fontSize="10" fontFamily="JetBrains Mono">Σ + b</text>
            <text x="320" y="94" textAnchor="middle" fill="#F4F8FF" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono">{z.toFixed(2)}</text>
            <text x="320" y="138" textAnchor="middle" fill="#8CA0C2" fontSize="11" fontFamily="JetBrains Mono">bias b = {bias.toFixed(1)}</text>

            {/* Activation Box */}
            <rect x="425" y="52" width="70" height="60" rx="12" fill="#0F172A" stroke={act.color} strokeWidth="2.6" />
            <text x="460" y="78" textAnchor="middle" fill={act.color} fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">{act.name}</text>
            <text x="460" y="96" textAnchor="middle" fill="#8CA0C2" fontSize="10" fontFamily="JetBrains Mono">f(z)</text>

            {/* Output */}
            <circle cx="578" cy="82" r="28" fill="#0F172A" stroke={PALETTE.mint} strokeWidth="2.6" />
            <text x="578" y="77" textAnchor="middle" fill="#22E5A8" fontSize="10" fontFamily="JetBrains Mono">out</text>
            <text x="578" y="93" textAnchor="middle" fill="#F4F8FF" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono">{out.toFixed(2)}</text>
          </svg>
        </div>

        <div className="lab-canvas-box">
          <canvas ref={plotRef} />
        </div>
        <div className="lab-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: act.color }} />
            Activation f(z)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.amber }} />
            Derivative f′(z) (gradient flow)
          </span>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Neuron Parameters</div>
        <ToggleGroup
          label="Activation Function"
          value={actKey}
          onChange={setActKey}
          options={[
            { label: 'ReLU', value: 'relu' },
            { label: 'Leaky', value: 'leaky' },
            { label: 'Sigmoid', value: 'sigmoid' },
            { label: 'Tanh', value: 'tanh' },
            { label: 'GELU', value: 'gelu' },
          ]}
        />
        <SliderControl label="Input x₁" value={x1} min={-3} max={3} step={0.1} onChange={setX1} displayValue={x1.toFixed(1)} />
        <SliderControl label="Input x₂" value={x2} min={-3} max={3} step={0.1} onChange={setX2} displayValue={x2.toFixed(1)} />
        <SliderControl label="Weight w₁" value={w1} min={-2.5} max={2.5} step={0.1} onChange={setW1} displayValue={w1.toFixed(1)} />
        <SliderControl label="Weight w₂" value={w2} min={-2.5} max={2.5} step={0.1} onChange={setW2} displayValue={w2.toFixed(1)} />
        <SliderControl label="Bias (b)" value={bias} min={-3} max={3} step={0.1} onChange={setBias} displayValue={bias.toFixed(1)} />
        <button
          type="button"
          className={`lab-btn ${showDeriv ? 'active' : ''}`}
          onClick={() => setShowDeriv((s) => !s)}
        >
          {showDeriv ? 'Hide Derivative f′(z)' : 'Show Derivative f′(z)'}
        </button>
        <div className="metrics-grid cols-3">
          <MetricTile label="z" value={z.toFixed(2)} color={PALETTE.amber} />
          <MetricTile label="f(z)" value={out.toFixed(2)} color={act.color} />
          <MetricTile label="f′(z)" value={grad.toFixed(2)} color={grad < 0.08 ? PALETTE.rose : PALETTE.mint} />
        </div>
        <div className="lab-callout">{act.note}</div>
      </aside>
    </div>
  );
}
