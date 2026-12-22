import { NextResponse } from 'next/server';
import { fetchAnimeDetail } from '@/lib/anilist-detail';

/** Detail for the sheet that opens over a page. Cached for an hour with the AniList query. */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }
  try {
    return NextResponse.json(await fetchAnimeDetail(id));
  } catch (e) {
    const missing = e instanceof Error && e.message.includes('404');
    return NextResponse.json({ error: missing ? 'Not found' : 'AniList unavailable' }, { status: missing ? 404 : 502 });
  }
}
