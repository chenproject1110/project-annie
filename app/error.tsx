'use client';

import { WithAnnie } from '@/components/Friend';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page slim enter">
      <h1 className="title">That didn’t load</h1>
      <WithAnnie mood="dizzy" size={150}>
        <p className="hint mb-6">Your list is safe. Try again, or pick another tab below.</p>
        <button type="button" className="btn" onClick={reset}>
          Try again
        </button>
      </WithAnnie>
    </main>
  );
}
