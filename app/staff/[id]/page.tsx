import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchStaffDetail } from '@/lib/anilist-staff';
import { inApp } from '@/lib/inApp';
import { PersonPage } from '@/components/PersonPage';

interface PageProps {
  params: { id: string };
}

const load = (id: string) => (/^\d+$/.test(id) ? fetchStaffDetail(Number(id)).catch(() => null) : null);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (inApp()) return {};
  const s = await load(params.id);
  return s
    ? { title: `${s.name.full} - ANNIE`, description: `Every role voiced by ${s.name.full}.` }
    : { title: 'Person not found' };
}

export default async function StaffPage({ params }: PageProps) {
  const s = await load(params.id);
  if (!s) notFound();
  return (
    <PersonPage
      name={s.name.full}
      native={s.name.native}
      image={s.image}
      facts={[...s.occupations.slice(0, 3), s.language]}
      about={s.description}
      heading="Voice roles"
      empty="AniList doesn’t list any anime voice roles for this person."
      works={s.works.map((w) => ({
        show: { id: w.mediaId, title: w.title, cover: w.cover, format: w.format, status: w.status },
        note: [w.year, w.characterName && `as ${w.characterName}`].filter(Boolean).join(', '),
        portrait: w.characterImage,
      }))}
    />
  );
}
