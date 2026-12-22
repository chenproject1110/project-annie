'use client';

import { useEffect, useState } from 'react';
import { LINES } from '@/lib/lines';
import { Keep } from './Keep';

/** Long enough to read a line twice. */
const EACH = 6500;

/** ANNIE's sayings, one fading into the next. */
export function Quote() {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => !document.hidden && setAt((n) => (n + 1) % LINES.length), EACH);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="quote">
      <Keep ms={700}>
        <p key={at}>{LINES[at]}</p>
      </Keep>
    </div>
  );
}
