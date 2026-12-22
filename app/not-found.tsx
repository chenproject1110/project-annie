import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page slim enter">
      <h1 className="title">Nothing here</h1>
      <p className="hint mt-3 mb-6">
        AniList has no page for this, or it didn’t answer in time. If the link worked before, reload in a minute.
      </p>
      <Link href="/" className="btn">
        See this week
      </Link>
    </main>
  );
}
