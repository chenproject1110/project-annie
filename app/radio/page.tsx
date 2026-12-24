import type { Metadata } from 'next';
import { Radio } from '@/components/Radio';

export const metadata: Metadata = {
  title: 'Radio - ANNIE',
  description: 'Anime openings and endings, seven at a time.',
};

export default function RadioPage() {
  return <Radio />;
}
