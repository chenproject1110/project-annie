import { NextResponse } from 'next/server';
import { fetchWeek } from '@/lib/week';

const DAY = 86_400;

/** The airing week starting at `from` (unix seconds), for time zones the home page's window misses. */
export async function GET(request: Request) {
  const from = Number(new URL(request.url).searchParams.get('from'));
  // Only the weeks around now, so this can't be used to walk AniList's archive.
  if (!Number.isInteger(from) || Math.abs(from - Date.now() / 1000) > 15 * DAY) {
    return NextResponse.json({ error: 'Invalid week' }, { status: 400 });
  }
  try {
    return NextResponse.json(await fetchWeek(from, from + 7 * DAY));
  } catch {
    return NextResponse.json({ error: 'AniList unavailable' }, { status: 502 });
  }
}
