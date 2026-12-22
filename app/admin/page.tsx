import type { Metadata } from 'next';
import { People } from '@/components/People';

export const metadata: Metadata = { title: 'People - ANNIE', robots: { index: false } };

export default function AdminPage() {
  return (
    <main className="page admin enter">
      <h1 className="title">People</h1>
      <People />
    </main>
  );
}
