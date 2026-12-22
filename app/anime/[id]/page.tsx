import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { stripHtml, type Show } from '@/lib/anilist';
import { fetchAnimeDetail } from '@/lib/anilist-detail';
import { tint } from '@/lib/tint';
import { Art } from '@/components/Art';
import { inApp } from '@/lib/inApp';
import { ShowBody } from '@/components/ShowBody';
import { TabName } from '@/components/TabName';

interface PageProps {
  params: { id: string };
}

const load = (id: string) => (/^\d+$/.test(id) ? fetchAnimeDetail(Number(id)).catch(() => null) : null);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (inApp()) return {};
  const d = await load(params.id);
  if (!d) return { title: 'Show not found' };
  const title = d.title.english || d.title.romaji;
  const description = stripHtml(d.description).slice(0, 160);
  return {
    title: `${title} - ANNIE`,
    description,
    openGraph: { title, description, images: [d.coverImage.extraLarge] },
  };
}

/** What a shared link or a refresh shows: the same layout as the sheet, as a page of its own. */
export default async function ShowPage({ params }: PageProps) {
  const d = await load(params.id);
  if (!d) notFound();
  const show: Show = {
    id: d.id,
    title: d.title,
    cover: d.coverImage.extraLarge,
    color: d.coverImage.color,
    episodes: d.episodes,
    format: d.format,
    status: d.status,
  };
  return (
    <main className="show-page" style={tint(show)}>
      <TabName name={d.title.english || d.title.romaji} />
      <div className="s-bg" />
      <div className="s-grid enter">
        <div className="s-art">
          <Art show={show} />
        </div>
        <div className="s-body">
          <ShowBody show={show} initial={d} />
        </div>
      </div>
    </main>
  );
}
