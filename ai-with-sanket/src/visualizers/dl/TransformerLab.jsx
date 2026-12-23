import { useState, useMemo } from 'react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import { PALETTE } from '../canvasUtils';

const SENTENCES = {
  coref: {
    label: 'Pronoun Coreference',
    tokens: ['The', 'animal', 'crossed', 'the', 'road', 'because', 'it', 'was', 'tired'],
    heads: {
      coreference: [
        [0.6, 0.3, 0.04, 0.02, 0.01, 0.01, 0.01, 0.0, 0.01],
        [0.12, 0.52, 0.14, 0.02, 0.04, 0.02, 0.08, 0.02, 0.04],
        [0.05, 0.38, 0.25, 0.04, 0.22, 0.02, 0.02, 0.01, 0.01],
        [0.06, 0.04, 0.06, 0.45, 0.32, 0.02, 0.02, 0.01, 0.02],
        [0.02, 0.08, 0.24, 0.12, 0.46, 0.02, 0.03, 0.01, 0.02],
        [0.02, 0.12, 0.18, 0.02, 0.08, 0.32, 0.12, 0.06, 0.08],
        [0.02, 0.62, 0.04, 0.01, 0.06, 0.04, 0.09, 0.03, 0.09], // "it" -> "animal"!
        [0.01, 0.14, 0.04, 0.01, 0.03, 0.04, 0.36, 0.14, 0.23],
        [0.01, 0.34, 0.05, 0.01, 0.02, 0.03, 0.28, 0.08, 0.18],
      ],
      syntax: [
        [0.35, 0.55, 0.04, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01],
        [0.22, 0.25, 0.38, 0.02, 0.03, 0.02, 0.03, 0.02, 0.03],
        [0.04, 0.32, 0.22, 0.08, 0.28, 0.02, 0.02, 0.01, 0.01],
        [0.04, 0.02, 0.04, 0.32, 0.54, 0.01, 0.01, 0.01, 0.01],
        [0.02, 0.06, 0.32, 0.24, 0.26, 0.04, 0.02, 0.02, 0.02],
        [0.02, 0.06, 0.24, 0.02, 0.08, 0.24, 0.18, 0.08, 0.08],
        [0.02, 0.14, 0.06, 0.02, 0.08, 0.14, 0.2, 0.26, 0.08],
        [0.01, 0.06, 0.04, 0.01, 0.02, 0.05, 0.38, 0.15, 0.28],
        [0.01, 0.08, 0.04, 0.01, 0.02, 0.04, 0.18, 0.42, 0.2],
      ],
      semantic: [
        [0.4, 0.3, 0.1, 0.05, 0.05, 0.02, 0.03, 0.02, 0.03],
        [0.08, 0.3, 0.18, 0.02, 0.06, 0.04, 0.08, 0.02, 0.22],
        [0.02, 0.16, 0.24, 0.02, 0.32, 0.06, 0.04, 0.02, 0.12],
        [0.12, 0.06, 0.08, 0.34, 0.28, 0.04, 0.03, 0.02, 0.03],
        [0.02, 0.08, 0.32, 0.08, 0.32, 0.06, 0.04, 0.02, 0.06],
        [0.02, 0.06, 0.18, 0.02, 0.08, 0.28, 0.06, 0.06, 0.24],
        [0.02, 0.32, 0.08, 0.02, 0.12, 0.04, 0.12, 0.04, 0.24],
        [0.01, 0.1, 0.08, 0.01, 0.04, 0.06, 0.22, 0.16, 0.32],
        [0.01, 0.24, 0.24, 0.01, 0.06, 0.08, 0.08, 0.06, 0.22],
      ],
    },
    defaultToken: 6,
  },
  bank: {
    label: 'Word Ambiguity ("bank")',
    tokens: ['She', 'sat', 'by', 'the', 'river', 'bank', 'and', 'watched', 'boats'],
    heads: {
      coreference: [
        [0.5, 0.25, 0.04, 0.02, 0.03, 0.03, 0.02, 0.08, 0.03],
        [0.36, 0.28, 0.08, 0.02, 0.08, 0.08, 0.02, 0.05, 0.03],
        [0.06, 0.24, 0.25, 0.08, 0.18, 0.14, 0.01, 0.02, 0.02],
        [0.04, 0.04, 0.08, 0.32, 0.24, 0.24, 0.01, 0.01, 0.02],
        [0.02, 0.04, 0.05, 0.08, 0.35, 0.28, 0.02, 0.04, 0.12],
        [0.02, 0.05, 0.08, 0.06, 0.48, 0.14, 0.02, 0.03, 0.12], // "bank" -> "river"!
        [0.06, 0.18, 0.04, 0.02, 0.08, 0.12, 0.18, 0.24, 0.08],
        [0.24, 0.14, 0.02, 0.01, 0.08, 0.06, 0.04, 0.15, 0.26],
        [0.04, 0.04, 0.02, 0.02, 0.38, 0.18, 0.02, 0.18, 0.12],
      ],
      syntax: [
        [0.3, 0.52, 0.03, 0.02, 0.02, 0.02, 0.02, 0.05, 0.02],
        [0.32, 0.24, 0.22, 0.02, 0.04, 0.04, 0.04, 0.06, 0.02],
        [0.04, 0.28, 0.2, 0.12, 0.12, 0.2, 0.01, 0.02, 0.01],
        [0.02, 0.02, 0.08, 0.24, 0.26, 0.34, 0.01, 0.01, 0.02],
        [0.01, 0.02, 0.06, 0.18, 0.28, 0.38, 0.02, 0.02, 0.03],
        [0.01, 0.04, 0.16, 0.16, 0.36, 0.18, 0.04, 0.02, 0.03],
        [0.04, 0.22, 0.04, 0.02, 0.04, 0.04, 0.22, 0.32, 0.06],
        [0.14, 0.18, 0.02, 0.01, 0.04, 0.04, 0.12, 0.15, 0.3],
        [0.02, 0.02, 0.01, 0.02, 0.12, 0.06, 0.04, 0.48, 0.23],
      ],
      semantic: [
        [0.3, 0.2, 0.04, 0.02, 0.04, 0.04, 0.02, 0.26, 0.08],
        [0.12, 0.24, 0.08, 0.02, 0.12, 0.18, 0.02, 0.16, 0.06],
        [0.02, 0.12, 0.24, 0.04, 0.2, 0.28, 0.02, 0.04, 0.04],
        [0.04, 0.04, 0.08, 0.3, 0.26, 0.22, 0.02, 0.02, 0.02],
        [0.01, 0.04, 0.04, 0.04, 0.22, 0.34, 0.01, 0.04, 0.26],
        [0.01, 0.04, 0.04, 0.02, 0.42, 0.16, 0.01, 0.04, 0.26],
        [0.04, 0.12, 0.04, 0.02, 0.12, 0.12, 0.24, 0.22, 0.08],
        [0.08, 0.12, 0.02, 0.01, 0.12, 0.08, 0.04, 0.15, 0.38],
        [0.02, 0.04, 0.02, 0.01, 0.42, 0.22, 0.02, 0.14, 0.11],
      ],
    },
    defaultToken: 5,
  },
};

function applyTemperature(row, temp) {
  const scaled = row.map((w) => Math.log(Math.max(w, 1e-4)) / temp);
  const mx = Math.max(...scaled);
  const ex = scaled.map((s) => Math.exp(s - mx));
  const sum = ex.reduce((a, b) => a + b, 0);
  return ex.map((e) => e / sum);
}

export default function TransformerLab() {
  const [sentKey, setSentKey] = useState('coref');
  const [headKey, setHeadKey] = useState('coreference');
  const [activeTok, setActiveTok] = useState(6);
  const [temp, setTemp] = useState(1.0);

  const sent = SENTENCES[sentKey];
  const rawMatrix = sent.heads[headKey];

  const matrix = useMemo(
    () => rawMatrix.map((row) => applyTemperature(row, temp)),
    [rawMatrix, temp]
  );

  const activeWeights = matrix[activeTok] || matrix[0];
  const topIdx = activeWeights.indexOf(Math.max(...activeWeights));
  const headColor =
    headKey === 'coreference' ? PALETTE.violet : headKey === 'syntax' ? PALETTE.cyan : PALETTE.mint;

  // Token arc positions
  const svgW = 720;
  const n = sent.tokens.length;
  const xs = sent.tokens.map((_, i) => 48 + (i / (n - 1)) * (svgW - 96));

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Scaled Dot-Product Self-Attention Arcs</div>
          <div className="lab-hint">Click any token below to inspect what its Query (Q) attends to</div>
        </div>

        {/* SVG Attention Arcs */}
        <div className="lab-canvas-box" style={{ padding: '12px 6px 8px' }}>
          <svg viewBox={`0 0 ${svgW} 195`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {activeWeights.map((wt, targetIdx) => {
              if (wt < 0.025) return null;
              const x1 = xs[activeTok];
              const x2 = xs[targetIdx];
              const dist = Math.abs(x2 - x1);
              const arcH = targetIdx === activeTok ? 36 : Math.min(138, 32 + dist * 0.34);
              const mid = (x1 + x2) / 2;
              const path =
                targetIdx === activeTok
                  ? `M ${x1 - 10} 140 C ${x1 - 24} 90, ${x1 + 24} 90, ${x1 + 10} 140`
                  : `M ${x1} 140 Q ${mid} ${140 - arcH * 1.45} ${x2} 140`;
              return (
                <path
                  key={targetIdx}
                  d={path}
                  fill="none"
                  stroke={headColor}
                  strokeWidth={1 + wt * 8.5}
                  strokeOpacity={Math.min(0.95, 0.14 + wt * 1.15)}
                  strokeLinecap="round"
                />
              );
            })}

            {sent.tokens.map((tok, i) => {
              const isQuery = i === activeTok;
              const wt = activeWeights[i];
              return (
                <g
                  key={i}
                  onClick={() => setActiveTok(i)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={xs[i] - 32}
                    y={142}
                    width={64}
                    height={32}
                    rx={8}
                    fill={isQuery ? headColor : `rgba(15,23,42,${0.7 + wt * 0.3})`}
                    stroke={isQuery ? '#FFFFFF' : wt > 0.2 ? headColor : 'rgba(148,163,184,0.22)'}
                    strokeWidth={isQuery ? 2.2 : 1.2}
                  />
                  <text
                    x={xs[i]}
                    y={162}
                    textAnchor="middle"
                    fill={isQuery ? '#050912' : '#F4F8FF'}
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="Inter, sans-serif"
                  >
                    {tok}
                  </text>
                  <text
                    x={xs[i]}
                    y={188}
                    textAnchor="middle"
                    fill={wt > 0.2 ? headColor : '#5C7093'}
                    fontSize="10"
                    fontFamily="JetBrains Mono"
                    fontWeight="600"
                  >
                    {(wt * 100).toFixed(0)}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Full Q·K^T Heatmap Matrix */}
        <div className="lab-canvas-box" style={{ marginTop: 12, padding: 14, overflowX: 'auto' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-3)', marginBottom: 10 }}>
            SOFTMAX(Q·Kᵀ / √dₖ) ATTENTION MATRIX — ROW = QUERY, COL = KEY
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `68px repeat(${n}, minmax(36px, 1fr))`, gap: 3, alignItems: 'center' }}>
            <div />
            {sent.tokens.map((t, i) => (
              <div key={i} style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-2)', fontFamily: 'var(--font-mono)' }}>
                {t}
              </div>
            ))}
            {matrix.map((row, r) => (
              <div key={r} style={{ display: 'contents' }}>
                <button
                  type="button"
                  onClick={() => setActiveTok(r)}
                  style={{
                    textAlign: 'right',
                    paddingRight: 8,
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    color: r === activeTok ? headColor : 'var(--text-2)',
                    fontWeight: r === activeTok ? 700 : 500,
                  }}
                >
                  {sent.tokens[r]}
                </button>
                {row.map((val, c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setActiveTok(r)}
                    title={`${sent.tokens[r]} → ${sent.tokens[c]}: ${(val * 100).toFixed(1)}%`}
                    style={{
                      height: 28,
                      borderRadius: 5,
                      background:
                        headKey === 'coreference'
                          ? `rgba(178,124,255,${0.08 + val * 0.9})`
                          : headKey === 'syntax'
                          ? `rgba(53,216,255,${0.08 + val * 0.9})`
                          : `rgba(34,229,168,${0.08 + val * 0.9})`,
                      border: r === activeTok ? '1px solid rgba(255,255,255,0.35)' : '1px solid transparent',
                      fontSize: 9.5,
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 600,
                      color: val > 0.42 ? '#050912' : '#DCE8FF',
                    }}
                  >
                    {(val * 100).toFixed(0)}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Attention Controls</div>
        <ToggleGroup
          label="Example Sentence"
          value={sentKey}
          onChange={(v) => {
            setSentKey(v);
            setActiveTok(SENTENCES[v].defaultToken);
          }}
          options={[
            { label: 'Coref ("it")', value: 'coref' },
            { label: 'Ambiguity ("bank")', value: 'bank' },
          ]}
        />
        <ToggleGroup
          label="Attention Head"
          value={headKey}
          onChange={setHeadKey}
          options={[
            { label: 'Coreference', value: 'coreference' },
            { label: 'Syntax', value: 'syntax' },
            { label: 'Semantic', value: 'semantic' },
          ]}
        />
        <SliderControl
          label="Softmax Scale (Temp)"
          value={temp}
          min={0.35}
          max={2.2}
          step={0.05}
          onChange={setTemp}
          displayValue={temp.toFixed(2)}
        />
        <div className="metrics-grid">
          <MetricTile label="Query Token" value={`"${sent.tokens[activeTok]}"`} color={headColor} />
          <MetricTile label="Strongest Key" value={`"${sent.tokens[topIdx]}"`} color={PALETTE.mint} />
        </div>
        <div className="metric-tile">
          <div className="metric-lbl">Peak Attention Weight</div>
          <div className="metric-val" style={{ color: headColor }}>
            {(activeWeights[topIdx] * 100).toFixed(1)}%
          </div>
        </div>
        <div className="lab-callout">
          <strong>Magic of √dₖ:</strong> Drag Temperature down to <strong>0.35</strong> to sharpen attention onto a single word — or raise it to <strong>2.0</strong> to watch attention blur uniformly!
        </div>
      </aside>
    </div>
  );
}
