import type { Metadata } from 'next';
import { Library } from '@/components/Library';

export const metadata: Metadata = { title: 'Library - ANNIE' };

export default function LibraryPage() {
  return <Library />;
}
