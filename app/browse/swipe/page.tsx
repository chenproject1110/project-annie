import type { Metadata } from 'next';
import { fetchAnime, toShow } from '@/lib/anilist';
import { dayOf } from '@/lib/home';
import { readView, seasonLabel, viewQuery, type SeasonQuery } from '@/lib/seasons';
import { BackLink } from '@/components/BackLink';
import { Deck, type DeckShow } from '@/components/Deck';

interface PageProps {
  searchParams: SeasonQuery;
}

export function generateMetadata({ searchParams }: PageProps): Metadata {
  const { season, year } = readView(searchParams);
  return { title: `Swipe through ${seasonLabel(season)} ${year} - ANNIE` };
}

/** The same season as the page before, one poster at a time. */
export default async function SwipePage({ searchParams }: PageProps) {
  const view = readView(searchParams);
  const name = `${seasonLabel(view.season)} ${view.year}`;
  const shows = await fetchAnime({ ...view, studio: view.studio ?? undefined }).then(
    (list) =>
      list
        .filter((a) => a.coverImage.extraLarge)
        .map((a): DeckShow => ({
          ...toShow(a),
          genres: a.genres,
          starts: a.status === 'NOT_YET_RELEASED' ? dayOf(a.startDate) : null,
        })),
    () => null,
  );
  return (
    <main className="page deck-page enter">
      <BackLink to={`/browse?${viewQuery(view)}`} />
      {shows ? (
        <Deck key={viewQuery(view)} name={name} shows={shows} />
      ) : (
        <p className="hint">AniList didn’t answer. Wait a minute, then reload the page.</p>
      )}
    </main>
  );
}
