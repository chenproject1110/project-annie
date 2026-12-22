import { useRef, type MouseEvent, type PointerEvent } from 'react';
import type { Show } from './anilist';
import { hapticLight } from './haptics';

/** The leaves are stacked, as on a phone. */
const narrow = () => innerWidth < 720;

interface RowsOptions {
  /** The show whose artwork is up. */
  current: number | undefined;
  pick: (id: number) => void;
  open: (show: Show) => void;
  /** Start getting a show's details. */
  warm: (id: number) => void;
}

/**
 * A list beside an artwork. With a mouse each row shows its art as you pass over it and a click opens
 * it. A finger can't pass over anything, so the first tap shows the art and the second one opens it.
 */
export function useRows({ current, pick, open, warm }: RowsOptions) {
  /** What was up before this press; pressing focuses the row, which already picks it. */
  const before = useRef<number | undefined>();
  return (show: Show) => ({
    onPointerDown: () => {
      before.current = current;
      warm(show.id);
    },
    // Moving, not entering: a list that scrolls or unfolds under a resting mouse picks nothing.
    onPointerMove: (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !narrow()) pick(show.id);
    },
    onFocus: () => pick(show.id),
    onClick: (e: MouseEvent) => {
      const { pointerType } = e.nativeEvent as globalThis.PointerEvent;
      // detail is 0 for the Enter key, and a row reached by keyboard is already up.
      const byFinger = e.detail > 0 && (narrow() || (!!pointerType && pointerType !== 'mouse'));
      if (byFinger && before.current !== show.id) {
        pick(show.id);
        hapticLight();
      } else open(show);
    },
  });
}
