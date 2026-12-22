// AniList Staff (voice actors) — detail + voiced works

import { cache } from 'react';
import { type AnimeStatus, stripHtml } from './anilist';
import { everything } from './everything';

export interface StaffWork {
  mediaId: number;
  title: { romaji: string; english: string | null };
  cover: string;
  year: number | null;
  format: string | null;
  status: AnimeStatus | null;
  characterName: string | null;
  characterImage: string | null;
  role: string | null;
}

export interface StaffDetail {
  id: number;
  name: { full: string; native: string | null };
  image: string | null;
  description: string | null;
  language: string | null;
  occupations: string[];
  works: StaffWork[];
}

const MAX_PAGES = 16; // up to 400 roles — covers even very prolific actors

const CHARACTER_MEDIA_FIELDS = `
  pageInfo { hasNextPage }
  edges {
    characterRole
    characters { id name { full } image { large } }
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

interface CharacterMediaEdge {
  characterRole: string | null;
  characters: Array<{
    id: number;
    name: { full: string };
    image: { large: string | null };
  }>;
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

interface CharacterMediaConn {
  pageInfo: { hasNextPage: boolean };
  edges: CharacterMediaEdge[];
}

interface StaffAbout {
  id: number;
  name: { full: string; native: string | null };
  image: { large: string | null } | null;
  description: string | null;
  languageV2: string | null;
  primaryOccupations: string[] | null;
}

/** AniList bios are markdown-ish; turn [label](url) into label and drop stray links. */
function cleanDescription(raw: string): string {
  return stripHtml(raw)
    .replace(/\[([^\]]+)\]\((?:https?:)?\/\/[^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchStaffDetailUncached(id: number): Promise<StaffDetail> {
  const found = await everything<StaffAbout, CharacterMediaConn>({
    type: 'Staff',
    id,
    about: 'id name { full native } image { large } description(asHtml: false) languageV2 primaryOccupations',
    list: 'characterMedia(sort: START_DATE_DESC)',
    each: CHARACTER_MEDIA_FIELDS,
    max: MAX_PAGES,
  });
  if (!found) throw new Error('Staff not found');
  const s = found.it;
  const edges = found.pages.flatMap((p) => p.edges);

  const works: StaffWork[] = edges
    .filter((e) => e.node.type === 'ANIME')
    .map((e) => {
      const ch = e.characters?.[0];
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
        characterName: ch?.name.full ?? null,
        characterImage: ch?.image?.large ?? null,
        role: e.characterRole,
      };
    })
    // Newest first; titles with no start date (upcoming/TBA) float to the top.
    .sort((a, b) => (b.year ?? 9999) - (a.year ?? 9999));

  return {
    id: s.id,
    name: { full: s.name.full, native: s.name.native },
    image: s.image?.large ?? null,
    description: s.description ? cleanDescription(s.description) : null,
    language: s.languageV2,
    occupations: s.primaryOccupations ?? [],
    works,
  };
}

/** Per-request dedupe between generateMetadata and the page. */
export const fetchStaffDetail = cache(fetchStaffDetailUncached);
