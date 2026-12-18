import React, { useEffect, useRef } from 'react';

/**
 * Hypnotic, ultra-subtle floating amber embers & faint underwater light motes.
 * Zero dependencies, GPU-light 2D canvas, respects prefers-reduced-motion.
 */
export const AmbientEmbers: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = Math.min(54, Math.max(24, Math.floor((window.innerWidth * window.innerHeight) / 26000)));
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.9,
      vy: -(0.14 + Math.random() * 0.42),
      vx: (Math.random() - 0.5) * 0.22,
      alpha: 0.12 + Math.random() * 0.48,
      phase: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.72,
    }));

    const tick = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx + Math.sin(t * 0.0005 + p.phase) * 0.12;
        p.y += p.vy;

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const flicker = 0.65 + 0.35 * Math.sin(t * 0.0018 + p.phase);
        const a = p.alpha * flicker;

        // Soft glowing ember halo
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5.2);
        if (p.gold) {
          grad.addColorStop(0, `rgba(255, 214, 152, ${a})`);
          grad.addColorStop(0.35, `rgba(217, 155, 76, ${a * 0.42})`);
          grad.addColorStop(1, 'rgba(217, 155, 76, 0)');
        } else {
          grad.addColorStop(0, `rgba(242, 237, 228, ${a * 0.75})`);
          grad.addColorStop(1, 'rgba(242, 237, 228, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 5.2, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ambient-embers" aria-hidden="true" />;
};
