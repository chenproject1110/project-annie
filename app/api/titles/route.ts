import { NextResponse } from 'next/server';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import { fetchRows, type Row } from '@/lib/catalogue';
import saved from '@/lib/titles.json';

/**
 * The best-known titles, for searching without asking AniList. Made while the site is built and
 * looked at again every hour; AniList itself is only asked once a day.
 */
export const revalidate = 3600;

/** A build can't wait longer than a minute for one page. */
const PATIENCE = 25_000;

/** It changes once a day at most, so a browser that has it needn't fetch it again for a while. */
const answer = (rows: Row[]) =>
  NextResponse.json(rows, { headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } });

export async function GET() {
  try {
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('AniList is slow')), PATIENCE));
    return answer(await Promise.race([fetchRows(), late]));
  } catch (e) {
    // On the live site, failing keeps the copy it already has.
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) throw e;
    // The copy that comes with ANNIE, so there's always something to search.
    return answer(saved as unknown as Row[]);
  }
}
