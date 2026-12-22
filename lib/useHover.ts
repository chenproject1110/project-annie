import { useEffect, type RefObject } from 'react';
import { useSheet } from '@/components/Sheet';
import type { useFold } from './useFold';

/** How long the mouse rests on a fold before it opens, so crossing the row doesn't stir all of it. */
const REST = 70;
/** How far from open a leaf still counts as opening. */
const SETTLED = 0.06;

/** Opens the leaf under the mouse. Fingers and stacked leaves are left to tapping. */
export function useHover(root: RefObject<HTMLElement>, { focus, go, leafAt, size }: ReturnType<typeof useFold>) {
  const { isUp } = useSheet();

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let wait: ReturnType<typeof setTimeout>;
    let over = -1;

    const under = (e: MouseEvent) => leafAt(e.clientX - el.getBoundingClientRect().left);
    const opening = () => focus.moving && Math.abs(focus.v.f - focus.t.f) > SETTLED;
    const forget = () => {
      over = -1;
      clearTimeout(wait);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons || !size.current.wide || size.current.v) return;
      // The artwork on its way back from a show lands where it left.
      if (isUp()) return forget();
      // A row sliding by under the mouse isn't being pointed at.
      if (opening()) e.stopPropagation();
      // Folds move under a still mouse; only a moving one is choosing.
      if (!(e.movementX || e.movementY)) return;
      const i = under(e);
      if (i === over) return;
      over = i;
      clearTimeout(wait);
      if (i !== Math.round(focus.t.f)) wait = setTimeout(() => !isUp() && go(i), REST);
    };

    // A click meant to open a leaf the mouse is already opening would land on what just came up in it.
    const onClick = (e: MouseEvent) => {
      if (!e.detail || size.current.v || !opening() || under(e) !== Math.round(focus.t.f)) return;
      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener('pointermove', onMove, true);
    el.addEventListener('pointerleave', forget);
    el.addEventListener('click', onClick, true);
    return () => {
      clearTimeout(wait);
      el.removeEventListener('pointermove', onMove, true);
      el.removeEventListener('pointerleave', forget);
      el.removeEventListener('click', onClick, true);
    };
  }, [root, focus, go, leafAt, size, isUp]);
}
