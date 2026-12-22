import { useEffect, useMemo, useState } from 'react';
import type { Catalogue } from './catalogue';
import { named, REAL, Titles, type Hit } from './fuzzy';
import { fetchShows, searchEverything, type EntityHit, type Found, type Show } from './anilist';
import { useCatalogue } from './useCatalogue';

/**
 * Search as you type, in any language. ANNIE's own list of titles answers at once; AniList follows
 * with rarer titles, people and studios, and if it's too busy to, the first answer still stands.
 */

export interface Results {
  q: string;
  shows: Show[];
  characters: EntityHit[];
  staff: EntityHit[];
  studios: EntityHit[];
  /** The name that was found, for each show. */
  names: Map<number, string>;
  /** Nothing had that name, so these are the closest there are. */
  guessed: boolean;
}

type Answer = Found & {
  q: string;
  /** Titles that are only roughly called that. */
  close: Show[];
};

/** With fewer titles than this, ask for close ones too. */
const FEW = 4;
const MOST = 60;

interface KitsuResponse {
  data: { relationships: { mappings: { data: { id: string }[] } } }[];
  included?: { id: string; attributes: { externalSite: string; externalId: string } }[];
}

/** Kitsu's search forgives typos in titles ANNIE's own list doesn't have, and it knows each show's AniList id. */
async function closeTitles(q: string, signal: AbortSignal): Promise<Show[]> {
  const params = new URLSearchParams({
    'filter[text]': q,
    'page[limit]': '16',
    'fields[anime]': 'mappings',
    include: 'mappings',
  });
  const r = await fetch(`https://kitsu.io/api/edge/anime?${params}`, {
    headers: { Accept: 'application/vnd.api+json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
  });
  if (!r.ok) throw new Error(String(r.status));
  const { data, included = [] } = (await r.json()) as KitsuResponse;
  const anilist = new Map(
    included.filter((m) => m.attributes.externalSite === 'anilist/anime').map((m) => [m.id, Number(m.attributes.externalId)]),
  );
  const ids = data.flatMap((a) => a.relationships.mappings.data.map((m) => anilist.get(m.id)).filter(Boolean) as number[]);
  return fetchShows([...new Set(ids)], signal);
}

async function ask(q: string, known: number, signal: AbortSignal): Promise<Answer> {
  const r = await searchEverything(q, signal);
  const enough = known + r.shows.length >= FEW || q.length < 3;
  return { q, ...r, close: enough ? [] : await closeTitles(q, signal).catch(() => []) };
}

/** Finished searches, so going back to one is instant and free. */
const answers = new Map<string, Answer>();

function combine(q: string, catalogue: Catalogue | null, answer: Answer | null): Results | null {
  const current = answer?.q === q;
  const all: { show: Show; hit: Hit }[] = (catalogue?.titles.find(q) ?? [])
    .slice(0, MOST)
    .map((hit) => ({ hit, show: catalogue!.byId.get(hit.id)! }));

  if (answer) {
    const theirs = [...answer.shows, ...answer.close];
    const hits = new Map(new Titles(theirs.map(named)).find(q).map((h) => [h.id, h]));
    for (const show of theirs) {
      if (all.some((a) => a.show.id === show.id)) continue;
      const hit = hits.get(show.id);
      // While AniList is still looking, what it found for the letters before stays if it fits these too.
      if (hit && (current || hit.score >= REAL)) all.push({ show, hit });
      // AniList knows names it doesn't tell us about. Kitsu guesses.
      else if (current) all.push({ show, hit: { id: show.id, score: answer.shows.includes(show) ? REAL - 0.01 : 0, name: '' } });
    }
  }
  if (!current && all.length === 0) return null;

  // AniList's own finds count as real, even where the name is one it keeps to itself.
  const real = all.filter((a) => a.hit.score >= REAL - 0.01);
  const best = (real.length >= FEW ? real : all).sort((a, b) => b.hit.score - a.hit.score).slice(0, MOST);
  const people = (list: EntityHit[] = []) => {
    if (current) return list;
    const fits = new Set(new Titles(list.map((p) => ({ id: p.id, names: [p.name] }))).find(q).filter((h) => h.score >= REAL).map((h) => h.id));
    return list.filter((p) => fits.has(p.id));
  };
  return {
    q,
    shows: best.map((a) => a.show),
    characters: people(answer?.characters),
    staff: people(answer?.staff),
    studios: people(answer?.studios),
    names: new Map(best.map((a) => [a.show.id, a.hit.name])),
    guessed: best.length > 0 && real.length === 0,
  };
}

export function useSearch(q: string, wait = 450) {
  const catalogue = useCatalogue(!!q);
  const [answer, setAnswer] = useState<Answer | null>(answers.get(q) ?? null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!q) return setAnswer(null);
    const ready = answers.get(q);
    if (ready) return setAnswer(ready);
    // Moving on to other letters takes the question back.
    const stop = new AbortController();
    let id = setTimeout(() => {
      const known = catalogue?.titles.find(q).length ?? 0;
      ask(q, known, stop.signal).then(
        (r) => {
          answers.set(q, r);
          setAnswer(r);
          setFailed(null);
        },
        () => {
          if (stop.signal.aborted) return;
          setFailed(q);
          id = setTimeout(() => setAttempt((n) => n + 1), 12_000);
        },
      );
    }, wait);
    return () => {
      stop.abort();
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the catalogue arriving is no reason to ask AniList again
  }, [q, attempt, wait]);

  const results = useMemo(() => (q ? combine(q, catalogue, answer) : null), [q, catalogue, answer]);
  return {
    results,
    /** AniList didn't answer. It's asked again by itself. */
    failed: !!q && failed === q,
    /** Its part is still on the way. */
    waiting: !!q && answer?.q !== q,
  };
}
