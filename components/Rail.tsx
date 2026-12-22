'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { clamp, drag, Springs } from '@/lib/motion';

/** A sideways row. Touch scrolls it natively; a mouse can throw it. */
export function Rail({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const x = new Springs({ x: 0 }, { response: 0.6, damping: 1, eps: 0.5, on: (v) => (el.scrollLeft = v.x) });
    const stop = () => x.stop();
    const undrag = drag<{ x: number }>(el, {
      grab: (e) => {
        x.stop();
        return e.pointerType === 'mouse';
      },
      start: ({ dx, dy }) => (Math.abs(dx) > Math.abs(dy) ? { x: el.scrollLeft } : null),
      move: (c, { dx }) => {
        el.scrollLeft = c.x - dx;
      },
      end: (_, { vx }) => {
        x.set({ x: el.scrollLeft });
        const to = clamp(el.scrollLeft - vx * 0.35, 0, el.scrollWidth - el.clientWidth);
        x.to({ x: to }, { velocity: { x: -vx } });
      },
    });
    el.addEventListener('wheel', stop, { passive: true });
    return () => {
      undrag();
      stop();
      el.removeEventListener('wheel', stop);
    };
  }, []);

  return (
    <div ref={ref} className={`rail ${className}`}>
      {children}
    </div>
  );
}
