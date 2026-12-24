import Link from 'next/link';
import { WithAnnie } from '@/components/Friend';

export default function NotFound() {
  return (
    <main className="page slim enter">
      <h1 className="title">Nothing here</h1>
      <WithAnnie mood="confused" size={150}>
        <p className="hint mb-6">
          AniList has no page for this, or it didn’t answer in time. If the link worked before, reload in a minute.
        </p>
        <Link href="/" className="btn">
          See this week
        </Link>
      </WithAnnie>
    </main>
  );
}
