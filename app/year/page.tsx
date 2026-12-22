import type { Metadata } from 'next';
import { YearView } from '@/components/Year';

export const metadata: Metadata = {
  title: 'Your year in anime - ANNIE',
  description: 'What you watched, season by season.',
};

export default function YearPage() {
  return <YearView />;
}
