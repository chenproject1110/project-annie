import { NextResponse } from 'next/server';
import { fetchRecommendationsForIds, toShow } from '@/lib/anilist';
import { fetchAnimeThemes } from '@/lib/jikan';

/** The slower extras under a show: theme songs and similar titles. */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  const mal = Number(new URL(request.url).searchParams.get('mal')) || null;
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }
  const [themes, similar] = await Promise.all([
    fetchAnimeThemes(mal).catch(() => null),
    fetchRecommendationsForIds([id], 12),
  ]);
  return NextResponse.json({ themes, similar: similar.map(toShow) });
}
