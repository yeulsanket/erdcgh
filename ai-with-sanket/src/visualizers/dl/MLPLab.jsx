import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  makeXORDataset,
  makeCirclesDataset,
  makeSpiralDataset,
  makeBlobsDataset,
  toPixel,
  probToRgba,
  sigmoid,
  drawLossChart,
  PALETTE,
} from '../canvasUtils';

const RANGE = 5;

function actFn(z, type) {
  if (type === 'relu') return z > 0 ? z : 0.05 * z; // gentle leaky relu for smooth live training
  return Math.tanh(z);
}
function actDeriv(z, a, type) {
  if (type === 'relu') return z > 0 ? 1 : 0.05;
  return 1 - a * a;
}

function createNetwork(sizes) {
  const layers = [];
  for (let l = 1; l < sizes.length; l++) {
    const inN = sizes[l - 1];
    const outN = sizes[l];
    const scale = Math.sqrt(2 / (inN + outN));
    layers.push({
      inN,
      outN,
      W: Array.from({ length: outN }, () =>
        Array.from({ length: inN }, () => (Math.random() * 2 - 1) * scale * 1.4)
      ),
      b: Array.from({ length: outN }, () => 0),
    });
  }
  return layers;
}

function forwardNet(layers, x0, activation) {
  let a = x0;
  const cache = [{ a }];
  for (let l = 0; l < layers.length; l++) {
    const { W, b, outN, inN } = layers[l];
    const z = new Array(outN);
    const nextA = new Array(outN);
    const isLast = l === layers.length - 1;
    for (let j = 0; j < outN; j++) {
      let s = b[j];
      for (let i = 0; i < inN; i++) s += W[j][i] * a[i];
      z[j] = s;
      nextA[j] = isLast ? sigmoid(s) : actFn(s, activation);
    }
    cache.push({ z, a: nextA });
    a = nextA;
  }
  return { prob: a[0], cache };
}

function trainEpoch(layers, pts, lr, activation) {
  const n = pts.length;
  const dW = layers.map((l) => l.W.map((row) => row.map(() => 0)));
  const db = layers.map((l) => l.b.map(() => 0));
  let totalLoss = 0;
  let correct = 0;

  for (const p of pts) {
    const { prob, cache } = forwardNet(layers, [p.x / 4, p.y / 4], activation);
    const clamped = Math.min(1 - 1e-6, Math.max(1e-6, prob));
    totalLoss += -(p.label * Math.log(clamped) + (1 - p.label) * Math.log(1 - clamped));
    if ((prob >= 0.5 ? 1 : 0) === p.label) correct++;

    let delta = [prob - p.label];
    for (let l = layers.length - 1; l >= 0; l--) {
      const prevA = cache[l].a;
      const curZ = cache[l + 1].z;
      const curA = cache[l + 1].a;
      const nextDelta = new Array(layers[l].inN).fill(0);

      for (let j = 0; j < layers[l].outN; j++) {
        db[l][j] += delta[j];
        for (let i = 0; i < layers[l].inN; i++) {
          dW[l][j][i] += delta[j] * prevA[i];
          nextDelta[i] += layers[l].W[j][i] * delta[j];
        }
      }
      if (l > 0) {
        const prevZ = cache[l].z;
        for (let i = 0; i < layers[l].inN; i++) {
          nextDelta[i] *= actDeriv(prevZ[i], prevA[i], activation);
        }
        delta = nextDelta;
      }
      void curZ;
      void curA;
    }
  }

  for (let l = 0; l < layers.length; l++) {
    for (let j = 0; j < layers[l].outN; j++) {
      layers[l].b[j] -= lr * (db[l][j] / n);
      for (let i = 0; i < layers[l].inN; i++) {
        layers[l].W[j][i] -= lr * (dW[l][j][i] / n);
      }
    }
  }

  return { loss: totalLoss / n, acc: correct / n };
}

function NetworkGraph({ sizes, layers }) {
  const cols = sizes.length;
  const w = 360;
  const h = 150;
  const pos = sizes.map((count, cIdx) => {
    const x = 36 + (cIdx / (cols - 1)) * (w - 72);
    return Array.from({ length: count }, (_, i) => ({
      x,
      y: h / 2 + ((i - (count - 1) / 2) * Math.min(26, 118 / Math.max(count, 1))),
    }));
  });

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block', background: '#060B15' }}>
      {layers.map((layer, lIdx) =>
        layer.W.map((row, j) =>
          row.map((wt, i) => {
            const p1 = pos[lIdx][i];
            const p2 = pos[lIdx + 1][j];
            const mag = Math.min(4.2, Math.abs(wt) * 1.15);
            return (
              <line
                key={`${lIdx}-${j}-${i}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={wt >= 0 ? PALETTE.cyan : PALETTE.rose}
                strokeWidth={Math.max(0.6, mag)}
                strokeOpacity={Math.min(0.88, 0.16 + Math.abs(wt) * 0.25)}
              />
            );
          })
        )
      )}
      {pos.map((col, cIdx) =>
        col.map((p, i) => (
          <circle
            key={`n-${cIdx}-${i}`}
            cx={p.x}
            cy={p.y}
            r={cIdx === 0 || cIdx === pos.length - 1 ? 7 : 5.5}
            fill="#0F172A"
            stroke={cIdx === 0 ? PALETTE.mint : cIdx === pos.length - 1 ? PALETTE.amber : '#E2ECFF'}
            strokeWidth="1.8"
          />
        ))
      )}
    </svg>
  );
}

export default function MLPLab() {
  const [dataset, setDataset] = useState('xor');
  const [hiddenLayers, setHiddenLayers] = useState(2);
  const [neurons, setNeurons] = useState(6);
  const [activation, setActivation] = useState('tanh');
  const [lr, setLr] = useState(0.28);
  const [playing, setPlaying] = useState(true);
  const [epoch, setEpoch] = useState(0);
  const [metrics, setMetrics] = useState({ loss: 0.693, acc: 0.5 });
  const [lossHist, setLossHist] = useState([]);
  const [width, setWidth] = useState(640);
  const [renderTick, setRenderTick] = useState(0);

  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const lossRef = useRef(null);
  const netRef = useRef(null);
  const ptsRef = useRef(makeXORDataset(19, 14));

  const sizes = [2, ...Array(hiddenLayers).fill(neurons), 1];

  const resetNet = useCallback(
    (ds = dataset, hL = hiddenLayers, nP = neurons) => {
      const nextSizes = [2, ...Array(hL).fill(nP), 1];
      netRef.current = createNetwork(nextSizes);
      if (ds === 'xor') ptsRef.current = makeXORDataset(19, 14);
      else if (ds === 'circles') ptsRef.current = makeCirclesDataset(11, 24);
      else if (ds === 'spiral') ptsRef.current = makeSpiralDataset(23, 28);
      else ptsRef.current = makeBlobsDataset(7, 20);
      setEpoch(0);
      setLossHist([]);
      setMetrics({ loss: 0.693, acc: 0.5 });
      setRenderTick((t) => t + 1);
    },
    [dataset, hiddenLayers, neurons]
  );

  if (!netRef.current) {
    netRef.current = createNetwork(sizes);
  }

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      let last;
      for (let s = 0; s < 5; s++) {
        last = trainEpoch(netRef.current, ptsRef.current, lr, activation);
      }
      setEpoch((e) => e + 5);
      setMetrics(last);
      setLossHist((h) => [...h.slice(-90), last.loss]);
      setRenderTick((t) => t + 1);
    }, 60);
    return () => clearInterval(id);
  }, [playing, lr, activation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !netRef.current) return;
    const height = Math.round(Math.min(380, Math.max(260, width * 0.54)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, false);

    const cell = 12;
    for (let py = 0; py < height; py += cell) {
      for (let px = 0; px < width; px += cell) {
        const x = (px / width) * 2 * RANGE - RANGE;
        const y = RANGE - (py / height) * 2 * RANGE;
        const { prob } = forwardNet(netRef.current, [x / 4, y / 4], activation);
        ctx.fillStyle = probToRgba(prob, 0.58);
        ctx.fillRect(px, py, cell + 1, cell + 1);
      }
    }

    for (const p of ptsRef.current) {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = p.label === 1 ? PALETTE.cyan : PALETTE.rose;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#070C17';
      ctx.stroke();
    }
  }, [renderTick, width, activation]);

  useEffect(() => {
    const c = lossRef.current;
    if (!c) return;
    const lw = Math.max(140, Math.floor((width - 12) / 2));
    const ctx = setupCanvas(c, lw, 118);
    drawLossChart(ctx, lw, 118, lossHist, PALETTE.amber, 'Backprop Log Loss');
  }, [lossHist, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Live Neural Network Decision Field (Epoch {epoch})</div>
          <div className="lab-hint">Real pure-JS forward + backward pass running live in browser</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} />
        </div>
        <div className="lab-subgrid">
          <div className="lab-canvas-box">
            <div style={{ padding: '6px 10px', fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-3)' }}>
              LIVE WEIGHTS ({sizes.join(' → ')}) · CYAN (+) / ROSE (−)
            </div>
            <NetworkGraph sizes={sizes} layers={netRef.current} />
          </div>
          <div className="lab-canvas-box">
            <canvas ref={lossRef} />
          </div>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Architecture & Training</div>
        <ToggleGroup
          label="Dataset"
          value={dataset}
          onChange={(v) => {
            setDataset(v);
            resetNet(v, hiddenLayers, neurons);
          }}
          options={[
            { label: 'XOR', value: 'xor' },
            { label: 'Circles', value: 'circles' },
            { label: 'Spiral', value: 'spiral' },
            { label: 'Blobs', value: 'blobs' },
          ]}
        />
        <SliderControl
          label="Hidden Layers"
          value={hiddenLayers}
          min={1}
          max={3}
          step={1}
          onChange={(v) => {
            setHiddenLayers(v);
            resetNet(dataset, v, neurons);
          }}
        />
        <SliderControl
          label="Neurons / Layer"
          value={neurons}
          min={2}
          max={8}
          step={1}
          onChange={(v) => {
            setNeurons(v);
            resetNet(dataset, hiddenLayers, v);
          }}
        />
        <ToggleGroup
          label="Activation"
          value={activation}
          onChange={setActivation}
          options={[
            { label: 'Tanh', value: 'tanh' },
            { label: 'Leaky ReLU', value: 'relu' },
          ]}
        />
        <SliderControl
          label="Learning Rate"
          value={lr}
          min={0.05}
          max={0.6}
          step={0.05}
          onChange={setLr}
          displayValue={lr.toFixed(2)}
        />
        <div className="btn-row">
          <button type="button" className="lab-btn primary" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause' : 'Train'}
          </button>
          <button type="button" className="lab-btn" onClick={() => resetNet(dataset, hiddenLayers, neurons)}>
            <RotateCcw size={14} /> Re-Init
          </button>
        </div>
        <div className="metrics-grid">
          <MetricTile label="Loss" value={metrics.loss.toFixed(3)} color={PALETTE.rose} />
          <MetricTile label="Accuracy" value={`${(metrics.acc * 100).toFixed(0)}%`} color={PALETTE.mint} />
        </div>
        <div className="lab-callout">
          <strong>Try this:</strong> Switch to <strong>Spiral</strong> with 2 hidden layers × 8 neurons and watch the neural network literally untangle a double spiral live!
        </div>
      </aside>
    </div>
  );
}
