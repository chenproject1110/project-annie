// The airing week: everything on TV over a stretch of days, slimmed for the browser.

import { anilistQuery, type AnimeStatus, type Show } from './anilist';

export interface Airing {
  at: number;
  /** The episode, or the last of them when several come out together. */
  ep: number;
  first: number;
  popularity: number;
  show: Show;
}

export interface Week {
  /** The stretch of time this covers, in unix seconds. */
  from: number;
  to: number;
  list: Airing[];
}

interface Slot {
  airingAt: number;
  episode: number;
  media: {
    id: number;
    format: string | null;
    status: AnimeStatus | null;
    title: { romaji: string | null; english: string | null; native: string | null };
    coverImage: { extraLarge: string | null; color: string | null };
    episodes: number | null;
    popularity: number | null;
    isAdult: boolean;
    studios: { nodes: Array<{ name: string }> };
  };
}

type SlotPage = { pageInfo: { hasNextPage: boolean }; airingSchedules: Slot[] };

const PAGES_PER_REQUEST = 5;
const MAX_PAGES = 15;

const pageQuery = (page: number) => `p${page}: Page(page: ${page}, perPage: 50) {
  pageInfo { hasNextPage }
  airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
    airingAt
    episode
    media {
      id
      format
      status
      title { romaji english native }
      coverImage { extraLarge color }
      episodes
      popularity
      isAdult
      studios(isMain: true) { nodes { name } }
    }
  }
}`;

/** Several pages travel in one request: AniList only allows 30 requests a minute. */
export async function fetchWeek(from: number, to: number): Promise<Week> {
  const slots: Slot[] = [];

  for (let first = 1; first <= MAX_PAGES; first += PAGES_PER_REQUEST) {
    const pages = Array.from({ length: PAGES_PER_REQUEST }, (_, i) => first + i);
    const data = await anilistQuery<Record<string, SlotPage>>(
      `query ($from: Int, $to: Int) { ${pages.map(pageQuery).join('\n')} }`,
      { from: from - 1, to },
      { next: { revalidate: 1800 } },
    );
    for (const p of pages) slots.push(...data[`p${p}`].airingSchedules);
    if (!data[`p${pages[pages.length - 1]}`].pageInfo.hasNextPage) break;
  }

  const list = slots
    .filter(({ media: m }) => m && !m.isAdult && m.format !== 'ONA' && m.format !== 'TV_SHORT')
    .map(({ airingAt, episode, media: m }): Airing => ({
      at: airingAt,
      ep: episode,
      first: episode,
      popularity: m.popularity ?? 0,
      show: {
        id: m.id,
        title: m.title,
        cover: m.coverImage?.extraLarge ?? '',
        color: m.coverImage?.color,
        studio: m.studios?.nodes?.[0]?.name ?? null,
        episodes: m.episodes,
        format: m.format,
        status: m.status,
      },
    }));

  // A whole season released at once is one line on the schedule, not twelve.
  const merged = new Map<string, Airing>();
  for (const a of list) {
    const key = `${a.show.id}@${a.at}`;
    const same = merged.get(key);
    if (!same) merged.set(key, a);
    else {
      same.first = Math.min(same.first, a.ep);
      same.ep = Math.max(same.ep, a.ep);
    }
  }
  return { from, to, list: [...merged.values()] };
}

const DAY = 86_400;
const JST = 9 * 3600;

/**
 * This week in Japan with a spare day on each side, so any time zone's
 * Monday to Sunday can be cut out of it.
 */
export function weekWindow(now = Date.now() / 1000): [from: number, to: number] {
  const today = Math.floor((now + JST) / DAY) * DAY;
  const weekday = (new Date(today * 1000).getUTCDay() + 6) % 7;
  const monday = today - weekday * DAY - JST;
  return [monday - DAY, monday + 8 * DAY];
}
