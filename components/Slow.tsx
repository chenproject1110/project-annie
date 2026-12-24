'use client';

import { useEffect, useState } from 'react';
import { Peep } from './Friend';

let waiting = 0;
let tell: ((on: boolean) => void) | null = null;

/** Put this where something is loading. If it takes long, the page says why. */
export function Slow() {
  useEffect(() => {
    if (++waiting === 1) tell?.(true);
    return () => {
      if (--waiting === 0) tell?.(false);
    };
  }, []);
  return null;
}

/** Invisible for the first few seconds, which is usually all it takes. */
export function SlowNote() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    tell = setOn;
    setOn(waiting > 0);
    return () => {
      tell = null;
    };
  }, []);
  return (
    <p className={`toast slow${on ? ' on' : ''}`} role="status">
      <Peep mood="looking" size={68} up={on} />
      AniList is busy, so this can take up to a minute
    </p>
  );
}
