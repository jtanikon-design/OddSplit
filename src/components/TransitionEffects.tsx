import React, { useEffect, useState } from 'react';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  delayMs?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 560,
  delayMs = 0,
  prefix = '',
  suffix = '',
  className = '',
}) => {
  const [display, setDisplay] = useState(() => (prefersReducedMotion() ? value : 0));

  useEffect(() => {
    if (prefersReducedMotion() || value === 0) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    let startTime = 0;
    const delayTimer = setTimeout(() => {
      const tick = (now: number) => {
        if (!startTime) startTime = now;
        const progress = Math.min(1, (now - startTime) / Math.max(120, durationMs));
        // Cubic ease-out
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(Math.round(value * eased));
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplay(value);
        }
      };
      rafId = requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      clearTimeout(delayTimer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, durationMs, delayMs]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
};

const BURST_PARTICLES = [
  { tx: '-54px', ty: '-36px', color: '#8B5CF6', size: 8, delay: '0ms' },
  { tx: '54px', ty: '-38px', color: '#F472B6', size: 8, delay: '25ms' },
  { tx: '-72px', ty: '6px', color: '#FBBF24', size: 7, delay: '40ms' },
  { tx: '72px', ty: '8px', color: '#34D399', size: 7, delay: '30ms' },
  { tx: '-34px', ty: '-62px', color: '#F59E0B', size: 9, delay: '15ms' },
  { tx: '36px', ty: '-60px', color: '#A855F7', size: 9, delay: '20ms' },
  { tx: '-42px', ty: '44px', color: '#C084FC', size: 7, delay: '35ms' },
  { tx: '44px', ty: '42px', color: '#FB7185', size: 7, delay: '45ms' },
  { tx: '0px', ty: '-74px', color: '#FBBF24', size: 8, delay: '10ms' },
  { tx: '0px', ty: '58px', color: '#7C3AED', size: 6, delay: '50ms' },
];

export const ParticleBurst: React.FC<{ active: boolean; variant?: 'start' | 'crown' }> = ({
  active,
  variant = 'start',
}) => {
  if (!active || prefersReducedMotion()) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
    >
      {BURST_PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="animate-particle-burst absolute rounded-full"
          style={
            {
              width: p.size,
              height: p.size,
              backgroundColor: variant === 'crown' && idx % 2 === 0 ? '#FBBF24' : p.color,
              '--tx': p.tx,
              '--ty': p.ty,
              animationDelay: p.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

const CONFETTI_PIECES = Array.from({ length: 22 }, (_, i) => {
  const colors = ['#7C3AED', '#F472B6', '#FBBF24', '#10B981', '#A855F7', '#FB7185'];
  return {
    left: `${4 + ((i * 4.3) % 92)}%`,
    color: colors[i % colors.length],
    width: i % 3 === 0 ? 10 : 7,
    height: i % 2 === 0 ? 6 : 11,
    cx: `${(i % 2 === 0 ? 1 : -1) * (14 + (i % 5) * 8)}px`,
    cr: `${(i % 2 === 0 ? 1 : -1) * (180 + i * 24)}deg`,
    cd: `${1.8 + (i % 4) * 0.25}s`,
    cdelay: `${(i % 6) * 110}ms`,
  };
});

export const ConfettiBurst: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active || prefersReducedMotion()) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-14 h-56 z-40 overflow-hidden"
    >
      {CONFETTI_PIECES.map((c, idx) => (
        <span
          key={idx}
          className="animate-confetti-fall absolute top-0 rounded-xs"
          style={
            {
              left: c.left,
              width: c.width,
              height: c.height,
              backgroundColor: c.color,
              '--cx': c.cx,
              '--cr': c.cr,
              '--cd': c.cd,
              '--cdelay': c.cdelay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
