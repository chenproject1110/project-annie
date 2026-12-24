'use client';

import { useEffect } from 'react';
import { settled } from '@/lib/settled';

/** Registers the service worker in production only (keeps dev hot-reload clean). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    settled().then(() =>
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* registration failures are non-fatal */
      }),
    );
  }, []);

  return null;
}
