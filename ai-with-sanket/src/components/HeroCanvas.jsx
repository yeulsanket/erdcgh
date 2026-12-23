import { useRef, useEffect } from 'react';
import { setupCanvas, PALETTE } from '../visualizers/canvasUtils';

export function HeroCanvas() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let rafId;
    let width = 520;
    const height = 360;
    let t = 0;

    const layers = [
      { count: 4, xRatio: 0.14, color: PALETTE.cyan },
      { count: 6, xRatio: 0.38, color: PALETTE.blue },
      { count: 6, xRatio: 0.62, color: PALETTE.violet },
      { count: 3, xRatio: 0.86, color: PALETTE.mint },
    ];

    const resize = () => {
      width = Math.max(280, wrap.clientWidth);
      setupCanvas(canvas, width, height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const draw = () => {
      t += 0.018;
      const ctx = setupCanvas(canvas, width, height);

      // Deep radial gradient backdrop
      const bg = ctx.createRadialGradient(width * 0.52, height * 0.48, 20, width * 0.52, height * 0.48, width * 0.65);
      bg.addColorStop(0, '#0E1B36');
      bg.addColorStop(1, '#060B15');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle animated loss contour waves
      ctx.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        ctx.strokeStyle = `rgba(53,216,255,${0.05 + k * 0.014})`;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 8) {
          const y =
            height * 0.5 +
            Math.sin(x * 0.011 + t + k * 0.6) * (36 + k * 14) +
            Math.cos(x * 0.006 - t * 0.7) * 20;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Compute node coordinates
      const nodes = layers.map((layer, li) =>
        Array.from({ length: layer.count }, (_, ni) => {
          const x = width * layer.xRatio;
          const gap = Math.min(54, (height - 92) / Math.max(1, layer.count - 1));
          const y = height / 2 + (ni - (layer.count - 1) / 2) * gap + Math.sin(t * 1.1 + li + ni) * 4;
          return { x, y, color: layer.color };
        })
      );

      // Weighted edges + glowing forward signal pulses
      for (let l = 0; l < nodes.length - 1; l++) {
        const A = nodes[l];
        const B = nodes[l + 1];
        for (let i = 0; i < A.length; i++) {
          for (let j = 0; j < B.length; j++) {
            const p1 = A[i];
            const p2 = B[j];
            const wave = 0.5 + 0.5 * Math.sin(t * 1.6 + i * 0.9 + j * 1.3 - l * 1.4);
            ctx.strokeStyle = wave > 0.72 ? `rgba(53,216,255,${0.18 + wave * 0.25})` : 'rgba(148,163,184,0.09)';
            ctx.lineWidth = wave > 0.8 ? 1.5 : 0.85;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();

            // Traveling activation pulse dot
            if ((i + j + l) % 3 === 0) {
              const u = ((t * 0.42 + (i * 0.23 + j * 0.17 + l * 0.31)) % 1 + 1) % 1;
              const px = p1.x + (p2.x - p1.x) * u;
              const py = p1.y + (p2.y - p1.y) * u;
              ctx.beginPath();
              ctx.arc(px, py, 2.2, 0, Math.PI * 2);
              ctx.fillStyle = l === 2 ? PALETTE.mint : PALETTE.cyan;
              ctx.fill();
            }
          }
        }
      }

      // Layer nodes
      nodes.forEach((col, li) => {
        col.forEach((n, ni) => {
          const pulse = 0.7 + 0.3 * Math.sin(t * 2.2 + li + ni * 0.7);
          ctx.save();
          ctx.shadowColor = n.color;
          ctx.shadowBlur = 16 * pulse;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 9.5, 0, Math.PI * 2);
          ctx.fillStyle = '#070C17';
          ctx.fill();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = n.color;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(n.x, n.y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = n.color;
          ctx.fill();
          ctx.restore();
        });
      });

      // Minimal layer labels
      const lbls = ['INPUT', 'HIDDEN 1', 'ATTENTION', 'OUTPUT'];
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(200, 213, 236, 0.55)';
      layers.forEach((layer, i) => {
        ctx.fillText(lbls[i], width * layer.xRatio, height - 16);
      });

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="hero-visual-card">
      <div className="hero-canvas-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
      </div>
      <div className="hero-canvas-overlay">
        <span className="hero-live-dot">LIVE FORWARD + GRADIENT FIELD</span>
        <span>19 INTERACTIVE LABS · 60 FPS</span>
      </div>
    </div>
  );
}
