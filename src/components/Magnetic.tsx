import { useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../lib/hooks';

interface MagneticProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

export function Magnetic({ children, className = '', strength = 0.22 }: MagneticProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();

  const handleMove = (event: MouseEvent<HTMLSpanElement>) => {
    if (reduced || !window.matchMedia('(pointer: fine)').matches) return;
    const element = ref.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const x = (event.clientX - (rect.left + rect.width / 2)) * strength;
    const y = (event.clientY - (rect.top + rect.height / 2)) * strength;
    const max = 9;
    element.style.setProperty('--mx', `${Math.max(-max, Math.min(max, x)).toFixed(2)}px`);
    element.style.setProperty('--my', `${Math.max(-max, Math.min(max, y)).toFixed(2)}px`);
  };

  const handleLeave = () => {
    const element = ref.current;
    if (!element) return;
    element.style.setProperty('--mx', '0px');
    element.style.setProperty('--my', '0px');
  };

  return (
    <span
      ref={ref}
      className={`magnetic ${className}`.trim()}
      style={{ '--mx': '0px', '--my': '0px' } as CSSProperties}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
    </span>
  );
}