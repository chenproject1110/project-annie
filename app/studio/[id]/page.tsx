import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchStudioDetail } from '@/lib/anilist-studio';
import { formatMediaFormat } from '@/lib/anilist-detail';
import { inApp } from '@/lib/inApp';
import { PersonPage } from '@/components/PersonPage';

interface PageProps {
  params: { id: string };
}

const load = (id: string) => (/^\d+$/.test(id) ? fetchStudioDetail(Number(id)).catch(() => null) : null);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (inApp()) return {};
  const s = await load(params.id);
  return s
    ? { title: `${s.name} - ANNIE`, description: `Anime by ${s.name}.` }
    : { title: 'Studio not found' };
}

export default async function StudioPage({ params }: PageProps) {
  const s = await load(params.id);
  if (!s) notFound();
  return (
    <PersonPage
      name={s.name}
      facts={['Studio']}
      heading="Made by them"
      empty="AniList doesn’t list any anime from this studio."
      works={s.works.map((w) => ({
        show: { id: w.mediaId, title: w.title, cover: w.cover, format: w.format, status: w.status },
        note: [w.year, w.format && formatMediaFormat(w.format)].filter(Boolean).join(', '),
      }))}
    />
  );
}
