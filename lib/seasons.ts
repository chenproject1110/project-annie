import { getAnimeSeasonNow, type Season } from './anilist';

export const FIRST_YEAR = 2013;

export const SEASONS: readonly { id: Season; label: string }[] = [
  { id: 'WINTER', label: 'Winter' },
  { id: 'SPRING', label: 'Spring' },
  { id: 'SUMMER', label: 'Summer' },
  { id: 'FALL', label: 'Fall' },
];

/** One season, narrowed down. It lives in the address, so it can be shared and gone back to. */
export interface SeasonView {
  year: number;
  season: Season;
  genres: string[];
  formats: string[];
  studio: string | null;
}

export type SeasonQuery = Partial<Record<'year' | 'season' | 'genres' | 'formats' | 'studio', string>>;

export function readView({ year, season, genres, formats, studio }: SeasonQuery): SeasonView {
  const now = getAnimeSeasonNow();
  const y = Number(year);
  return {
    year: Number.isInteger(y) && y >= FIRST_YEAR && y <= now.year + 1 ? y : now.year,
    season: SEASONS.find((s) => s.id === season)?.id ?? now.season,
    genres: genres?.split(',').filter(Boolean) ?? [],
    formats: formats?.split(',').filter(Boolean) ?? [],
    studio: studio || null,
  };
}

export function viewQuery({ year, season, genres, formats, studio }: SeasonView): string {
  const q = new URLSearchParams({ year: String(year), season });
  if (genres.length) q.set('genres', genres.join(','));
  if (formats.length) q.set('formats', formats.join(','));
  if (studio) q.set('studio', studio);
  return q.toString();
}

export const seasonLabel = (s: Season) => SEASONS.find((x) => x.id === s)!.label;
