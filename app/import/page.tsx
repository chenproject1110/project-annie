import type { Metadata } from 'next';
import { ImportForm } from '@/components/ImportForm';

export const metadata: Metadata = { title: 'Import a list - ANNIE' };

export default function ImportPage() {
  return (
    <main className="page slim enter">
      <h1 className="title">Import a list</h1>
      <ImportForm />
    </main>
  );
}
