'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Annie, type Mood } from './Annie';

/** What she makes of being poked, and poked again. */
const POKED: Mood[] = ['wow', 'laugh', 'shy', 'pout', 'dizzy'];
const BLINK = 80;

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface FriendProps {
  mood: Mood;
  size?: number;
  /** Only her head. */
  head?: boolean;
  className?: string;
}

/** Annie, when she's really there: she looks at the mouse, minds being poked, and changes her face behind a blink. */
export function Friend({ mood, size, head, className = '' }: FriendProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [day, setDay] = useState<number>();
  useEffect(() => setDay((new Date().getDay() + 6) % 7), []);

  /* ---- poking ---- */

  const [poked, setPoked] = useState<Mood | null>(null);
  const pokes = useRef(0);
  const over = useRef<ReturnType<typeof setTimeout>>();
  const poke = () => {
    setPoked(POKED[Math.min(pokes.current++, POKED.length - 1)]);
    clearTimeout(over.current);
    over.current = setTimeout(() => {
      setPoked(null);
      over.current = setTimeout(() => (pokes.current = 0), 5000);
    }, 1800);
  };
  useEffect(() => () => clearTimeout(over.current), []);

  /* ---- a new face ---- */

  const wanted = poked ?? mood;
  const [shown, setShown] = useState(wanted);
  const blinks = shown !== wanted;
  useEffect(() => {
    if (!blinks) return;
    if (!calm()) {
      svg.current?.animate(
        [
          { transform: 'none' },
          { transform: 'scale(1.04, 0.93)', offset: 0.22 },
          { transform: 'scale(0.98, 1.035)', offset: 0.55 },
          { transform: 'none' },
        ],
        { duration: 380, easing: 'ease-out' },
      );
    }
    const id = setTimeout(() => setShown(wanted), BLINK);
    return () => clearTimeout(id);
  }, [blinks, wanted]);

  /* ---- looking ---- */

  /** Where her eyes are, from -1 to 1. */
  const eye = useRef({ x: 0, y: 0 });
  /** Straight onto the few parts that move, so nothing else of her has to be worked out again. */
  const face = useCallback(() => {
    const { x, y } = eye.current;
    svg.current?.querySelectorAll<SVGGElement>('.turn, .face, .gaze').forEach((g) => {
      const { style } = g;
      if (g.matches('.turn')) style.rotate = `${(x * 5).toFixed(2)}deg`;
      else if (g.matches('.face')) style.translate = `${(x * 5).toFixed(2)}px ${(y * 3).toFixed(2)}px`;
      else style.translate = `${(x * 2.6).toFixed(2)}px ${(y * 2.6).toFixed(2)}px`;
    });
  }, []);
  // A new face has new eyes.
  useLayoutEffect(face, [shown, face]);

  useEffect(() => {
    const el = svg.current!;
    if (calm()) return;
    const at = eye.current;
    const to = { x: 0, y: 0 };
    let frame = 0;
    let back: ReturnType<typeof setTimeout>;
    const step = () => {
      at.x += (to.x - at.x) * 0.16;
      at.y += (to.y - at.y) * 0.16;
      face();
      frame = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) < 0.01 ? 0 : requestAnimationFrame(step);
    };
    const turn = (x: number, y: number) => {
      to.x = x;
      to.y = y;
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onMove = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      if (!b.width || b.bottom < 0 || b.top > innerHeight || el.closest('[inert]')) return;
      const x = e.clientX - (b.left + b.width / 2);
      const y = e.clientY - (b.top + b.height * 0.45);
      // The nearer it is, the more a small step counts.
      const far = Math.hypot(x, y) + 160;
      turn(x / far, y / far);
      clearTimeout(back);
      // A finger is gone again after a tap.
      if (e.pointerType !== 'mouse') back = setTimeout(turn, 1400, 0, 0);
    };
    const onLeave = () => turn(0, 0);
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(back);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerdown', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [face]);

  return (
    <Annie
      at={svg}
      mood={shown}
      day={day}
      size={size}
      head={head}
      className={`friend ${blinks ? 'blinks ' : ''}${className}`}
      onClick={poke}
    />
  );
}

/** Annie looking over the edge of whatever this is in. */
export function Peep({ mood, size = 72, up = true }: { mood: Mood; size?: number; up?: boolean }) {
  return (
    <span className="peep" data-up={up || undefined} style={{ '--size': `${size}px` } as CSSProperties} aria-hidden>
      <Friend head mood={mood} size={size} />
    </span>
  );
}

/** For a page or a list with nothing on it: she's there at least, next to the words. */
export function WithAnnie({ mood, size = 124, children }: { mood: Mood; size?: number; children: ReactNode }) {
  return (
    <div className="with-annie">
      <Friend mood={mood} size={size} />
      <div>{children}</div>
    </div>
  );
}
