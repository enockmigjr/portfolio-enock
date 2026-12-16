import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../lib/hooks';

interface Particle {
  x: number;
  y: number;
  px: number;
  py: number;
  life: number;
  maxLife: number;
  speed: number;
  weight: number;
  color: number;
}

const PARTICLE_COLORS = ['rgba(242,238,228,', 'rgba(215,255,62,', 'rgba(255,91,34,'];

export function HeroCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let rafId = 0;
    let running = false;
    let visible = true;
    const mouse = { x: -9999, y: -9999, active: false };

    const spawn = (initial: boolean): Particle => {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const colorRoll = Math.random();
      return {
        x,
        y,
        px: x,
        py: y,
        life: initial ? Math.random() * 260 : 0,
        maxLife: 130 + Math.random() * 230,
        speed: 0.55 + Math.random() * 1.45,
        weight: 0.55 + Math.random() * 1.15,
        color: colorRoll < 0.76 ? 0 : colorRoll < 0.9 ? 1 : 2,
      };
    };

    const fieldAngle = (x: number, y: number, time: number): number => {
      const nx = x * 0.0025;
      const ny = y * 0.0033;
      return (
        (Math.sin(nx + time * 0.00016) * Math.cos(ny - time * 0.00013) + Math.sin((x + y) * 0.0014 - time * 0.00008)) *
        Math.PI *
        1.12
      );
    };

    const drawStatic = () => {
      ctx.fillStyle = '#0B0B0C';
      ctx.fillRect(0, 0, width, height);
      ctx.lineCap = 'round';
      for (const particle of particles) {
        let x = particle.x;
        let y = particle.y;
        ctx.strokeStyle = `${PARTICLE_COLORS[particle.color]}0.2)`;
        ctx.lineWidth = particle.weight;
        ctx.beginPath();
        for (let i = 0; i < 16; i += 1) {
          const angle = fieldAngle(x, y, 0);
          const nextX = x + Math.cos(angle) * 6;
          const nextY = y + Math.sin(angle) * 6;
          ctx.moveTo(x, y);
          ctx.lineTo(nextX, nextY);
          x = nextX;
          y = nextY;
        }
        ctx.stroke();
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0B0B0C';
      ctx.fillRect(0, 0, width, height);
      const count = Math.min(150, Math.max(48, Math.floor((width * height) / 15500)));
      particles = Array.from({ length: count }, () => spawn(true));
      if (reduced) drawStatic();
    };

    const step = (time: number) => {
      ctx.fillStyle = 'rgba(11,11,12,0.088)';
      ctx.fillRect(0, 0, width, height);
      ctx.lineCap = 'round';

      for (const particle of particles) {
        let angle = fieldAngle(particle.x, particle.y, time);
        if (mouse.active) {
          const dx = particle.x - mouse.x;
          const dy = particle.y - mouse.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 190) {
            const force = 1 - distance / 190;
            const tangent = Math.atan2(dy, dx) + Math.PI / 2;
            angle = angle * (1 - force * 0.82) + tangent * (force * 1.85);
          }
        }
        particle.px = particle.x;
        particle.py = particle.y;
        particle.x += Math.cos(angle) * particle.speed;
        particle.y += Math.sin(angle) * particle.speed;
        particle.life += 1;

        if (particle.life > particle.maxLife || particle.x < -24 || particle.x > width + 24 || particle.y < -24 || particle.y > height + 24) {
          Object.assign(particle, spawn(false));
          continue;
        }

        const envelope = Math.sin(Math.min(1, particle.life / particle.maxLife) * Math.PI);
        const alpha = envelope * 0.58;
        ctx.strokeStyle = `${PARTICLE_COLORS[particle.color]}${alpha.toFixed(3)})`;
        ctx.lineWidth = particle.weight;
        ctx.beginPath();
        ctx.moveTo(particle.px, particle.py);
        ctx.lineTo(particle.x, particle.y);
        ctx.stroke();
      }
    };

    const loop = (time: number) => {
      if (!running) return;
      step(time);
      rafId = window.requestAnimationFrame(loop);
    };

    const start = () => {
      if (reduced || running || !visible || document.hidden) return;
      running = true;
      rafId = window.requestAnimationFrame(loop);
    };

    const stop = () => {
      running = false;
      window.cancelAnimationFrame(rafId);
    };

    const onPointerMove = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      mouse.active = inside;
      if (inside) {
        mouse.x = event.clientX - rect.left;
        mouse.y = event.clientY - rect.top;
      }
    };
    const onPointerLeave = () => {
      mouse.active = false;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    resize();
    start();

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        stop();
        resize();
        start();
      }, 140);
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            visible = entry.isIntersecting;
            if (visible) start();
            else stop();
          }
        },
        { threshold: 0.02 }
      );
      observer.observe(canvas);
    }

    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      window.clearTimeout(resizeTimer);
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduced]);

  return <canvas ref={canvasRef} className={`hero-canvas ${className}`.trim()} aria-hidden="true" />;
}