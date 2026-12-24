import type { Entries } from '@/context/ListContext';
import type { Catalogue, Title } from './catalogue';
import { pic } from './pic';

/** Where a surprise comes from. */
export type From = 'any' | 'taste' | 'plan';

const WATCHABLE = new Set(['TV', 'TV_SHORT', 'MOVIE', 'ONA', 'OVA']);
/** A taste drawn from fewer shows than this says nothing. */
const ENOUGH = 5;

const isOut = (t: Title) => t.status === 'FINISHED' || t.status === 'RELEASING';

export interface Hat {
  titles: Title[];
  /** How likely each is, compared with the others. */
  weight: (t: Title) => number;
  /** What of yours a title fits. */
  why: (t: Title) => string[];
}

/** What there is to draw from. A hat is missing when there's nothing to put in it. */
export function fillHats({ list, byId }: Catalogue, entries: Entries): Partial<Record<From, Hat>> {
  const mine = Object.entries(entries).flatMap(([id, e]) => {
    const title = byId.get(Number(id));
    return title ? [{ title, status: e.status }] : [];
  });
  // Something new to you, from its beginning.
  const fresh = list.filter((t) => t.first && isOut(t) && WATCHABLE.has(t.format ?? '') && !entries[t.id]);
  const plan = mine.filter((m) => m.status === 'planning' && isOut(m.title)).map((m) => m.title);

  const liked = mine.filter((m) => m.status !== 'planning' && m.status !== 'dropped');
  const share = new Map<string, number>();
  for (const { title } of liked) for (const g of title.genres) share.set(g, (share.get(g) ?? 0) + 1 / liked.length);
  const top = [...share].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g]) => g);
  const fits = (t: Title) => t.genres.filter((g) => top.includes(g));

  return {
    any: { titles: fresh, weight: () => 1, why: () => [] },
    ...(liked.length >= ENOUGH && {
      taste: {
        titles: fresh.filter((t) => fits(t).length > 1),
        weight: (t: Title) => t.genres.reduce((n, g) => n + (share.get(g) ?? 0), 0) ** 2,
        why: fits,
      },
    }),
    ...(plan.length > 1 && { plan: { titles: plan, weight: () => 1, why: () => [] } }),
  };
}

/** One from the hat, but not one that's been out already, until they all have. */
export function draw(hat: Hat, had: Set<number>): Title | null {
  let left = hat.titles.filter((t) => !had.has(t.id));
  if (left.length === 0) {
    had.clear();
    left = hat.titles;
  }
  let at = Math.random() * left.reduce((n, t) => n + hat.weight(t), 0);
  return left.find((t) => (at -= hat.weight(t)) <= 0) ?? left[left.length - 1] ?? null;
}

/* ---- a spin, with its pictures ---- */

/** Covers that fly past before it lands. */
const PASSING = 9;
/** New ones fetched for each spin after the first; the rest have been past before. */
const FRESH = 4;
/** How long to wait for those once the one it lands on is here. */
const PATIENCE = 1500;

export const small = (t: Title) => pic(t.cover, 256);

export interface Spin {
  next: Title;
  ready: Promise<unknown>;
  /** What flies past. Only covers whose picture is here, so nothing blank does. */
  passing: () => Title[];
}

const had = new Set<number>();
const dealt = new Map<From, Spin>();
/** Whose picture is here already. */
const here = new Set<Title>();

function load(src: string, first = false) {
  const img = new Image();
  if (first) img.setAttribute('fetchpriority', 'high');
  img.src = src;
  return img.decode().then(
    () => true,
    () => false,
  );
}

const some = (from: Title[], n: number) =>
  Array.from({ length: Math.min(n, from.length) }, () => from[Math.floor(Math.random() * from.length)]);

/** Gets the next spin ready, so that it can start the moment it's asked for. */
export function deal(from: From, hat: Hat | undefined): Spin | null {
  if (!hat) return null;
  const old = dealt.get(from);
  // It may have landed on your list since.
  if (old && hat.titles.includes(old.next)) return old;
  const next = draw(hat, had);
  if (!next) return null;
  had.add(next.id);

  // The one it lands on goes first: small, then sharp once nothing else is waiting.
  const landing = load(small(next), true);
  const enough = new Promise<void>((done) => {
    const check = () => here.size >= PASSING && done();
    check();
    const fresh = some(hat.titles, Math.max(FRESH, PASSING + FRESH - here.size));
    Promise.all(
      fresh.map(async (t) => {
        if (await load(small(t))) here.add(t);
        check();
      }),
    ).then(() => done());
  });
  const ready = landing.then(() => Promise.race([enough, new Promise((late) => setTimeout(late, PATIENCE))]));
  ready.then(() => load(pic(next.cover)));

  const passing = () => {
    const mix = [...here].filter((t) => t !== next).sort(() => Math.random() - 0.5);
    const own = new Set(hat.titles);
    return mix.sort((a, b) => +own.has(b) - +own.has(a)).slice(0, PASSING);
  };
  const spin = { next, ready, passing };
  dealt.set(from, spin);
  return spin;
}

/** The spin that was made ready, or a new one. */
export function take(from: From, hat: Hat | undefined): Spin | null {
  const spin = deal(from, hat);
  dealt.delete(from);
  return spin;
}
