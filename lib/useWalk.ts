import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { Show } from './anilist';
import { artOf } from './sharpen';

/** How long each show stays up. */
const STAY = 5000;
/** How long one you picked yourself does. */
const PICKED = 20_000;
/** How long to wait for a picture that isn't here yet. */
const LATE = 5000;
const BEAT = 500;

interface WalkOptions {
  /** A leaf's artwork: inert while it's folded. */
  art: RefObject<HTMLElement>;
  shows: Show[];
  /** The show that's up. */
  current: number | undefined;
  /** Something covers the page. */
  covered: () => boolean;
  step: (show: Show) => void;
  /** The leaf has folded, so the next visit starts from the top. */
  reset: () => void;
}

/**
 * Goes through a day's shows by itself, one after the other and round again. It leaves the ones you
 * pick alone for a while, and stands still when nobody can see it. Returns what to call on a pick.
 */
export function useWalk(options: WalkOptions) {
  const latest = useRef(options);
  latest.current = options;
  const left = useRef(STAY);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let next: { id: number; picture: HTMLImageElement } | null = null;
    const beat = setInterval(() => {
      const { art, shows, current, covered, step, reset } = latest.current;
      if (!art.current || document.hidden || covered()) return;
      if (art.current.inert) {
        left.current = STAY;
        return reset();
      }
      const show = shows[(shows.findIndex((s) => s.id === current) + 1) % shows.length];
      if (!show || show.id === current) return;
      left.current -= BEAT;
      if (left.current > STAY / 2 || art.current.getBoundingClientRect().bottom < innerHeight * 0.3) return;
      if (next?.id !== show.id) {
        next = { id: show.id, picture: new Image() };
        next.picture.src = artOf(show);
      }
      if (left.current > 0 || (!next.picture.complete && left.current > -LATE)) return;
      left.current = STAY;
      step(show);
    }, BEAT);
    return () => clearInterval(beat);
  }, []);

  return useCallback(() => {
    left.current = PICKED;
  }, []);
}
