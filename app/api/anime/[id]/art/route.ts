import { NextResponse } from 'next/server';
import { anilistQuery } from '@/lib/anilist';
import { fetchMalPictures } from '@/lib/jikan';

/** Every poster MyAnimeList has for a show, for covers AniList only has a thumbnail of. */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }
  try {
    const { Media } = await anilistQuery<{ Media: { idMal: number | null } | null }>(
      'query ($id: Int) { Media(id: $id, type: ANIME) { idMal } }',
      { id },
      { next: { revalidate: 604_800 } },
    );
    const pictures = Media?.idMal ? await fetchMalPictures(Media.idMal) : [];
    return NextResponse.json(pictures, {
      // An empty list may only mean MyAnimeList was down, so ask again next time.
      headers: { 'Cache-Control': pictures.length > 0 ? 'public, max-age=86400' : 'no-store' },
    });
  } catch {
    return NextResponse.json([]);
  }
}
