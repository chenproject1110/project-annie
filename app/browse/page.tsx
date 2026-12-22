import { Suspense } from 'react';
import type { Metadata } from 'next';
import { fetchAnime, getAnimeSeasonNow, toShow } from '@/lib/anilist';
import { readView, seasonLabel, type SeasonQuery, type SeasonView } from '@/lib/seasons';
import { Blank } from '@/components/Blank';
import { Covers } from '@/components/Cover';
import { SeasonBar } from '@/components/SeasonBar';

/** Allow long seasonal fetches on serverless hosts that support it. */
export const maxDuration = 120;

interface PageProps {
  searchParams: SeasonQuery;
}

export function generateMetadata({ searchParams }: PageProps): Metadata {
  const { season, year } = readView(searchParams);
  return {
    title: `${seasonLabel(season)} ${year} - ANNIE`,
    description: `Anime from ${seasonLabel(season)} ${year}.`,
  };
}

export default function SeasonsPage({ searchParams }: PageProps) {
  const view = readView(searchParams);
  return (
    <main className="page enter">
      <SeasonBar view={view} now={getAnimeSeasonNow()}>
        <Suspense fallback={<Blank count={24} />}>
          <Grid view={view} />
        </Suspense>
      </SeasonBar>
    </main>
  );
}

async function Grid({ view }: { view: SeasonView }) {
  const { studio, ...rest } = view;
  let shows;
  try {
    shows = (await fetchAnime({ ...rest, studio: studio ?? undefined })).map(toShow);
  } catch {
    return <p className="hint">AniList didn’t answer. Wait a minute, then reload the page.</p>;
  }
  const filtered = view.genres.length + view.formats.length > 0 || studio;
  return (
    <Covers
      shows={shows}
      empty={
        filtered
          ? 'Nothing in this season matches those filters. Try removing one.'
          : 'AniList has nothing listed for this season yet.'
      }
    />
  );
}
