// A series in the order it came out: every season and film, and the extras in between.

import { anilistQuery, mapMedia, toShow, type AniListMediaItem, type Show } from './anilist';

export interface Part {
  show: Show;
  /** Part of the story. The rest are side stories and specials. */
  main: boolean;
  /** When it came out or is due, as 20261223; what isn't known is 99. Null without a year. */
  date: number | null;
}

type Edge = { relationType: string; node: Media };
type Media = AniListMediaItem & { type: string; isAdult: boolean; relations?: { edges: Edge[] } };

/** A show and what it's related to. `edges` is null until AniList has been asked. */
interface Node {
  media: Media;
  edges: { type: string; id: number }[] | null;
}

/** A series tangled up with more than this isn't one series. */
const MOST = 60;
/** Each round goes two steps further, which reaches the end of nearly everything in two. */
const ROUNDS = 5;
const FRESH = 12 * 3600 * 1000;

let known = { since: 0, nodes: new Map<number, Node>() };

const FIELDS = `
  id type isAdult title { romaji english native } coverImage { extraLarge color }
  startDate { year month day } genres episodes format status studios(isMain: true) { nodes { name } }
`;

function learn(nodes: Map<number, Node>, media: Media, depth: number) {
  if (media.type !== 'ANIME' || media.isAdult) return;
  // AniList answers two steps deep and leaves the third empty.
  const edges = depth < 2 ? (media.relations?.edges ?? []) : null;
  const old = nodes.get(media.id);
  if (!old?.edges) {
    nodes.set(media.id, { media, edges: edges && edges.map((e) => ({ type: e.relationType, id: e.node.id })) });
  }
  edges?.forEach((e) => learn(nodes, e.node, depth + 1));
}

async function look(nodes: Map<number, Node>, ids: number[]) {
  const d = await anilistQuery<{ Page: { media: Media[] } }>(
    `query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) { ${FIELDS}
      relations { edges { relationType node { ${FIELDS}
        relations { edges { relationType node { ${FIELDS} } } }
      } } }
    } } }`,
    { ids: ids.slice(0, 50).sort((a, b) => a - b) },
    { next: { revalidate: 86_400 } },
  );
  for (const m of d.Page.media) learn(nodes, m, 0);
}

const ALONG = ['PREQUEL', 'SEQUEL'];

const dateOf = ({ year, month, day }: Media['startDate']) =>
  year ? year * 10_000 + (month ?? 99) * 100 + (day ?? 99) : null;

/** Null when there's only the one. */
export async function fetchSeries(id: number): Promise<Part[] | null> {
  if (Date.now() - known.since > FRESH) known = { since: Date.now(), nodes: new Map() };
  const { nodes } = known;
  let rounds = 0;

  const links = (i: number, types: string[]) =>
    (nodes.get(i)?.edges ?? []).filter((e) => types.includes(e.type) && nodes.has(e.id)).map((e) => e.id);
  /** Every season and film before and after these, asking about the ones at the edge until there are none. */
  const reach = async (from: number[]) => {
    for (;;) {
      const found = new Set<number>();
      const next = [...from];
      while (next.length && found.size < MOST) {
        const i = next.pop()!;
        if (found.has(i)) continue;
        found.add(i);
        next.push(...links(i, ALONG));
      }
      const edge = [...found].filter((i) => !nodes.get(i)?.edges);
      if (edge.length === 0 || found.size >= MOST || rounds >= ROUNDS) return found;
      rounds++;
      await look(nodes, edge);
      // Adult and unlisted ones never get an answer.
      for (const i of edge) if (!nodes.get(i)?.edges && nodes.has(i)) nodes.get(i)!.edges = [];
      if (!nodes.has(id)) return new Set<number>();
    }
  };

  let main = await reach([id]);
  // A side story belongs to its parent's series.
  for (let up = 0; up < 3; up++) {
    const parent = [...main].flatMap((i) => links(i, ['PARENT'])).find((i) => !main.has(i));
    if (!parent) break;
    main = await reach([parent]);
  }
  if (main.size < 2 || main.size >= MOST) return null;

  const beside = [...main].flatMap((i) => links(i, ['SIDE_STORY'])).filter((i) => !main.has(i));
  // Their own sequels only if they're already known; extras aren't worth another question.
  const extras = new Set(beside.flatMap((i) => [i, ...links(i, ALONG)]).filter((i) => !main.has(i)));
  if (!main.has(id)) extras.add(id);

  return [...new Set([...main, ...extras])]
    .flatMap((i) => nodes.get(i)?.media ?? [])
    .filter((m) => m.format !== 'MUSIC' && m.status !== 'CANCELLED' && m.coverImage?.extraLarge)
    .map((m): Part => ({ show: toShow(mapMedia(m)), main: main.has(m.id), date: dateOf(m.startDate) }))
    .sort((a, b) => (a.date ?? Infinity) - (b.date ?? Infinity) || a.show.id - b.show.id);
}
