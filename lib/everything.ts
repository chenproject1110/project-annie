import { anilistQuery } from './anilist';

/** AniList hands out lists 25 at a time, and takes up to 8 such pages in one question. */
const SIZE = 25;
const PAGES = 8;

interface Page {
  pageInfo?: { hasNextPage: boolean } | null;
}

interface Question {
  type: 'Studio' | 'Staff' | 'Character';
  id: number;
  /** What to ask about the person or studio itself. */
  about: string;
  /** The list to bring whole, with its sorting. */
  list: string;
  /** What to ask about each thing in it. */
  each: string;
  /** How many pages are enough. */
  max: number;
}

/**
 * Someone, together with everything they've been in. Asking page by page would take up to 16 of
 * the 30 questions AniList allows in a minute; this way it's one, or two for the longest lists.
 */
export async function everything<About, P extends Page>(q: Question): Promise<{ it: About; pages: P[] } | null> {
  const ask = async (from: number, about: string) => {
    const count = Math.min(PAGES, q.max - from + 1);
    const pages = Array.from({ length: count }, (_, i) => `p${i}: ${q.list.replace(')', `, page: ${from + i}, perPage: ${SIZE})`)} { ${q.each} }`);
    const { it } = await anilistQuery<{ it: (About & Record<string, P | null>) | null }>(
      `query ($id: Int) { it: ${q.type}(id: $id) { ${about} ${pages.join('\n')} } }`,
      { id: q.id },
    );
    return it && { it, pages: pages.map((_, i) => it[`p${i}`]).filter((p): p is P => !!p) };
  };

  const first = await ask(1, q.about);
  if (!first) return null;
  const { it, pages } = first;
  for (let from = 1 + PAGES; from <= q.max && pages[pages.length - 1]?.pageInfo?.hasNextPage; from += PAGES) {
    // Most of the list is better than none of it.
    const more = await ask(from, 'id').catch(() => null);
    if (!more) break;
    pages.push(...more.pages);
  }
  return { it, pages };
}
