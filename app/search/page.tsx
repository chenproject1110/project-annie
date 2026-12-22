import { Suspense } from 'react';
import type { Metadata } from 'next';
import { fetchAllTimeFavourites, fetchTrendingByPopularity, toShow } from '@/lib/anilist';
import { Explore } from '@/components/Explore';
import Loading from './loading';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Explore - ANNIE',
  description: 'Search anime, characters, voice actors and studios, or see what’s trending.',
};

export default async function ExplorePage() {
  const [trending, favourites] = await Promise.all([
    fetchTrendingByPopularity(24).catch(() => []),
    fetchAllTimeFavourites(24).catch(() => []),
  ]);
  return (
    <Suspense fallback={<Loading />}>
      <Explore trending={trending.map(toShow)} favourites={favourites.map(toShow)} />
    </Suspense>
  );
}
