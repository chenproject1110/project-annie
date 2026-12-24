import { anilistQuery, readable, type AniListMediaItem, type AnimeStatus, type Show } from './anilist';
import { named, Titles } from './fuzzy';
import { moodsOf } from './moods';

/**
 * The best-known titles, under every name they go by. ANNIE keeps its own copy, made once a day, so
 * searching them is instant and still works when AniList is busy.
 */

const PER_REQUEST = 10; // pages of 50
const REQUESTS = 6;

export interface Title extends Show {
  also: string[];
  genres: string[];
  /** Where a series starts, not a sequel or a side story. */
  first: boolean;
  /** Bits; see moods.ts. */
  moods: number;
}

const COVER = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/';

/** One title as it's sent: a list instead of named fields, which halves the size. */
export type Row = [
  id: number,
  english: string | null,
  romaji: string | null,
  native: string | null,
  also: string[],
  cover: string,
  color: string | null,
  year: number | null,
  episodes: number | null,
  format: string | null,
  status: string,
  studio: string | null,
  genres: string[],
  first: 0 | 1,
  moods: number,
];

type Media = AniListMediaItem & {
  synonyms: string[];
  relations: { edges: { relationType: string }[] };
  tags: { name: string; rank: number }[];
};

/* ---- on the server ---- */

export async function fetchRows(): Promise<Row[]> {
  const ask = (from: number) =>
    anilistQuery<Record<string, { media: Media[] }>>(
      `{ ${Array.from(
        { length: PER_REQUEST },
        (_, i) => `p${i}: Page(page: ${from + i}, perPage: 50) {
          media(type: ANIME, isAdult: false, sort: POPULARITY_DESC) {
            id title { romaji english native } synonyms
            coverImage { extraLarge color } startDate { year month day }
            genres episodes format status
            studios(isMain: true) { nodes { name } }
            relations { edges { relationType } }
            tags { name rank }
          }
        }`,
      ).join(' ')} }`,
      {},
      { next: { revalidate: 86_400 } },
    );
  const media: Media[] = [];
  // One after the other: AniList doesn't like six at once.
  for (let i = 0; i < REQUESTS; i++) {
    for (const page of Object.values(await ask(i * PER_REQUEST + 1))) media.push(...page.media);
  }
  const seen = new Set<number>();
  return media.filter((m) => m.coverImage.extraLarge && !seen.has(m.id) && seen.add(m.id)).map(toRow);
}

const toRow = (m: Media): Row => [
  m.id,
  m.title.english,
  m.title.romaji,
  m.title.native,
  readable(m.synonyms),
  m.coverImage.extraLarge!.replace(COVER, ''),
  m.coverImage.color,
  m.startDate.year,
  m.episodes,
  m.format,
  m.status,
  m.studios.nodes[0]?.name ?? null,
  m.genres ?? [],
  m.relations.edges.some((e) => e.relationType === 'PREQUEL' || e.relationType === 'PARENT') ? 0 : 1,
  moodsOf(m.genres ?? [], m.tags ?? []),
];

/* ---- in the browser ---- */

export interface Catalogue {
  list: Title[];
  byId: Map<number, Title>;
  titles: Titles;
}

function unpack(rows: Row[]): Catalogue {
  const list = rows.map(
    ([id, english, romaji, native, also, cover, color, year, episodes, format, status, studio, genres, first, moods]): Title => ({
      id,
      title: { english, romaji, native },
      also,
      cover: cover.startsWith('http') ? cover : COVER + cover,
      color,
      year,
      episodes,
      format,
      status: status as AnimeStatus,
      studio,
      genres,
      first: first === 1,
      moods: moods ?? 0,
    }),
  );
  return { list, byId: new Map(list.map((t) => [t.id, t])), titles: new Titles(list.map(named)) };
}

/** All of them, or only the ones with a song, which is a lot less to wait for. */
const PARTS = { all: '/api/titles', songs: '/api/titles/songs' };
export type Part = keyof typeof PARTS;
const loading: Partial<Record<Part, Promise<Catalogue>>> = {};

export function loadCatalogue(part: Part = 'all'): Promise<Catalogue> {
  if (loading.all) return loading.all;
  return (loading[part] ??= fetch(PARTS[part])
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<Row[]>;
    })
    .then(unpack)
    .catch((e) => {
      delete loading[part];
      throw e;
    }));
}
