import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import { PALETTE } from '../canvasUtils';

const TOKENS = [
  { word: 'The', role: 'Article (low info)', f: 0.72, i: 0.18, o: 0.25, cDelta: 0.08 },
  { word: 'chef', role: 'Key Subject!', f: 0.35, i: 0.94, o: 0.85, cDelta: 0.92 },
  { word: 'who', role: 'Clause start', f: 0.88, i: 0.26, o: 0.32, cDelta: 0.1 },
  { word: 'baked', role: 'Verb context', f: 0.84, i: 0.58, o: 0.55, cDelta: 0.25 },
  { word: 'three', role: 'Modifier', f: 0.91, i: 0.22, o: 0.28, cDelta: 0.06 },
  { word: 'warm', role: 'Adjective', f: 0.92, i: 0.24, o: 0.30, cDelta: 0.07 },
  { word: 'pizzas', role: 'Object', f: 0.82, i: 0.72, o: 0.68, cDelta: 0.42 },
  { word: 'smiled', role: 'Needs Subject!', f: 0.90, i: 0.40, o: 0.92, cDelta: 0.18 },
];

export default function RNNLSTMLab() {
  const [arch, setArch] = useState('lstm'); // 'rnn' | 'lstm'
  const [step, setStep] = useState(7); // active token 0..7
  const [forgetBoost, setForgetBoost] = useState(0.92);

  const states = useMemo(() => {
    const seq = [];
    let c = 0;
    let h = 0;
    for (let t = 0; t < TOKENS.length; t++) {
      const tok = TOKENS[t];
      const f = Math.min(0.99, tok.f * (0.55 + 0.45 * forgetBoost));
      const inp = tok.i;
      const outG = tok.o;
      if (arch === 'lstm') {
        c = f * c + inp * tok.cDelta * 0.65;
        h = outG * Math.tanh(c);
      } else {
        c = Math.tanh(0.45 * c + inp * tok.cDelta);
        h = c;
      }
      // How much gradient from final step survives backward to step t
      const dist = step - t;
      const gradSurvival =
        dist < 0
          ? 0
          : arch === 'lstm'
          ? Math.pow(Math.max(0.72, forgetBoost * 0.95), dist)
          : Math.pow(0.48, dist);
      seq.push({ ...tok, f, i: inp, o: outG, c, h, gradSurvival });
    }
    return seq;
  }, [arch, step, forgetBoost]);

  const active = states[step];

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">
            Unrolled {arch === 'lstm' ? 'LSTM Cell Highway' : 'Vanilla RNN Chain'} (t = {step + 1}/{TOKENS.length})
          </div>
          <div className="lab-hint">Click any token to inspect its gates & backward gradient survival</div>
        </div>

        {/* Unrolled sequence strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(76px, 1fr))', gap: 8, padding: '14px 0' }}>
          {states.map((s, idx) => {
            const isActive = idx === step;
            const past = idx <= step;
            const memColor = arch === 'lstm' ? PALETTE.violet : PALETTE.rose;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                style={{
                  padding: '10px 6px',
                  borderRadius: 10,
                  background: isActive ? 'rgba(53,216,255,0.14)' : '#0B1222',
                  border: `1.5px solid ${isActive ? PALETTE.cyan : past ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.08)'}`,
                  opacity: past ? 1 : 0.45,
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-3)' }}>t={idx + 1}</span>
                <span style={{ fontWeight: 700, fontSize: 13.5, color: isActive ? PALETTE.cyan : '#F4F8FF' }}>{s.word}</span>
                {/* Memory retention bar */}
                <div style={{ width: '100%', height: 6, borderRadius: 99, background: '#172036', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, Math.abs(s.c) * 65)}%`, height: '100%', background: memColor }} />
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: memColor }}>
                  {arch === 'lstm' ? 'c' : 'h'}={s.c.toFixed(2)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Gate Gauges for Active Step */}
        {arch === 'lstm' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 8 }}>
            {[
              { name: 'Forget Gate (fₜ)', val: active.f, col: PALETTE.rose, desc: 'Retains old subject memory' },
              { name: 'Input Gate (iₜ)', val: active.i, col: PALETTE.mint, desc: 'Writes new token facts' },
              { name: 'Output Gate (oₜ)', val: active.o, col: PALETTE.cyan, desc: 'Exposes state to hₜ' },
            ].map((g) => (
              <div key={g.name} className="metric-tile" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: g.col }}>{g.name}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, fontWeight: 700 }}>{(g.val * 100).toFixed(0)}%</span>
                </div>
                <div className="progress-bar-track" style={{ height: 9, marginBottom: 6 }}>
                  <div style={{ width: `${g.val * 100}%`, height: '100%', background: g.col, borderRadius: 99, transition: 'width 0.2s ease' }} />
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-2)' }}>{g.desc}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="lab-callout" style={{ borderLeftColor: PALETTE.rose, background: 'rgba(255,77,106,0.08)', marginTop: 8 }}>
            <strong>No Cell Highway!</strong> Vanilla RNN overwrites <code>hₜ = tanh(W·hₜ₋₁ + U·xₜ)</code> at every step — gradients from “smiled” shrink exponentially back toward “chef”.
          </div>
        )}

        {/* Backward Gradient Survival Chart */}
        <div className="metric-tile" style={{ marginTop: 14, padding: 14 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-2)', marginBottom: 10 }}>
            BACKWARD GRADIENT STRENGTH FROM “{active.word.toUpperCase()}” → EARLIER TOKENS
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TOKENS.length}, 1fr)`, gap: 6, alignItems: 'end', height: 90 }}>
            {states.map((s, idx) => {
              const pct = Math.round(s.gradSurvival * 100);
              const color = pct > 50 ? PALETTE.mint : pct > 20 ? PALETTE.amber : PALETTE.rose;
              return (
                <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 4 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: idx <= step ? color : 'var(--text-3)' }}>
                    {idx <= step ? `${pct}%` : '—'}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: 42,
                      height: `${Math.max(4, pct * 0.65)}px`,
                      borderRadius: '5px 5px 2px 2px',
                      background: idx <= step ? color : 'rgba(148,163,184,0.1)',
                      transition: 'height 0.25s ease',
                    }}
                  />
                  <span style={{ fontSize: 10, color: 'var(--text-2)' }}>{s.word}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Sequence Controls</div>
        <ToggleGroup
          label="Architecture"
          value={arch}
          onChange={setArch}
          options={[
            { label: 'LSTM (Gated)', value: 'lstm' },
            { label: 'Vanilla RNN', value: 'rnn' },
          ]}
        />
        <div className="btn-row">
          <button type="button" className="lab-btn" onClick={() => setStep((s) => Math.max(0, s - 1))}>
            <ChevronLeft size={14} /> Prev Token
          </button>
          <button type="button" className="lab-btn primary" onClick={() => setStep((s) => Math.min(TOKENS.length - 1, s + 1))}>
            Next <ChevronRight size={14} />
          </button>
        </div>
        {arch === 'lstm' && (
          <SliderControl
            label="Memory Retention (f_bias)"
            value={forgetBoost}
            min={0.35}
            max={1.0}
            step={0.02}
            onChange={setForgetBoost}
            displayValue={forgetBoost.toFixed(2)}
          />
        )}
        <div className="metrics-grid">
          <MetricTile label="Active Token" value={active.word} color={PALETTE.cyan} />
          <MetricTile label="Role" value={active.role.split(' ')[0]} color={PALETTE.amber} />
          <MetricTile
            label="Grad at 'chef'"
            value={`${Math.round((states[1]?.gradSurvival || 0) * 100)}%`}
            color={arch === 'lstm' ? PALETTE.mint : PALETTE.rose}
          />
          <MetricTile label="Hidden hₜ" value={active.h.toFixed(2)} />
        </div>
        <div className="lab-callout">
          <strong>Try this:</strong> Jump to the last token <strong>“smiled”</strong> and toggle between <strong>LSTM</strong> and <strong>Vanilla RNN</strong> — watch the gradient reaching “chef” collapse from ~60%+ down to ~1%!
        </div>
      </aside>
    </div>
  );
}
