'use client';

import { useState } from 'react';
import type { Show } from '@/lib/anilist';
import { useArt } from '@/lib/useArt';

/** Crossfades between shows, and never leaves the old picture up under a new title. */
export function ShowArt({ show }: { show: Show }) {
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
          className={s.id !== show.id ? 'off' : loaded === s.id ? 'on' : ''}
          onReady={() => s.id === show.id && loaded !== s.id && setLoaded(s.id)}
        />
      ))}
    </>
  );
}

function Layer({ show, className, onReady }: { show: Show; className: string; onReady: () => void }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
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
