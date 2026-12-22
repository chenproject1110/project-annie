'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page slim enter">
      <h1 className="title">That didn’t load</h1>
      <p className="hint mt-3 mb-6">Your list is safe. Try again, or pick another tab below.</p>
      <button type="button" className="btn" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
