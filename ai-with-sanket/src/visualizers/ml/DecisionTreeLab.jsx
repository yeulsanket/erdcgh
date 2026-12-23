import { useState, useRef, useEffect, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import {
  setupCanvas,
  drawGrid,
  getPointerCoords,
  toPixel,
  makeXORDataset,
  makeBlobsDataset,
  makeCirclesDataset,
  PALETTE,
} from '../canvasUtils';

const RANGE = 5;

function impurity(pts, criterion) {
  if (!pts.length) return 0;
  const c1 = pts.filter((p) => p.label === 1).length;
  const p1 = c1 / pts.length;
  const p0 = 1 - p1;
  if (criterion === 'entropy') {
    const h0 = p0 > 0 ? -p0 * Math.log2(p0) : 0;
    const h1 = p1 > 0 ? -p1 * Math.log2(p1) : 0;
    return h0 + h1;
  }
  return 1 - (p0 * p0 + p1 * p1);
}

function buildTree(pts, depth, maxDepth, criterion) {
  const c1 = pts.filter((p) => p.label === 1).length;
  const c0 = pts.length - c1;
  const imp = impurity(pts, criterion);
  const prob = pts.length ? c1 / pts.length : 0.5;

  if (depth >= maxDepth || pts.length < 4 || c0 === 0 || c1 === 0) {
    return { leaf: true, prob, count: pts.length, c0, c1, imp, pred: prob >= 0.5 ? 1 : 0 };
  }

  let bestGain = 1e-6;
  let bestAxis = null;
  let bestThr = null;
  let bestL = null;
  let bestR = null;

  for (const axis of ['x', 'y']) {
    const vals = [...new Set(pts.map((p) => p[axis]))].sort((a, b) => a - b);
    for (let i = 0; i < vals.length - 1; i++) {
      const thr = (vals[i] + vals[i + 1]) / 2;
      const left = pts.filter((p) => p[axis] <= thr);
      const right = pts.filter((p) => p[axis] > thr);
      if (!left.length || !right.length) continue;
      const gain =
        imp -
        (left.length / pts.length) * impurity(left, criterion) -
        (right.length / pts.length) * impurity(right, criterion);
      if (gain > bestGain) {
        bestGain = gain;
        bestAxis = axis;
        bestThr = thr;
        bestL = left;
        bestR = right;
      }
    }
  }

  if (!bestAxis) {
    return { leaf: true, prob, count: pts.length, c0, c1, imp, pred: prob >= 0.5 ? 1 : 0 };
  }

  return {
    leaf: false,
    axis: bestAxis,
    thr: bestThr,
    gain: bestGain,
    count: pts.length,
    c0,
    c1,
    imp,
    prob,
    left: buildTree(bestL, depth + 1, maxDepth, criterion),
    right: buildTree(bestR, depth + 1, maxDepth, criterion),
  };
}

function predictTree(node, x, y) {
  if (node.leaf) return node;
  const val = node.axis === 'x' ? x : y;
  return val <= node.thr ? predictTree(node.left, x, y) : predictTree(node.right, x, y);
}

function countNodes(node) {
  if (!node) return 0;
  return node.leaf ? 1 : 1 + countNodes(node.left) + countNodes(node.right);
}

function TreeDiagram({ node }) {
  const layout = useMemo(() => {
    const nodes = [];
    const edges = [];
    const place = (n, x, y, dx, depth) => {
      const id = nodes.length;
      nodes.push({ id, n, x, y, depth });
      if (!n.leaf && depth < 3) {
        const lid = place(n.left, x - dx, y + 58, dx / 2, depth + 1);
        const rid = place(n.right, x + dx, y + 58, dx / 2, depth + 1);
        edges.push({ x1: x, y1: y + 18, x2: nodes[lid].x, y2: nodes[lid].y - 18, lbl: '≤' });
        edges.push({ x1: x, y1: y + 18, x2: nodes[rid].x, y2: nodes[rid].y - 18, lbl: '>' });
      }
      return id;
    };
    place(node, 310, 26, 145, 0);
    return { nodes, edges };
  }, [node]);

  return (
    <svg viewBox="0 0 620 225" style={{ width: '100%', height: 'auto', display: 'block', background: '#060B15' }}>
      {layout.edges.map((e, i) => (
        <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="rgba(148,163,184,0.35)" strokeWidth="1.4" />
      ))}
      {layout.nodes.map(({ id, n, x, y }) => {
        const fill = n.leaf ? (n.pred === 1 ? 'rgba(53,216,255,0.22)' : 'rgba(255,77,106,0.22)') : '#0F172A';
        const stroke = n.leaf ? (n.pred === 1 ? PALETTE.cyan : PALETTE.rose) : 'rgba(53,216,255,0.45)';
        return (
          <g key={id} transform={`translate(${x - 42}, ${y - 18})`}>
            <rect width="84" height="36" rx="7" fill={fill} stroke={stroke} strokeWidth="1.4" />
            <text x="42" y="15" textAnchor="middle" fill="#F4F8FF" fontSize="9.5" fontFamily="JetBrains Mono" fontWeight="700">
              {n.leaf ? `C${n.pred} (${(n.prob * 100).toFixed(0)}%)` : `${n.axis} ≤ ${n.thr.toFixed(1)}`}
            </text>
            <text x="42" y="28" textAnchor="middle" fill="#8CA0C2" fontSize="8.5" fontFamily="JetBrains Mono">
              I:{n.imp.toFixed(2)} n:{n.count}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function DecisionTreeLab() {
  const [dataset, setDataset] = useState('xor');
  const [pts, setPts] = useState(() => makeXORDataset(19, 12));
  const [maxDepth, setMaxDepth] = useState(3);
  const [criterion, setCriterion] = useState('gini');
  const [activeClass, setActiveClass] = useState(1);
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

  const loadDataset = (type) => {
    setDataset(type);
    const seed = Math.floor(Math.random() * 900) + 1;
    if (type === 'xor') setPts(makeXORDataset(seed, 12));
    else if (type === 'circles') setPts(makeCirclesDataset(seed, 22));
    else setPts(makeBlobsDataset(seed, 18));
  };

  const tree = useMemo(() => buildTree(pts, 0, maxDepth, criterion), [pts, maxDepth, criterion]);
  const acc = useMemo(() => {
    if (!pts.length) return 0;
    return pts.filter((p) => predictTree(tree, p.x, p.y).pred === p.label).length / pts.length;
  }, [pts, tree]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const height = Math.round(Math.min(390, Math.max(270, width * 0.56)));
    const ctx = setupCanvas(canvas, width, height);
    drawGrid(ctx, width, height, 48, false);

    // Draw recursive axis-aligned boxes
    const paintBox = (node, x0, x1, y0, y1) => {
      if (node.leaf) {
        const a = toPixel(x0, y1, width, height, RANGE);
        const b = toPixel(x1, y0, width, height, RANGE);
        ctx.fillStyle = node.pred === 1 ? 'rgba(53,216,255,0.22)' : 'rgba(255,77,106,0.22)';
        ctx.fillRect(a.px, a.py, b.px - a.px, b.py - a.py);
        return;
      }
      if (node.axis === 'x') {
        paintBox(node.left, x0, node.thr, y0, y1);
        paintBox(node.right, node.thr, x1, y0, y1);
        const pTop = toPixel(node.thr, y1, width, height, RANGE);
        const pBot = toPixel(node.thr, y0, width, height, RANGE);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pTop.px, pTop.py);
        ctx.lineTo(pBot.px, pBot.py);
        ctx.stroke();
      } else {
        paintBox(node.left, x0, x1, y0, node.thr);
        paintBox(node.right, x0, x1, node.thr, y1);
        const pL = toPixel(x0, node.thr, width, height, RANGE);
        const pR = toPixel(x1, node.thr, width, height, RANGE);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pL.px, pL.py);
        ctx.lineTo(pR.px, pR.py);
        ctx.stroke();
      }
    };
    paintBox(tree, -RANGE, RANGE, -RANGE, RANGE);

    for (const p of pts) {
      const { px, py } = toPixel(p.x, p.y, width, height, RANGE);
      ctx.beginPath();
      ctx.arc(px, py, 5.8, 0, Math.PI * 2);
      ctx.fillStyle = p.label === 1 ? PALETTE.cyan : PALETTE.rose;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#070C17';
      ctx.stroke();
    }
  }, [tree, pts, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Recursive Axis-Aligned Partitions</div>
          <div className="lab-hint">Click to add Class {activeClass} points & watch splits recompute</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas
            ref={canvasRef}
            onClick={(e) => {
              const c = getPointerCoords(e, canvasRef.current, RANGE);
              setPts((prev) => [...prev, { x: c.x, y: c.y, label: activeClass }]);
            }}
            style={{ cursor: 'crosshair' }}
          />
        </div>
        <div className="lab-canvas-box" style={{ marginTop: 12 }}>
          <div style={{ padding: '8px 12px', fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-3)', borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
            LEARNED TREE STRUCTURE (UP TO DEPTH 3 SHOWN)
          </div>
          <TreeDiagram node={tree} />
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Tree Parameters</div>
        <ToggleGroup
          label="Dataset"
          value={dataset}
          onChange={loadDataset}
          options={[
            { label: 'XOR', value: 'xor' },
            { label: 'Circles', value: 'circles' },
            { label: 'Blobs', value: 'blobs' },
          ]}
        />
        <SliderControl label="Max Depth" value={maxDepth} min={1} max={7} step={1} onChange={setMaxDepth} />
        <ToggleGroup
          label="Impurity Criterion"
          value={criterion}
          onChange={setCriterion}
          options={[
            { label: 'Gini', value: 'gini' },
            { label: 'Entropy', value: 'entropy' },
          ]}
        />
        <ToggleGroup
          label="Add Point Class"
          value={activeClass}
          onChange={setActiveClass}
          options={[
            { label: '● Rose (0)', value: 0 },
            { label: '● Cyan (1)', value: 1 },
          ]}
        />
        <div className="metrics-grid">
          <MetricTile label="Accuracy" value={`${(acc * 100).toFixed(0)}%`} color={PALETTE.mint} />
          <MetricTile label="Total Nodes" value={countNodes(tree)} color={PALETTE.cyan} />
          <MetricTile label="Root Impurity" value={tree.imp.toFixed(3)} color={PALETTE.amber} />
          <MetricTile label="Samples" value={pts.length} />
        </div>
        <button type="button" className="lab-btn" onClick={() => loadDataset(dataset)}>
          <Sparkles size={14} /> Regenerate Points
        </button>
        <div className="lab-callout">
          <strong>Try this:</strong> Switch to <strong>Circles</strong> and sweep Max Depth from 1 → 6 to watch boxy stairs approximate a smooth ring!
        </div>
      </aside>
    </div>
  );
}
