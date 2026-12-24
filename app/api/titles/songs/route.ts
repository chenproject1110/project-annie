import { NextResponse } from 'next/server';
import songs from '@/lib/songs.json';
import { KEEP, readTitles } from '@/lib/titles';

/** Only the titles with a song, and without their other names: all Radio needs, at a tenth of the size. */
export const revalidate = 3600;

export async function GET() {
  const heard = new Set(songs.map(([id]) => id));
  const rows = (await readTitles()).filter(([id]) => heard.has(id));
  return NextResponse.json(rows.map(([id, english, romaji, native, , ...rest]) => [id, english, romaji, native, [], ...rest]), KEEP);
}
