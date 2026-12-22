import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchCharacterDetail } from '@/lib/anilist-character';
import { inApp } from '@/lib/inApp';
import { PersonPage } from '@/components/PersonPage';

interface PageProps {
  params: { id: string };
}

const load = (id: string) => (/^\d+$/.test(id) ? fetchCharacterDetail(Number(id)).catch(() => null) : null);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (inApp()) return {};
  const c = await load(params.id);
  return c
    ? { title: `${c.name.full} - ANNIE`, description: `Everything ${c.name.full} appears in.` }
    : { title: 'Character not found' };
}

export default async function CharacterPage({ params }: PageProps) {
  const c = await load(params.id);
  if (!c) notFound();
  return (
    <PersonPage
      name={c.name.full}
      native={c.name.native}
      image={c.image}
      facts={[c.gender, c.age && `Age ${c.age}`]}
      about={c.description}
      heading="Appears in"
      empty="AniList doesn’t list any anime with this character."
      works={c.works.map((w) => ({
        show: { id: w.mediaId, title: w.title, cover: w.cover, format: w.format, status: w.status },
        note: [w.year, w.vaName && `voiced by ${w.vaName}`].filter(Boolean).join(', '),
        portrait: w.vaImage,
      }))}
    />
  );
}
