// AniList Studio — name + the studio's anime (main works), newest first

import { cache } from 'react';
import type { AnimeStatus } from './anilist';
import { everything } from './everything';

export interface StudioWork {
  mediaId: number;
  title: { romaji: string; english: string | null };
  cover: string;
  year: number | null;
  format: string | null;
  status: AnimeStatus | null;
  episodes: number | null;
}

export interface StudioDetail {
  id: number;
  name: string;
  works: StudioWork[];
}

const MAX_PAGES = 16;

const MEDIA_FIELDS = `
  pageInfo { hasNextPage }
  nodes {
    id
    type
    format
    episodes
    title { romaji english }
    coverImage { extraLarge large }
    startDate { year }
    status
  }
`;

interface MediaNode {
  id: number;
  type: string;
  format: string | null;
  episodes: number | null;
  title: { romaji: string; english: string | null };
  coverImage: { extraLarge: string | null; large: string | null };
  startDate: { year: number | null };
  status: AnimeStatus | null;
}

interface MediaConn {
  pageInfo: { hasNextPage: boolean };
  nodes: MediaNode[];
}

async function fetchStudioDetailUncached(id: number): Promise<StudioDetail> {
  const found = await everything<{ id: number; name: string }, MediaConn>({
    type: 'Studio',
    id,
    about: 'id name',
    list: 'media(sort: START_DATE_DESC, isMain: true)',
    each: MEDIA_FIELDS,
    max: MAX_PAGES,
  });
  if (!found) throw new Error('Studio not found');
  const s = found.it;
  const nodes = found.pages.flatMap((p) => p.nodes);

  // Dedupe (a studio can list the same title across cours) and keep anime only.
  const seen = new Set<number>();
  const works: StudioWork[] = [];
  for (const n of nodes) {
    if (n.type !== 'ANIME' || seen.has(n.id)) continue;
    seen.add(n.id);
    works.push({
      mediaId: n.id,
      title: { romaji: n.title.romaji || 'Untitled', english: n.title.english },
      cover: n.coverImage?.extraLarge || n.coverImage?.large || '',
      year: n.startDate?.year ?? null,
      format: n.format,
      status: n.status,
      episodes: n.episodes,
    });
  }
  works.sort((a, b) => (b.year ?? 9999) - (a.year ?? 9999));

  return { id: s.id, name: s.name, works };
}

export const fetchStudioDetail = cache(fetchStudioDetailUncached);
