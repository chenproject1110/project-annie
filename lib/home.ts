// What the home page shows under the week: the best of now, and what's coming.

import { ANIME_LIST_FIELDS, anilistQuery, getNextSeason, mapMedia, toShow, type AniListMediaItem, type Season, type Show } from './anilist';
import { seasonLabel } from './seasons';

export interface Ranked extends Show {
  genres: string[];
}

export interface Coming extends Show {
  /** When episode 1 airs, in unix seconds. */
  at: number | null;
  /** The day, when that's all AniList knows. */
  day: string | null;
}

export interface HomeLists {
  season: { label: string; href: string; shows: Ranked[] };
  year: { label: string; shows: Ranked[] };
  coming: { label: string; href: string; shows: Coming[] };
  movies: Coming[];
}

/** Ranks shown. A phone fits fewer. */
const TOP = 10;

/**
 * The season on TV right now, by calendar quarter. AniList files December under winter, but until
 * January it's the autumn shows that are on.
 */
function onAir(d = new Date()): { season: Season; year: number } {
  const season = (['WINTER', 'SPRING', 'SUMMER', 'FALL'] as const)[Math.floor(d.getMonth() / 3)];
  return { season, year: d.getFullYear() };
}

type Media = AniListMediaItem & {
  averageScore: number | null;
  nextAiringEpisode: { episode: number; airingAt: number } | null;
};
type Page = { media: Media[] };

/** Rated highest among the shows most people watched; rating alone favours ones a handful have seen. */
const best = ({ media }: Page): Ranked[] =>
  [...media]
    .sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0))
    .slice(0, TOP)
    .map((m) => ({ ...toShow(mapMedia(m)), genres: (m.genres ?? []).slice(0, 3) }));

/** As much of the date as AniList knows. */
export function dayOf({ year, month, day }: Media['startDate'], withYear = false): string | null {
  if (!year) return null;
  if (!month) return withYear ? String(year) : null;
  if (!day && !withYear) return null;
  return new Date(Date.UTC(year, month - 1, day ?? 1)).toLocaleDateString('en-GB', {
    ...(day ? { day: 'numeric' } : {}),
    month: day ? 'short' : 'long',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

/** Earliest first. A month or a year without a day counts as its end, and no date at all goes last. */
const dueOf = ({ year, month, day }: Media['startDate']) =>
  year ? Date.UTC(year, month ? month - 1 : 11, day ?? 31) : Infinity;

/** One request for all the lists: AniList only allows 30 a minute. */
export async function fetchHomeLists(): Promise<HomeLists> {
  const now = onAir();
  const next = getNextSeason(now.season, now.year);
  // Until spring, the new year is only its first season.
  const year = now.season === 'WINTER' ? now.year - 1 : now.year;
  const kind = 'type: ANIME, isAdult: false, sort: POPULARITY_DESC, format_not_in: [ONA, TV_SHORT, MUSIC]';
  const fields = `${ANIME_LIST_FIELDS} averageScore nextAiringEpisode { episode airingAt }`;

  const d = await anilistQuery<Record<'season' | 'year' | 'coming' | 'movies', Page>>(
    `query ($season: MediaSeason, $year: Int, $best: Int, $next: MediaSeason, $nextYear: Int) {
      movies: Page(page: 1, perPage: 24) {
        media(type: ANIME, isAdult: false, sort: POPULARITY_DESC, format: MOVIE, status: NOT_YET_RELEASED) { ${fields} }
      }
      season: Page(page: 1, perPage: 30) { media(season: $season, seasonYear: $year, ${kind}) { ${fields} } }
      year: Page(page: 1, perPage: 50) { media(seasonYear: $best, ${kind}) { ${fields} } }
      coming: Page(page: 1, perPage: 24) {
        media(season: $next, seasonYear: $nextYear, status: NOT_YET_RELEASED, ${kind}) { ${fields} }
      }
    }`,
    { season: now.season, year: now.year, best: year, next: next.season, nextYear: next.year },
  );
  const link = (s: Season, y: number) => `/browse?year=${y}&season=${s}`;

  return {
    season: { label: `${seasonLabel(now.season)} ${now.year}`, href: link(now.season, now.year), shows: best(d.season) },
    year: { label: String(year), shows: best(d.year) },
    coming: {
      label: `${seasonLabel(next.season)} ${next.year}`,
      href: link(next.season, next.year),
      shows: d.coming.media.map((m) => ({
        ...toShow(mapMedia(m)),
        at: m.nextAiringEpisode?.episode === 1 ? m.nextAiringEpisode.airingAt : null,
        day: dayOf(m.startDate),
      })),
    },
    movies: d.movies.media
      // Some never came out, and nobody told AniList.
      .filter((m) => dueOf(m.startDate) > Date.now())
      .sort((a, b) => (dueOf(a.startDate) === dueOf(b.startDate) ? 0 : dueOf(a.startDate) - dueOf(b.startDate)))
      .map((m) => ({ ...toShow(mapMedia(m)), at: null, day: dayOf(m.startDate, true) })),
  };
}
