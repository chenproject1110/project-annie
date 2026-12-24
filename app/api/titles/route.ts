import { NextResponse } from 'next/server';
import { KEEP, readTitles } from '@/lib/titles';

/**
 * The best-known titles, for searching without asking AniList. Made while the site is built and
 * looked at again every hour; AniList itself is only asked once a day.
 */
export const revalidate = 3600;

export const GET = async () => NextResponse.json(await readTitles(), KEEP);
