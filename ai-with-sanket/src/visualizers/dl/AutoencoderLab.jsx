import { useState, useRef, useEffect } from 'react';
import { SliderControl, MetricTile } from '../../components/LabUI';
import { setupCanvas, PALETTE } from '../canvasUtils';

// Smooth latent-to-shape decoder visualization
function drawDecodedShape(ctx, cx, cy, z1, z2, size, color) {
  // z1 controls polygon sides / curvature (square -> hexagon -> circle -> star)
  // z2 controls rotation & aspect elongation
  const lobes = 4 + Math.max(0, z1 + 1) * 2.2;
  const spikiness = Math.max(0, -z1) * 0.28;
  const stretchX = 1 + z2 * 0.28;
  const stretchY = 1 - z2 * 0.2;
  const rot = z2 * 0.75;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(stretchX, stretchY);
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = `${color}28`;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = size * (1 + spikiness * Math.cos(lobes * a));
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export default function AutoencoderLab() {
  const [z, setZ] = useState({ z1: 0.2, z2: 0.35 });
  const [noise, setNoise] = useState(0.08);
  const [width, setWidth] = useState(640);

  const boxRef = useRef(null);
  const latentRef = useRef(null);
  const outRef = useRef(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setWidth(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Latent space 2D manifold canvas
  useEffect(() => {
    const c = latentRef.current;
    if (!c) return;
    const lw = Math.max(160, Math.floor((width - 14) / 2));
    const h = 290;
    const ctx = setupCanvas(c, lw, h);
    ctx.fillStyle = '#060B15';
    ctx.fillRect(0, 0, lw, h);

    // Draw colorful manifold gradient background
    const g = ctx.createRadialGradient(lw * 0.3, h * 0.35, 10, lw * 0.5, h * 0.5, lw * 0.75);
    g.addColorStop(0, 'rgba(178,124,255,0.22)');
    g.addColorStop(0.5, 'rgba(53,216,255,0.14)');
    g.addColorStop(1, 'rgba(34,229,168,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, lw, h);

    // Subtle grid of decoded mini-thumbnails!
    const cols = 4;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const tz1 = -0.9 + (col / (cols - 1)) * 1.8;
        const tz2 = 0.9 - (r / (rows - 1)) * 1.8;
        const px = 34 + (col / (cols - 1)) * (lw - 68);
        const py = 44 + (r / (rows - 1)) * (h - 76);
        drawDecodedShape(ctx, px, py, tz1, tz2, 14, 'rgba(148,163,184,0.45)');
      }
    }

    // Active latent point marker
    const px = 34 + ((z.z1 + 1) / 2) * (lw - 68);
    const py = 44 + ((1 - z.z2) / 2) * (h - 76);
    ctx.save();
    ctx.shadowColor = PALETTE.cyan;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#070C17';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText('2D LATENT SPACE (DRAG DOT)', 12, 18);
  }, [z, width]);

  // Decoded reconstruction output
  useEffect(() => {
    const c = outRef.current;
    if (!c) return;
    const ow = Math.max(160, Math.floor((width - 14) / 2));
    const h = 290;
    const ctx = setupCanvas(c, ow, h);
    ctx.fillStyle = '#060B15';
    ctx.fillRect(0, 0, ow, h);

    // Target original shape (ghost)
    drawDecodedShape(ctx, ow / 2, h / 2 + 6, z.z1, z.z2, Math.min(ow, h) * 0.28, PALETTE.mint);
    // Reconstructed with bottleneck blur/jitter
    const rz1 = z.z1 + (noise * 0.9 * Math.sin(z.z2 * 5));
    const rz2 = z.z2 - (noise * 0.7 * Math.cos(z.z1 * 5));
    drawDecodedShape(ctx, ow / 2, h / 2 + 6, rz1, rz2, Math.min(ow, h) * 0.28, PALETTE.violet);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText('DECODED RECONSTRUCTION x̂', 12, 18);
  }, [z, noise, width]);

  const handleLatentDrag = (e) => {
    const rect = latentRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const z1 = Math.max(-1, Math.min(1, ((px - 34) / (rect.width - 68)) * 2 - 1));
    const z2 = Math.max(-1, Math.min(1, 1 - ((py - 44) / (rect.height - 76)) * 2));
    setZ({ z1, z2 });
  };

  const reconMSE = (noise * noise * 2.4).toFixed(4);

  return (
    <div className="lab-shell">
      <div className="lab-stage" ref={boxRef}>
        <div className="lab-stage-head">
          <div className="lab-stage-title">Encoder → Bottleneck (z₁, z₂) → Decoder</div>
          <div className="lab-hint">Click or drag inside the 2D Latent Manifold to morph shapes smoothly</div>
        </div>
        <div className="lab-subgrid" style={{ marginTop: 0 }}>
          <div className="lab-canvas-box">
            <canvas
              ref={latentRef}
              onClick={handleLatentDrag}
              onPointerMove={(e) => {
                if (e.buttons === 1) handleLatentDrag(e);
              }}
              style={{ cursor: 'grab' }}
            />
          </div>
          <div className="lab-canvas-box">
            <canvas ref={outRef} />
          </div>
        </div>

        {/* Compression architecture strip */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 14, padding: '12px 16px', background: '#060B15', borderRadius: 10, border: '1px solid rgba(148,163,184,0.12)', flexWrap: 'wrap' }}>
          {[
            { label: 'Input x', dim: '784', col: PALETTE.cyan },
            { label: 'Hidden', dim: '128', col: '#60A5FA' },
            { label: 'Bottleneck z', dim: '2', col: PALETTE.amber },
            { label: 'Hidden', dim: '128', col: PALETTE.violet },
            { label: 'Output x̂', dim: '784', col: PALETTE.mint },
          ].map((b, i) => (
            <div key={i} style={{ textAlign: 'center', flex: 1, minWidth: 68 }}>
              <div style={{ fontSize: 10.5, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{b.label}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: b.col, fontFamily: 'var(--font-display)' }}>{b.dim}D</div>
            </div>
          ))}
        </div>
      </div>

      <aside className="lab-panel">
        <div className="lab-panel-title">Latent Space Controls</div>
        <SliderControl
          label="Latent Coord z₁ (Morph)"
          value={z.z1}
          min={-1}
          max={1}
          step={0.02}
          onChange={(v) => setZ((p) => ({ ...p, z1: v }))}
          displayValue={z.z1.toFixed(2)}
        />
        <SliderControl
          label="Latent Coord z₂ (Tilt/Stretch)"
          value={z.z2}
          min={-1}
          max={1}
          step={0.02}
          onChange={(v) => setZ((p) => ({ ...p, z2: v }))}
          displayValue={z.z2.toFixed(2)}
        />
        <SliderControl
          label="Bottleneck Compression Error"
          value={noise}
          min={0}
          max={0.5}
          step={0.02}
          onChange={setNoise}
          displayValue={noise.toFixed(2)}
        />
        <div className="metrics-grid">
          <MetricTile label="Recon MSE" value={reconMSE} color={PALETTE.violet} />
          <MetricTile label="Compression" value="392×" color={PALETTE.amber} />
        </div>
        <div className="lab-callout">
          <strong>Mind-blower:</strong> Stable Diffusion doesn’t generate images in raw pixel space — it runs inside a compressed Autoencoder latent space just like this one!
        </div>
      </aside>
    </div>
  );
}
