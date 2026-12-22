import { NextResponse } from 'next/server';
import { fetchSeries } from '@/lib/series';

/** The whole series a show belongs to, in the order it came out. An empty list when it stands alone. */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }
  try {
    return NextResponse.json((await fetchSeries(id)) ?? []);
  } catch {
    return NextResponse.json({ error: 'AniList unavailable' }, { status: 502 });
  }
}
