import { useState, useRef, useEffect } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { SliderControl, ToggleGroup, MetricTile } from '../../components/LabUI';
import { setupCanvas, PALETTE } from '../canvasUtils';

function gaussian(x, mu, sig) {
  return Math.exp(-((x - mu) ** 2) / (2 * sig * sig)) / (sig * Math.sqrt(2 * Math.PI));
}

export default function GANLab() {
  const [scenario, setScenario] = useState('balanced'); // 'balanced' | 'collapse'
  const [playing, setPlaying] = useState(true);
  const [step, setStep] = useState(0);
  const [gSpeed, setGSpeed] = useState(1.0);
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

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setStep((s) => (s >= 120 ? 120 : s + 1));
    }, 85);
    return () => clearInterval(id);
  }, [playing]);

  // Smooth simulated dynamics converging toward Nash equilibrium or Mode Collapse
  const progress = Math.min(1, (step / 95) * gSpeed);

  const pReal = (x) =>
    scenario === 'balanced'
      ? gaussian(x, 1.4, 0.85)
      : 0.5 * gaussian(x, -1.7, 0.6) + 0.5 * gaussian(x, 1.8, 0.6);

  const pFake = (x) => {
    if (scenario === 'balanced') {
      const mu = -2.2 + (1.4 - -2.2) * (1 - Math.exp(-progress * 3.8));
      const sig = 1.25 + (0.85 - 1.25) * progress;
      return gaussian(x, mu, sig);
    }
    // Mode collapse: ignores right peak & piles all mass on left peak!
    const mu = -0.2 + (-1.7 - -0.2) * progress;
    const sig = 1.15 + (0.34 - 1.15) * progress;
    return gaussian(x, mu, sig);
  };

  // Optimal Bayes discriminator D*(x) = p_real / (p_real + p_fake)
  const dProb = (x) => {
    const r = pReal(x);
    const f = pFake(x);
    return r / Math.max(1e-6, r + f);
  };

  // Jensen-Shannon proxy gap
  let totalGap = 0;
  for (let i = 0; i <= 100; i++) {
    const x = -4.5 + (i / 100) * 9;
    totalGap += Math.abs(pReal(x) - pFake(x)) * 0.09;
  }
  const dConf = Math.max(0.5, Math.min(0.99, 0.5 + totalGap * 0.25));

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const h = Math.round(Math.min(390, Math.max(270, width * 0.56)));
    const ctx = setupCanvas(c, width, h);
    ctx.fillStyle = '#070C17';
    ctx.fillRect(0, 0, width, h);

    const xMin = -4.5;
    const xMax = 4.5;
    const padX = 28;
    const baseY = h - 32;
    const plotH = h - 68;

    const pxOf = (x) => padX + ((x - xMin) / (xMax - xMin)) * (width - padX * 2);
    const pyPdf = (y) => baseY - Math.min(1.05, y / 0.72) * plotH;
    const pyD = (p) => baseY - p * plotH * 0.92;

    // 0.5 Nash Equilibrium line
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(padX, pyD(0.5));
    ctx.lineTo(width - padX, pyD(0.5));
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('D(x) = 0.5 (NASH EQUILIBRIUM)', padX + 4, pyD(0.5) - 6);

    // Axis line
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.beginPath();
    ctx.moveTo(padX, baseY);
    ctx.lineTo(width - padX, baseY);
    ctx.stroke();

    const drawArea = (fn, color, fillAlpha) => {
      ctx.beginPath();
      ctx.moveTo(pxOf(xMin), baseY);
      for (let i = 0; i <= 160; i++) {
        const x = xMin + (i / 160) * (xMax - xMin);
        ctx.lineTo(pxOf(x), pyPdf(fn(x)));
      }
      ctx.lineTo(pxOf(xMax), baseY);
      ctx.closePath();
      ctx.fillStyle = fillAlpha;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const x = xMin + (i / 160) * (xMax - xMin);
        const px = pxOf(x);
        const py = pyPdf(fn(x));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.8;
      ctx.stroke();
    };

    drawArea(pReal, PALETTE.mint, 'rgba(34,229,168,0.16)');
    drawArea(pFake, PALETTE.violet, 'rgba(178,124,255,0.18)');

    // Discriminator D(x) curve
    ctx.save();
    ctx.shadowColor = PALETTE.amber;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const x = xMin + (i / 160) * (xMax - xMin);
      const px = pxOf(x);
      const py = pyD(dProb(x));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }, [step, scenario, gSpeed, width]);

  return (
    <div className="lab-shell">
      <div className="lab-stage">
        <div className="lab-stage-head">
          <div className="lab-stage-title">Generator vs Discriminator Density Game</div>
          <div className="lab-hint">Watch fake p_g(x) chase real p_data(x) as D(x) flattens toward 0.50</div>
        </div>
        <div className="lab-canvas-box" ref={boxRef}>
          <canvas ref={canvasRef} />
        </div>
        <div className="lab-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.mint }} />
            Real Data p_data(x)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.violet }} />
            Generated Fake p_g(x)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: PALETTE.amber }} />
            Discriminator D(x)
          </span>
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Adversarial Controls</div>
        <ToggleGroup
          label="Training Scenario"
          value={scenario}
          onChange={(v) => {
            setScenario(v);
            setStep(0);
            setPlaying(true);
          }}
          options={[
            { label: 'Equilibrium', value: 'balanced' },
            { label: 'Mode Collapse', value: 'collapse' },
          ]}
        />
        <SliderControl
          label="Generator Step Progress"
          value={step}
          min={0}
          max={120}
          step={1}
          onChange={(v) => {
            setPlaying(false);
            setStep(v);
          }}
        />
        <SliderControl
          label="Learning Speed"
          value={gSpeed}
          min={0.5}
          max={1.8}
          step={0.1}
          onChange={setGSpeed}
          displayValue={`${gSpeed.toFixed(1)}×`}
        />
        <div className="btn-row">
          <button type="button" className="lab-btn primary" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="lab-btn"
            onClick={() => {
              setStep(0);
              setPlaying(true);
            }}
          >
            <RotateCcw size={14} /> Restart
          </button>
        </div>
        <div className="metrics-grid">
          <MetricTile label="Distribution Gap" value={totalGap.toFixed(2)} color={totalGap < 0.25 ? PALETTE.mint : PALETTE.rose} />
          <MetricTile label="D(x) Accuracy" value={`${(dConf * 100).toFixed(0)}%`} color={PALETTE.amber} />
        </div>
        <div className="lab-callout">
          {scenario === 'balanced'
            ? 'Nash Equilibrium reached when p_g matches p_data and D(x) guesses 50/50 everywhere!'
            : 'Mode Collapse! The Generator cheated by memorizing only the left peak while ignoring half the real data.'}
        </div>
      </aside>
    </div>
  );
}
