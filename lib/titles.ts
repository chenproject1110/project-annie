import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import { fetchRows, type Row } from './catalogue';
import saved from './titles.json';

/** A build can't wait longer than a minute for one page. */
const PATIENCE = 25_000;

/** The best-known titles, for the server to hand out. */
export async function readTitles(): Promise<Row[]> {
  try {
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('AniList is slow')), PATIENCE));
    return await Promise.race([fetchRows(), late]);
  } catch (e) {
    // On the live site, failing keeps the copy it already has.
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) throw e;
    // The copy that comes with ANNIE, so there's always something to search.
    return saved as unknown as Row[];
  }
}

/** It changes once a day at most, so a browser that has it needn't fetch it again for a while. */
export const KEEP = { headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } };
