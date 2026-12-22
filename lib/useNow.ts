'use client';

import { useEffect, useState } from 'react';
import { unixNow } from './time';

/** The current time in unix seconds, refreshed every 30 s. Null until the page is live in the browser. */
export function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(unixNow());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
