'use client';

import { useState } from 'react';
import type { Show } from '@/lib/anilist';
import { useArt } from '@/lib/useArt';

/** Crossfades between shows, and never leaves the old picture up under a new title. */
export function ShowArt({ show, first }: { show: Show; first?: boolean }) {
  const [stack, setStack] = useState([show]);
  const top = stack[stack.length - 1];
  if (top.id !== show.id) setStack([top, show]);
  const [loaded, setLoaded] = useState<number | null>(null);

  return (
    <>
      {stack.map((s) => (
        <Layer
          key={s.id}
          show={s}
          first={first}
          className={s.id !== show.id ? 'off' : loaded === s.id ? 'on' : ''}
          onReady={() => s.id === show.id && loaded !== s.id && setLoaded(s.id)}
        />
      ))}
    </>
  );
}

interface LayerProps {
  show: Show;
  /** The one you see first, so nothing else should hold it up. */
  first?: boolean;
  className: string;
  onReady: () => void;
}

function Layer({ show, first, className, onReady }: LayerProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      fetchPriority={first ? 'high' : undefined}
      src={useArt(show)}
      alt=""
      draggable={false}
      className={className}
      onLoad={onReady}
      // It may have loaded before React was listening.
      ref={(el) => {
        if (el?.complete && el.naturalWidth) onReady();
      }}
    />
  );
}
