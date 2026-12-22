// AniList GraphQL API client — all data sourced from AniList.

export type Season = 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL';
export type MediaFormat = 'TV' | 'TV_SHORT' | 'MOVIE' | 'SPECIAL' | 'OVA' | 'ONA' | 'MUSIC';
type MediaSource =
  | 'ORIGINAL'
  | 'MANGA'
  | 'LIGHT_NOVEL'
  | 'VISUAL_NOVEL'
  | 'VIDEO_GAME'
  | 'OTHER'
  | 'NOVEL'
  | 'DOUJINSHI'
  | 'ANIME'
  | 'WEB_NOVEL'
  | 'LIVE_ACTION'
  | 'GAME'
  | 'COMIC'
  | 'MULTIMEDIA_PROJECT'
  | 'PICTURE_BOOK';
export type RelationType =
  | 'ADAPTATION'
  | 'PREQUEL'
  | 'SEQUEL'
  | 'PARENT'
  | 'SIDE_STORY'
  | 'CHARACTER'
  | 'SUMMARY'
  | 'ALTERNATIVE'
  | 'SPIN_OFF'
  | 'OTHER'
  | 'SOURCE'
  | 'COMPILATION'
  | 'CONTAINS';

export interface AnimeTitle {
  english: string | null;
  romaji: string;
  native: string | null;
}

interface CoverImage {
  extraLarge: string;
  large?: string | null;
  color?: string | null;
}

interface Studio {
  nodes: Array<{
    name: string;
  }>;
}

interface StartDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

export type AnimeStatus = 'RELEASING' | 'FINISHED' | 'NOT_YET_RELEASED' | 'CANCELLED' | 'HIATUS';

export interface Anime {
  id: number;
  title: AnimeTitle;
  coverImage: CoverImage;
  genres: string[];
  episodes: number | null;
  studios: Studio;
  format: string | null;
  status: AnimeStatus;
  startDate: StartDate;
}

interface CharacterName {
  full: string;
  native: string | null;
}

interface CharacterImage {
  large: string;
}

/** Everything a cover needs, small enough to send to the browser by the hundred. */
export interface Show {
  id: number;
  title: { english: string | null; romaji: string | null; native?: string | null };
  cover: string;
  /** AniList's dominant colour for the artwork; tints the surface around it. */
  color?: string | null;
  studio?: string | null;
  episodes?: number | null;
  format?: string | null;
  status?: AnimeStatus | null;
  year?: number | null;
  /** Other names it goes by, where a search needs them. */
  also?: string[];
}

export function toShow(a: Anime): Show {
  return {
    id: a.id,
    title: a.title,
    cover: a.coverImage.extraLarge,
    color: a.coverImage.color,
    studio: a.studios.nodes[0]?.name ?? null,
    episodes: a.episodes,
    format: a.format,
    status: a.status,
    year: a.startDate.year,
  };
}

/** A description as plain paragraphs, without the spoilers and where it was copied from. */
export const synopsisOf = (text: string) =>
  stripHtml(text.replace(/<br\s*\/?>/gi, '\n'))
    .replace(/~![\s\S]*?!~/g, '')
    .replace(/\n\s*\n+/g, '\n\n')
    .replace(/\n*\(Source:[\s\S]*$/i, '')
    .trim();

export interface VoiceActor {
  id: number;
  name: CharacterName;
  image: CharacterImage;
  language: string;
}

export interface Character {
  node: {
    id: number;
    name: CharacterName;
    image: CharacterImage;
  };
  role: string;
  voiceActors: VoiceActor[];
}

interface RelationNode {
  id: number;
  title: AnimeTitle;
  coverImage: CoverImage;
  format: MediaFormat | null;
  status: AnimeStatus | null;
}

export interface Relation {
  relationType: RelationType;
  node: RelationNode;
}

interface ExternalLink {
  site: string;
  url: string;
  icon: string | null;
}

interface StudioNode {
  id: number;
  name: string;
  isAnimationStudio: boolean;
}

interface NextAiringEpisode {
  airingAt: number;
  timeUntilAiring: number;
  episode: number;
}

export interface AnimeDetail {
  id: number;
  idMal: number | null;
  title: AnimeTitle;
  coverImage: CoverImage;
  description: string | null;
  format: MediaFormat;
  episodes: number | null;
  duration: string | null;
  status: AnimeStatus;
  season: Season | null;
  seasonYear: number | null;
  source: MediaSource | null;
  startDate: StartDate;
  endDate: StartDate;
  genres: string[];
  studios: {
    nodes: StudioNode[];
  };
  relations: {
    edges: Relation[];
  };
  characters: {
    edges: Character[];
  };
  externalLinks: ExternalLink[];
  nextAiringEpisode: NextAiringEpisode | null;
  broadcastSchedule: string | null;
}

/* ------------------------------------------------------------------ */
/*  AniList GraphQL transport                                          */
/* ------------------------------------------------------------------ */

const ANILIST_API = 'https://graphql.anilist.co';

const serverCache: RequestInit = {
  next: { revalidate: 3600 },
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** How many more questions AniList will take from this connection this minute, last we heard. */
let left = 30;
let heard = 0;
function note(r: Response) {
  const n = r.headers.get('x-ratelimit-remaining');
  if (n) [left, heard] = [Number(n), Date.now()];
}
/** Whether there's room for a question the page can do without. */
export const hasRoom = () => left > 8 || Date.now() - heard > 60_000;

export async function anilistQuery<T>(
  query: string,
  variables: Record<string, unknown> = {},
  init?: RequestInit,
): Promise<T> {
  const isServer = typeof window === 'undefined';
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    init?.signal?.throwIfAborted();
    let response: Response;
    try {
      response = await fetch(ANILIST_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ query, variables }),
        ...(isServer ? serverCache : {}),
        ...init,
      });
    } catch (e) {
      if (init?.signal?.aborted) throw e;
      if (attempt === maxAttempts - 1) throw new Error('AniList API error: network');
      await sleep(1000 * 2 ** attempt);
      continue;
    }

    if (!isServer) note(response);
    if (response.ok) {
      const json = await response.json();
      if (json.errors?.length) {
        throw new Error(`AniList API error: ${json.errors[0].message}`);
      }
      return json.data as T;
    }

    if (response.status === 429 && attempt < maxAttempts - 1) {
      const retryAfter = response.headers.get('Retry-After');
      await sleep(retryAfter ? parseInt(retryAfter, 10) * 1000 : 5000);
      continue;
    }

    throw new Error(`AniList API error: ${response.status}`);
  }

  throw new Error('AniList API error: exhausted retries');
}

/* ------------------------------------------------------------------ */
/*  Shared GraphQL fragments                                           */
/* ------------------------------------------------------------------ */

export const ANIME_LIST_FIELDS = `
  id
  title { romaji english native }
  coverImage { extraLarge color }
  genres
  episodes
  format
  studios(isMain: true) { nodes { name } }
  status
  startDate { year month day }
`;

/* ------------------------------------------------------------------ */
/*  Response types (private)                                           */
/* ------------------------------------------------------------------ */

export interface AniListMediaItem {
  id: number;
  title: { romaji: string; english: string | null; native: string | null };
  coverImage: { extraLarge: string; color: string | null };
  genres: string[];
  episodes: number | null;
  format: string | null;
  studios: { nodes: Array<{ name: string }> };
  status: string;
  startDate: { year: number | null; month: number | null; day: number | null };
}

interface AniListPageResponse {
  Page: {
    pageInfo: { hasNextPage: boolean };
    media: AniListMediaItem[];
  };
}

/* ------------------------------------------------------------------ */
/*  Mapping                                                            */
/* ------------------------------------------------------------------ */

export function mapMedia(m: AniListMediaItem): Anime {
  return {
    id: m.id,
    title: {
      english: m.title.english || null,
      romaji: m.title.romaji || 'Untitled',
      native: m.title.native || null,
    },
    coverImage: {
      extraLarge: m.coverImage?.extraLarge || '',
      color: m.coverImage?.color,
    },
    genres: m.genres || [],
    episodes: m.episodes,
    format: m.format,
    studios: { nodes: m.studios?.nodes || [] },
    status: (m.status as AnimeStatus) || 'FINISHED',
    startDate: m.startDate || { year: null, month: null, day: null },
  };
}

/* ------------------------------------------------------------------ */
/*  Public fetchers                                                    */
/* ------------------------------------------------------------------ */

interface FetchAnimeParams {
  season?: Season;
  year?: number;
  search?: string;
  genres?: string[];
  formats?: string[];
  studio?: string;
}

export async function fetchAnime(params: FetchAnimeParams): Promise<Anime[]> {
  const perPage = 50;

  if (params.search?.trim()) {
    const all: Anime[] = [];
    let page = 1;
    let hasNext = true;
    while (hasNext && page <= 10) {
      const data = await anilistQuery<AniListPageResponse>(
        `query ($search: String, $page: Int, $perPage: Int) {
          Page(page: $page, perPage: $perPage) {
            pageInfo { hasNextPage }
            media(search: $search, sort: SEARCH_MATCH, type: ANIME, isAdult: false, format_not_in: [ONA, TV_SHORT]) {
              ${ANIME_LIST_FIELDS}
            }
          }
        }`,
        { search: params.search.trim(), page, perPage },
      );
      all.push(...data.Page.media.map(mapMedia));
      hasNext = data.Page.pageInfo.hasNextPage;
      page++;
    }
    return all;
  }

  if (params.season == null || params.year == null) return [];

  const genres = (params.genres ?? []).filter(Boolean);
  const formats = (params.formats ?? []).filter(Boolean);

  const varDefs = ['$season: MediaSeason', '$year: Int', '$page: Int', '$perPage: Int'];
  const mediaArgs = [
    'season: $season',
    'seasonYear: $year',
    'sort: POPULARITY_DESC',
    'type: ANIME',
    'isAdult: false',
  ];
  const baseVars: Record<string, unknown> = { season: params.season, year: params.year };

  if (genres.length > 0) {
    varDefs.push('$genres: [String]');
    mediaArgs.push('genre_in: $genres');
    baseVars.genres = genres;
  }
  if (formats.length > 0) {
    varDefs.push('$formats: [MediaFormat]');
    mediaArgs.push('format_in: $formats');
    baseVars.formats = formats;
  } else {
    // Default: hide shorts/ONAs unless the user explicitly asks for them.
    mediaArgs.push('format_not_in: [ONA, TV_SHORT]');
  }

  const query = `query (${varDefs.join(', ')}) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { hasNextPage }
      media(${mediaArgs.join(', ')}) {
        ${ANIME_LIST_FIELDS}
      }
    }
  }`;

  const all: Anime[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext && page <= 20) {
    const data = await anilistQuery<AniListPageResponse>(query, {
      ...baseVars,
      page,
      perPage,
    });
    all.push(...data.Page.media.map(mapMedia));
    hasNext = data.Page.pageInfo.hasNextPage;
    page++;
  }

  // Studio filter is applied client-side over the season results (AniList's media
  // query has no studio argument). Matches the main animation studio.
  const studio = params.studio?.trim().toLowerCase();
  if (studio) {
    return all.filter((a) =>
      a.studios?.nodes?.some((n) => n.name.toLowerCase() === studio),
    );
  }

  return all;
}

export async function fetchTrendingByPopularity(limit: number = 8): Promise<Anime[]> {
  const data = await anilistQuery<AniListPageResponse>(
    `query ($perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(sort: TRENDING_DESC, type: ANIME, isAdult: false, format_not_in: [ONA, TV_SHORT]) {
          ${ANIME_LIST_FIELDS}
        }
      }
    }`,
    { perPage: limit },
  );
  return data.Page.media.map(mapMedia);
}

interface AniListRecsResponse {
  Page: {
    media: Array<{
      id: number;
      recommendations: {
        nodes: Array<{ rating: number | null; mediaRecommendation: AniListMediaItem | null }>;
      } | null;
    }>;
  };
}

/**
 * Aggregate AniList recommendations across a set of source titles (e.g. the
 * user's tracked list), ranked by summed recommendation rating, excluding
 * anything already in the source set. No score/rating is shown — pure "if you
 * liked these" discovery.
 */
export async function fetchRecommendationsForIds(
  ids: number[],
  limit: number = 12,
): Promise<Anime[]> {
  if (ids.length === 0) return [];
  const sample = ids.slice(0, 12); // cap source breadth to keep the query light
  try {
    const data = await anilistQuery<AniListRecsResponse>(
      `query ($ids: [Int]) {
        Page(page: 1, perPage: 50) {
          media(id_in: $ids, type: ANIME) {
            id
            recommendations(sort: RATING_DESC, perPage: 8) {
              nodes {
                rating
                mediaRecommendation { ${ANIME_LIST_FIELDS} }
              }
            }
          }
        }
      }`,
      { ids: sample },
    );

    const score = new Map<number, number>();
    const media = new Map<number, AniListMediaItem>();
    for (const m of data.Page.media) {
      for (const node of m.recommendations?.nodes ?? []) {
        const rec = node.mediaRecommendation;
        if (!rec) continue;
        score.set(rec.id, (score.get(rec.id) ?? 0) + (node.rating ?? 1));
        media.set(rec.id, rec);
      }
    }

    const exclude = new Set(ids);
    return [...media.values()]
      .filter((m) => !exclude.has(m.id))
      .sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0))
      .slice(0, limit)
      .map(mapMedia);
  } catch (error) {
    console.error('Error fetching recommendations:', error);
    return [];
  }
}

/** The shows most people call a favourite, of any year. */
export async function fetchAllTimeFavourites(limit: number): Promise<Anime[]> {
  const data = await anilistQuery<AniListPageResponse>(
    `query ($perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(sort: FAVOURITES_DESC, type: ANIME, isAdult: false) {
          ${ANIME_LIST_FIELDS}
        }
      }
    }`,
    { perPage: limit },
  );
  return data.Page.media.map(mapMedia);
}

/* ------------------------------------------------------------------ */
/*  Season helpers                                                     */
/* ------------------------------------------------------------------ */

export function getAnimeSeasonNow(d: Date = new Date()): { season: Season; year: number } {
  const month = d.getMonth();
  const year = d.getFullYear();
  if (month === 11) return { season: 'WINTER', year: year + 1 };
  if (month <= 1) return { season: 'WINTER', year };
  if (month >= 2 && month <= 4) return { season: 'SPRING', year };
  if (month >= 5 && month <= 7) return { season: 'SUMMER', year };
  return { season: 'FALL', year };
}

export function getNextSeason(season: Season, year: number): { season: Season; year: number } {
  const order: Season[] = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];
  const i = order.indexOf(season);
  if (i === 3) return { season: 'WINTER', year: year + 1 };
  return { season: order[i + 1], year };
}

/* ------------------------------------------------------------------ */
/*  Media behind the user's list (library covers, what's next, stats)  */
/* ------------------------------------------------------------------ */

export interface ListMedia extends Show {
  genres: string[];
  season: Season | null;
  duration: number | null;
  studioId: number | null;
  /** The next episode to air, if one is scheduled. */
  next: { ep: number; at: number } | null;
  status: AnimeStatus;
}

interface ListMediaPage {
  pageInfo: { hasNextPage: boolean };
  media: Array<{
    id: number;
    title: { romaji: string | null; english: string | null; native: string | null };
    coverImage: { extraLarge: string | null; color: string | null };
    genres: string[] | null;
    episodes: number | null;
    duration: number | null;
    format: string | null;
    status: string;
    season: Season | null;
    seasonYear: number | null;
    studios: { nodes: Array<{ id: number; name: string }> };
    nextAiringEpisode: { episode: number; airingAt: number } | null;
  }>;
}

const LIST_PAGES_PER_REQUEST = 4;

/** Batch-fetch media for a set of ids. Several pages share a request to stay under AniList's limit. */
export async function fetchListMedia(ids: number[]): Promise<ListMedia[]> {
  const out: ListMedia[] = [];
  const size = 50 * LIST_PAGES_PER_REQUEST;

  for (let i = 0; i < ids.length; i += size) {
    const chunk = ids.slice(i, i + size);
    const pages = Array.from({ length: Math.ceil(chunk.length / 50) }, (_, p) => p + 1);
    const data = await anilistQuery<Record<string, ListMediaPage>>(
      `query ($ids: [Int]) {
        ${pages.map((p) => `p${p}: Page(page: ${p}, perPage: 50) {
          pageInfo { hasNextPage }
          media(id_in: $ids, type: ANIME) {
            id
            title { romaji english native }
            coverImage { extraLarge color }
            genres
            episodes
            duration
            format
            status
            season
            seasonYear
            studios(isMain: true) { nodes { id name } }
            nextAiringEpisode { episode airingAt }
          }
        }`).join('\n')}
      }`,
      { ids: chunk },
    );
    for (const p of pages) {
      for (const m of data[`p${p}`].media) {
        const studio = m.studios?.nodes?.[0];
        out.push({
          id: m.id,
          title: m.title,
          cover: m.coverImage?.extraLarge ?? '',
          color: m.coverImage?.color,
          studio: studio?.name ?? null,
          studioId: studio?.id ?? null,
          episodes: m.episodes,
          format: m.format,
          year: m.seasonYear,
          season: m.season,
          genres: m.genres ?? [],
          duration: m.duration,
          status: m.status as AnimeStatus,
          next: m.nextAiringEpisode
            ? { ep: m.nextAiringEpisode.episode, at: m.nextAiringEpisode.airingAt }
            : null,
        });
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  AniList list import                                                 */
/* ------------------------------------------------------------------ */

export interface ImportEntry {
  animeId: number;
  status: string;
  progress: number;
  totalEpisodes: number | null;
}

const AL_STATUS_MAP: Record<string, string> = {
  CURRENT: 'watching',
  REPEATING: 'watching',
  PLANNING: 'planning',
  COMPLETED: 'completed',
  DROPPED: 'dropped',
  PAUSED: 'paused',
};

interface MediaListCollectionResponse {
  MediaListCollection: {
    lists: Array<{
      entries: Array<{
        status: string;
        progress: number | null;
        media: { id: number; episodes: number | null };
      }>;
    }>;
  } | null;
}

/** Fetch a public AniList user's anime list, mapped to ANNIE's tracking shape. */
export async function fetchAniListUserList(userName: string): Promise<ImportEntry[]> {
  const data = await anilistQuery<MediaListCollectionResponse>(
    `query ($userName: String) {
      MediaListCollection(userName: $userName, type: ANIME) {
        lists {
          entries {
            status
            progress
            media { id episodes }
          }
        }
      }
    }`,
    { userName },
    { cache: 'no-store' },
  );

  const coll = data.MediaListCollection;
  if (!coll) return [];

  const byId = new Map<number, ImportEntry>();
  for (const list of coll.lists ?? []) {
    for (const e of list.entries ?? []) {
      const status = AL_STATUS_MAP[e.status];
      if (!status || byId.has(e.media.id)) continue;
      byId.set(e.media.id, {
        animeId: e.media.id,
        status,
        progress: e.progress ?? 0,
        totalEpisodes: e.media.episodes ?? null,
      });
    }
  }
  return [...byId.values()];
}

/* ------------------------------------------------------------------ */
/*  Multi-entity search (characters / staff / studios)                 */
/* ------------------------------------------------------------------ */

export interface EntityHit {
  id: number;
  name: string;
  image: string | null;
}

export interface EntityResults {
  characters: EntityHit[];
  staff: EntityHit[];
  studios: EntityHit[];
}

interface EntitySearchResponse {
  characters: { characters: Array<{ id: number; name: { full: string }; image: { large: string | null } }> };
  staff: { staff: Array<{ id: number; name: { full: string }; image: { large: string | null } }> };
  studios: { studios: Array<{ id: number; name: string }> };
}

interface EverythingResponse extends EntitySearchResponse {
  anime: { media: (AniListMediaItem & { synonyms: string[] })[] };
}

/** Shows by id, in the order asked for. */
export async function fetchShows(ids: number[], signal?: AbortSignal): Promise<Show[]> {
  if (ids.length === 0) return [];
  const data = await anilistQuery<AniListPageResponse>(
    `query ($ids: [Int]) {
      Page(page: 1, perPage: 50) {
        pageInfo { hasNextPage }
        media(id_in: $ids, type: ANIME, isAdult: false) { ${ANIME_LIST_FIELDS} }
      }
    }`,
    { ids },
    { signal },
  );
  return data.Page.media.map((m) => toShow(mapMedia(m))).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

/** Names in English, romaji or Japanese. AniList has them in thirty languages. */
export const readable = (names: string[]) =>
  names.filter((n) => /^[\x20-\x7eāīūēōĀĪŪĒŌ\u2010-\u2026\u2600-\u26ff\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef]+$/.test(n)).slice(0, 8);

export type Found = EntityResults & { shows: Show[] };

/** Titles, characters, voice actors and studios in a single request. */
export async function searchEverything(q: string, signal?: AbortSignal): Promise<Found> {
  const data = await anilistQuery<EverythingResponse>(
    `query ($q: String) {
      anime: Page(page: 1, perPage: 30) {
        media(search: $q, sort: SEARCH_MATCH, type: ANIME, isAdult: false) { ${ANIME_LIST_FIELDS} synonyms }
      }
      characters: Page(page: 1, perPage: 12) {
        characters(search: $q, sort: SEARCH_MATCH) { id name { full } image { large } }
      }
      staff: Page(page: 1, perPage: 12) {
        staff(search: $q, sort: SEARCH_MATCH) { id name { full } image { large } }
      }
      studios: Page(page: 1, perPage: 8) {
        studios(search: $q) { id name }
      }
    }`,
    { q },
    { signal },
  );
  const person = (p: { id: number; name: { full: string }; image: { large: string | null } }) => ({
    id: p.id,
    name: p.name.full,
    image: p.image?.large ?? null,
  });
  return {
    shows: data.anime.media.map((m) => ({
      ...toShow(mapMedia(m)),
      also: readable(m.synonyms),
    })),
    characters: data.characters.characters.map(person),
    staff: data.staff.staff.map(person),
    studios: data.studios.studios.map((s) => ({ ...s, image: null })),
  };
}

interface StudioSearchResponse {
  Page: { studios: Array<{ id: number; name: string }> };
}

/** Type-ahead studio search for the Browse filter. */
export async function searchStudios(searchTerm: string): Promise<{ id: number; name: string }[]> {
  if (!searchTerm.trim()) return [];
  try {
    const data = await anilistQuery<StudioSearchResponse>(
      `query ($q: String) {
        Page(page: 1, perPage: 8) {
          studios(search: $q) { id name }
        }
      }`,
      { q: searchTerm.trim() },
    );
    return data.Page.studios.map((s) => ({ id: s.id, name: s.name }));
  } catch {
    return [];
  }
}

interface MalResolveResponse {
  Page: {
    pageInfo: { hasNextPage: boolean };
    media: Array<{ id: number; idMal: number | null; episodes: number | null }>;
  };
}

/** Map MyAnimeList ids -> AniList ids (+ episode counts), paginated. */
export async function resolveMalIds(
  malIds: number[],
): Promise<Map<number, { id: number; episodes: number | null }>> {
  const map = new Map<number, { id: number; episodes: number | null }>();
  if (malIds.length === 0) return map;

  // AniList caps id_in lists; chunk to 50 ids per query.
  for (let i = 0; i < malIds.length; i += 50) {
    const chunk = malIds.slice(i, i + 50);
    let page = 1;
    let hasNext = true;
    while (hasNext && page <= 10) {
      try {
        const data = await anilistQuery<MalResolveResponse>(
          `query ($ids: [Int], $page: Int) {
            Page(page: $page, perPage: 50) {
              pageInfo { hasNextPage }
              media(idMal_in: $ids, type: ANIME) { id idMal episodes }
            }
          }`,
          { ids: chunk, page },
        );
        for (const m of data.Page.media) {
          if (m.idMal != null) map.set(m.idMal, { id: m.id, episodes: m.episodes });
        }
        hasNext = data.Page.pageInfo.hasNextPage;
        page += 1;
      } catch {
        break;
      }
    }
  }
  return map;
}

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

export function stripHtml(html: string | null): string {
  if (!html) return 'No description available.';
  return html.replace(/<[^>]*>/g, '');
}
