// AniList Character — detail + appearances (with the JP voice actor per title)

import { cache } from 'react';
import { type AnimeStatus, stripHtml } from './anilist';
import { everything } from './everything';

export interface CharacterWork {
  mediaId: number;
  title: { romaji: string; english: string | null };
  cover: string;
  year: number | null;
  format: string | null;
  status: AnimeStatus | null;
  role: string | null;
  vaId: number | null;
  vaName: string | null;
  vaImage: string | null;
}

export interface CharacterDetail {
  id: number;
  name: { full: string; native: string | null };
  image: string | null;
  description: string | null;
  gender: string | null;
  age: string | null;
  works: CharacterWork[];
}

const MAX_PAGES = 16;

const MEDIA_FIELDS = `
  pageInfo { hasNextPage }
  edges {
    characterRole
    voiceActors(language: JAPANESE) { id name { full } image { large } }
    node {
      id
      type
      format
      title { romaji english }
      coverImage { extraLarge large }
      startDate { year }
      status
    }
  }
`;

interface MediaEdge {
  characterRole: string | null;
  voiceActors: Array<{ id: number; name: { full: string }; image: { large: string | null } }>;
  node: {
    id: number;
    type: string;
    format: string | null;
    title: { romaji: string; english: string | null };
    coverImage: { extraLarge: string | null; large: string | null };
    startDate: { year: number | null };
    status: AnimeStatus | null;
  };
}

interface MediaConn {
  pageInfo: { hasNextPage: boolean };
  edges: MediaEdge[];
}

interface CharacterAbout {
  id: number;
  name: { full: string; native: string | null };
  image: { large: string | null } | null;
  description: string | null;
  gender: string | null;
  age: string | null;
}

function cleanDescription(raw: string): string {
  return stripHtml(raw)
    .replace(/\[([^\]]+)\]\((?:https?:)?\/\/[^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/~![\s\S]*?!~/g, '') // AniList spoiler blocks
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchCharacterDetailUncached(id: number): Promise<CharacterDetail> {
  const found = await everything<CharacterAbout, MediaConn>({
    type: 'Character',
    id,
    about: 'id name { full native } image { large } description(asHtml: false) gender age',
    list: 'media(sort: START_DATE_DESC)',
    each: MEDIA_FIELDS,
    max: MAX_PAGES,
  });
  if (!found) throw new Error('Character not found');
  const c = found.it;
  const edges = found.pages.flatMap((p) => p.edges);

  const works: CharacterWork[] = edges
    .filter((e) => e.node.type === 'ANIME')
    .map((e) => {
      const va = e.voiceActors?.[0];
      return {
        mediaId: e.node.id,
        title: {
          romaji: e.node.title.romaji || 'Untitled',
          english: e.node.title.english,
        },
        cover: e.node.coverImage?.extraLarge || e.node.coverImage?.large || '',
        year: e.node.startDate?.year ?? null,
        format: e.node.format,
        status: e.node.status,
        role: e.characterRole,
        vaId: va?.id ?? null,
        vaName: va?.name.full ?? null,
        vaImage: va?.image?.large ?? null,
      };
    })
    .sort((a, b) => (b.year ?? 9999) - (a.year ?? 9999));

  return {
    id: c.id,
    name: { full: c.name.full, native: c.name.native },
    image: c.image?.large ?? null,
    description: c.description ? cleanDescription(c.description) : null,
    gender: c.gender,
    age: c.age,
    works,
  };
}

export const fetchCharacterDetail = cache(fetchCharacterDetailUncached);
