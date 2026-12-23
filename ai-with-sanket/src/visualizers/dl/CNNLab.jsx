import { useState, useEffect, useMemo } from 'react';
import { Play, Pause, Trash2 } from 'lucide-react';
import { ToggleGroup, MetricTile } from '../../components/LabUI';
import { PALETTE } from '../canvasUtils';

const SIZE = 8;

const KERNELS = {
  sobelX: {
    name: 'Sobel X (Vertical)',
    matrix: [
      [-1, 0, 1],
      [-2, 0, 2],
      [-1, 0, 1],
    ],
  },
  sobelY: {
    name: 'Sobel Y (Horizontal)',
    matrix: [
      [-1, -2, -1],
      [0, 0, 0],
      [1, 2, 1],
    ],
  },
  edge: {
    name: 'Edge Detect',
    matrix: [
      [-1, -1, -1],
      [-1, 8, -1],
      [-1, -1, -1],
    ],
  },
  sharpen: {
    name: 'Sharpen',
    matrix: [
      [0, -1, 0],
      [-1, 5, -1],
      [0, -1, 0],
    ],
  },
  blur: {
    name: 'Box Blur',
    matrix: [
      [0.11, 0.11, 0.11],
      [0.11, 0.11, 0.11],
      [0.11, 0.11, 0.11],
    ],
  },
};

function makePreset(type) {
  const g = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  if (type === 'cross') {
    for (let i = 1; i < 7; i++) {
      g[3][i] = 1;
      g[4][i] = 1;
      g[i][3] = 1;
      g[i][4] = 1;
    }
  } else if (type === 'diag') {
    for (let i = 0; i < SIZE; i++) {
      g[i][i] = 1;
      if (i + 1 < SIZE) g[i][i + 1] = 0.8;
    }
  } else if (type === 'box') {
    for (let i = 2; i <= 5; i++) {
      g[2][i] = 1;
      g[5][i] = 1;
      g[i][2] = 1;
      g[i][5] = 1;
    }
  }
  return g;
}

export default function CNNLab() {
  const [grid, setGrid] = useState(() => makePreset('box'));
  const [kernelKey, setKernelKey] = useState('sobelX');
  const [applyRelu, setApplyRelu] = useState(true);
  const [scanIdx, setScanIdx] = useState(7); // 0..35 (6x6 output)
  const [playing, setPlaying] = useState(true);

  const kernel = KERNELS[kernelKey].matrix;
  const outSize = SIZE - 2; // 6

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setScanIdx((i) => (i + 1) % (outSize * outSize));
    }, 340);
    return () => clearInterval(id);
  }, [playing, outSize]);

  const activeR = Math.floor(scanIdx / outSize);
  const activeC = scanIdx % outSize;

  const { fmap, pooled, activeTerms, activeSum } = useMemo(() => {
    const raw = [];
    for (let r = 0; r < outSize; r++) {
      const row = [];
      for (let c = 0; c < outSize; c++) {
        let s = 0;
        for (let u = 0; u < 3; u++) {
          for (let v = 0; v < 3; v++) {
            s += grid[r + u][c + v] * kernel[u][v];
          }
        }
        row.push(applyRelu ? Math.max(0, s) : s);
      }
      raw.push(row);
    }

    const pool = [];
    for (let r = 0; r < 3; r++) {
      const row = [];
      for (let c = 0; c < 3; c++) {
        row.push(
          Math.max(
            raw[r * 2][c * 2],
            raw[r * 2][c * 2 + 1],
            raw[r * 2 + 1][c * 2],
            raw[r * 2 + 1][c * 2 + 1]
          )
        );
      }
      pool.push(row);
    }

    const terms = [];
    let sum = 0;
    for (let u = 0; u < 3; u++) {
      for (let v = 0; v < 3; v++) {
        const prod = grid[activeR + u][activeC + v] * kernel[u][v];
        terms.push(prod);
        sum += prod;
      }
    }
    return { fmap: raw, pooled: pool, activeTerms: terms, activeSum: applyRelu ? Math.max(0, sum) : sum };
  }, [grid, kernel, applyRelu, activeR, activeC, outSize]);

  const maxAbs = Math.max(1, ...fmap.flat().map(Math.abs));

  const toggleCell = (r, c) => {
    setGrid((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? (v > 0.5 ? 0 : 1) : v)) : row)));
  };

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Sliding 3×3 Convolution + ReLU + Max Pooling Pipeline</div>
          <div className="lab-hint">Click pixels in the 8×8 input grid to draw your own shape!</div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start', justifyContent: 'center', padding: '12px 0' }}>
          {/* Input Image Grid */}
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: PALETTE.cyan, marginBottom: 8, textAlign: 'center' }}>
              INPUT IMAGE (8×8)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${SIZE}, 30px)`, gap: 2, background: '#050912', padding: 6, borderRadius: 10, border: '1px solid rgba(53,216,255,0.22)' }}>
              {grid.map((row, r) =>
                row.map((val, c) => {
                  const inWin = r >= activeR && r < activeR + 3 && c >= activeC && c < activeC + 3;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => toggleCell(r, c)}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 4,
                        background: val > 0 ? `rgba(53,216,255,${0.25 + val * 0.7})` : '#0C1426',
                        border: inWin ? '2px solid #FFB547' : '1px solid rgba(148,163,184,0.12)',
                        fontSize: 9,
                        fontFamily: 'var(--font-mono)',
                        color: val > 0.5 ? '#050912' : '#4E6285',
                        fontWeight: 700,
                      }}
                    >
                      {val > 0 ? 1 : 0}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Feature Map 6x6 */}
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: PALETTE.amber, marginBottom: 8, textAlign: 'center' }}>
              FEATURE MAP (6×6){applyRelu ? ' + ReLU' : ''}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${outSize}, 36px)`, gap: 2, background: '#050912', padding: 6, borderRadius: 10, border: '1px solid rgba(255,181,71,0.28)' }}>
              {fmap.map((row, r) =>
                row.map((val, c) => {
                  const isAct = r === activeR && c === activeC;
                  const norm = Math.abs(val) / maxAbs;
                  const bg =
                    val >= 0
                      ? `rgba(34,229,168,${0.08 + norm * 0.78})`
                      : `rgba(255,77,106,${0.08 + norm * 0.78})`;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setScanIdx(r * outSize + c);
                      }}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 4,
                        background: bg,
                        border: isAct ? '2px solid #FFFFFF' : '1px solid rgba(148,163,184,0.12)',
                        fontSize: 9.5,
                        fontFamily: 'var(--font-mono)',
                        color: norm > 0.55 ? '#050912' : '#E2ECFF',
                        fontWeight: 700,
                      }}
                    >
                      {val.toFixed(0)}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Max Pool 3x3 */}
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: PALETTE.violet, marginBottom: 8, textAlign: 'center' }}>
              MAX POOL 2×2 (3×3)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 46px)', gap: 4, background: '#050912', padding: 8, borderRadius: 10, border: '1px solid rgba(178,124,255,0.3)' }}>
              {pooled.map((row, r) =>
                row.map((val, c) => {
                  const norm = Math.abs(val) / maxAbs;
                  return (
                    <div
                      key={`${r}-${c}`}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 6,
                        background: `rgba(178,124,255,${0.12 + norm * 0.76})`,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 12,
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        color: norm > 0.55 ? '#050912' : '#F4F8FF',
                      }}
                    >
                      {val.toFixed(1)}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Live Dot Product Breakdown */}
        <div className="metric-tile" style={{ marginTop: 10, padding: '12px 14px' }}>
          <div className="metric-lbl">Active Patch Dot Product at ({activeR}, {activeC})</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: PALETTE.text, marginTop: 4, wordBreak: 'break-word' }}>
            {activeTerms.map((t) => t.toFixed(1)).join(' + ')} ={' '}
            <strong style={{ color: PALETTE.mint }}>{activeSum.toFixed(2)}</strong>
          </div>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Kernel Filter Controls</div>
        <ToggleGroup
          label="3×3 Convolution Kernel"
          value={kernelKey}
          onChange={setKernelKey}
          options={[
            { label: 'Sobel X', value: 'sobelX' },
            { label: 'Sobel Y', value: 'sobelY' },
            { label: 'Edge', value: 'edge' },
            { label: 'Sharpen', value: 'sharpen' },
            { label: 'Blur', value: 'blur' },
          ]}
        />
        {/* Visual kernel matrix */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
          {kernel.flat().map((val, i) => (
            <div
              key={i}
              style={{
                padding: '9px 0',
                borderRadius: 7,
                textAlign: 'center',
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
                fontWeight: 700,
                background: val > 0 ? 'rgba(53,216,255,0.16)' : val < 0 ? 'rgba(255,77,106,0.16)' : 'rgba(148,163,184,0.08)',
                border: '1px solid rgba(148,163,184,0.16)',
                color: val > 0 ? PALETTE.cyan : val < 0 ? PALETTE.rose : PALETTE.muted,
              }}
            >
              {val}
            </div>
          ))}
        </div>

        <ToggleGroup
          label="Input Preset"
          value=""
          onChange={(v) => setGrid(makePreset(v))}
          options={[
            { label: 'Box', value: 'box' },
            { label: 'Cross', value: 'cross' },
            { label: 'Diag', value: 'diag' },
          ]}
        />

        <div className="btn-row">
          <button type="button" className="lab-btn primary" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause Scan' : 'Scan'}
          </button>
          <button type="button" className={`lab-btn ${applyRelu ? 'active' : ''}`} onClick={() => setApplyRelu((r) => !r)}>
            ReLU: {applyRelu ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="metrics-grid">
          <MetricTile label="Kernel Params" value="9" color={PALETTE.amber} />
          <MetricTile label="Output Shape" value="3×3" color={PALETTE.violet} />
        </div>

        <button
          type="button"
          className="lab-btn danger"
          onClick={() => setGrid(Array.from({ length: SIZE }, () => Array(SIZE).fill(0)))}
        >
          <Trash2 size={14} /> Clear Canvas
        </button>
        <div className="lab-callout">
          <strong>Try this:</strong> Switch between <strong>Sobel X</strong> and <strong>Sobel Y</strong> on the Box preset — Sobel X lights up only vertical walls; Sobel Y lights up only horizontal roofs!
        </div>
      </aside>
    </div>
  );
}
