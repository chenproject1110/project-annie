'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { Show } from '@/lib/anilist';
import { clamp } from '@/lib/motion';
import { pic } from '@/lib/pic';
import { SEASONS } from '@/lib/seasons';
import { tint } from '@/lib/tint';
import { useFold } from '@/lib/useFold';
import { useHover } from '@/lib/useHover';
import { useItems, watched, type Item } from '@/lib/useItems';
import { useNow } from '@/lib/useNow';
import { useRows } from '@/lib/useRows';
import type { Status } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { BackLink } from './BackLink';
import { Blank } from './Blank';
import { WithAnnie } from './Friend';
import { Keep } from './Keep';
import { Menu } from './Menu';
import { Shelf } from './Shelf';
import { preload, useSheet } from './Sheet';
import { ShowArt } from './ShowArt';
import { Tally, Taste } from './Stats';
import { STATUS } from './status';
import { YearPoster } from './YearPoster';

/** Fewer shows than this isn't a year worth looking back on. */
const ENOUGH = 3;

const seen = (i: Item) => i.entry.status !== 'planning' && (watched(i) > 0 || i.entry.status !== 'watching');

/** The shows you've seen something of, by the year they came out. AniList keeps no diary of when you watched. */
function byYear(items: Item[]) {
  const years = new Map<number, Item[]>();
  for (const i of items) {
    if (!i.show.year || !seen(i)) continue;
    const list = years.get(i.show.year);
    if (list) list.push(i);
    else years.set(i.show.year, [i]);
  }
  return new Map([...years].sort(([a], [b]) => b - a));
}

/** Favourites first, then what you got furthest in. */
const closest = (a: Item, b: Item) =>
  Number(b.entry.favourite) - Number(a.entry.favourite) ||
  Number(b.entry.status === 'completed') - Number(a.entry.status === 'completed') ||
  watched(b) - watched(a);

/** The way in, beside your numbers in the library. Only there when there's a year to show. */
export function YearLink({ items }: { items: Item[] }) {
  const year = useMemo(() => [...byYear(items)].find(([, list]) => list.length >= ENOUGH), [items]);
  if (!year) return null;
  const [y, list] = year;
  return (
    <Link href="/year" className="year-link">
      <span className="fan" aria-hidden>
        {[...list].sort(closest).slice(0, 3).map(({ id, show }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={id} src={pic(show.cover, 256)} alt="" draggable={false} />
        ))}
      </span>
      Your {y} in anime
      <ChevronRight size={20} aria-hidden />
    </Link>
  );
}

export function YearView() {
  const now = useNow();
  const { items, loading, failed, retry } = useItems();
  const years = useMemo(() => byYear(items), [items]);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    const y = Number(new URLSearchParams(location.search).get('y'));
    if (y) setPicked(y);
  }, []);

  const options = [...years.keys()].map((y) => ({ id: y, label: String(y) }));
  const best = [...years].find(([, list]) => list.length >= ENOUGH)?.[0] ?? options[0]?.id;
  const year = picked && years.has(picked) ? picked : best;
  const list = year ? years.get(year)! : [];

  const pick = (y: number) => {
    setPicked(y);
    history.replaceState(null, '', `/year?y=${y}`);
  };

  return (
    <main className="page enter overflow-x-clip">
      <BackLink />
      <Keep className="blend">
        {loading || now === null ? (
          <div key="wait">
            <Blank count={12} />
          </div>
        ) : year ? (
          <div key="year">
            <header className="lib-head">
              <div>
                <h1 className="title">Your {year}</h1>
                <Sums list={list} year={year} />
              </div>
              <div className="year-side">
                <Tally items={list} />
                {options.length > 1 && (
                  <Menu label="Year" value={year} options={options} columns={options.length > 6 ? 3 : 1} onPick={pick} />
                )}
                <YearPoster year={year} items={[...list].sort(closest)} />
              </div>
            </header>
            <Keep className="blend">
              <div key={year}>
                <Seasons list={list} />
                <Rest year={year} list={list} items={items} />
              </div>
            </Keep>
          </div>
        ) : (
          <div key="none">
            <h1 className="title">Your year in anime</h1>
            <WithAnnie mood={failed ? 'lost' : 'asleep'} size={150}>
              <p className="hint">
                {failed
                  ? 'AniList didn’t answer, so the shows on your list have no dates yet.'
                  : 'Once you’ve watched a few shows, this is where you look back on them, season by season.'}
              </p>
              {failed ? (
                <button type="button" className="btn soft mt-6" onClick={retry}>
                  Try again
                </button>
              ) : (
                <Link href="/" className="btn mt-6">
                  See what’s on
                </Link>
              )}
            </WithAnnie>
          </div>
        )}
      </Keep>
    </main>
  );
}

const SAID: Partial<Record<Status, string>> = {
  completed: 'finished',
  watching: 'still going',
  paused: 'paused',
  dropped: 'dropped',
};

function Sums({ list, year }: { list: Item[]; year: number }) {
  const said = Object.entries(SAID).flatMap(([status, label]) => {
    const n = list.filter((i) => i.entry.status === status).length;
    return n ? [`${n} ${label}`] : [];
  });
  return (
    <p className="mt-2 text-[color:var(--mute)]">
      What you saw of {year}’s anime: {said.join(', ')}.
    </p>
  );
}

/* ---- four seasons ---- */

const shape = (w: number, h: number) => {
  const v = innerWidth < 720;
  return v ? { v, gap: 6, n: 56, aw: w * 0.4 } : { v, gap: 10, n: clamp(w * 0.08, 76, 124), aw: h * 0.72 };
};

function Seasons({ list }: { list: Item[] }) {
  const root = useRef<HTMLDivElement>(null);
  const parts = useMemo(
    () => SEASONS.map((s) => ({ ...s, list: list.filter((i) => i.show.season === s.id).sort(closest) })),
    [list],
  );
  const start = Math.max(0, parts.findIndex((p) => p.list.length > 0));
  const fold = useFold(root, { name: 'year', count: 4, ready: true, start, shape });
  useHover(root, fold);
  return (
    <div ref={root} className="folds seasons">
      {parts.map((p, i) => (
        <SeasonLeaf key={p.id} label={p.label} list={p.list} onOpen={() => fold.go(i)} />
      ))}
    </div>
  );
}

interface SeasonLeafProps {
  label: string;
  list: Item[];
  onOpen: () => void;
}

function SeasonLeaf({ label, list, onOpen }: SeasonLeafProps) {
  const title = useTitle();
  const { open } = useSheet();
  const art = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const cur = list.find((i) => i.id === picked) ?? list[0];
  const eps = list.reduce((n, i) => n + watched(i), 0);
  const openShow = (show: Show) => {
    setPicked(show.id);
    open(show, art.current, art.current!.closest<HTMLElement>('.leaf'));
  };
  const row = useRows({ current: cur?.id, pick: setPicked, open: openShow, warm: preload });
  const count = `${list.length} ${list.length === 1 ? 'show' : 'shows'}`;

  return (
    <section
      className="leaf"
      aria-label={label}
      style={cur && tint(cur.show)}
      // Folded, everything inside is inert, so a tap anywhere on the strip lands here.
      onClick={(e) => e.target === e.currentTarget && onOpen()}
    >
      <div ref={art} className="art" data-show={cur?.id} onClick={() => cur && openShow(cur.show)}>
        {cur && <ShowArt show={cur.show} />}
      </div>
      <div className="pane">
        <header>
          <h2>{label}</h2>
          <p>{list.length > 0 ? `${count}, ${eps} ${eps === 1 ? 'episode' : 'episodes'}` : 'Nothing you’ve seen'}</p>
        </header>
        <ol className="eps">
          {list.map((i) => {
            const total = i.entry.total ?? i.show.episodes;
            const S = STATUS[i.entry.status];
            return (
              <li key={i.id}>
                <button
                  type="button"
                  className={`ep${i === cur ? ' sel' : ''}`}
                  style={tint(i.show)}
                  {...row(i.show)}
                >
                  <S.icon size={20} aria-hidden />
                  <div>
                    <b>{title(i.show)}</b>
                    <small>
                      {[
                        S.label,
                        watched(i) > 0 && `${watched(i)}${total && total !== watched(i) ? ` of ${total}` : ''} ${watched(i) === 1 ? 'episode' : 'episodes'}`,
                        i.entry.favourite && 'a favourite',
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </small>
                  </div>
                  <ChevronRight className="more-in" aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <button type="button" className="spine" aria-label={`${label}, ${count}`} onClick={onOpen}>
        <b>{label}</b>
        <span>{list.length}</span>
        <small>{list.length === 1 ? 'show' : 'shows'}</small>
      </button>
    </section>
  );
}

/* ---- the rest of it ---- */

function Rest({ year, list, items }: { year: number; list: Item[]; items: Item[] }) {
  const shows = (of: Item[]) => of.map((i) => i.show);
  const loved = list.filter((i) => i.entry.favourite);
  const open = list.filter(
    ({ entry, show }) => (entry.status === 'watching' || entry.status === 'paused') && show.status === 'FINISHED',
  );
  const planned = items.filter(
    (i) => i.show.year === year && i.entry.status === 'planning' && i.show.status !== 'NOT_YET_RELEASED',
  );
  return (
    <>
      {loved.length > 0 && <Shelf title={`Your favourites of ${year}`} shows={shows(loved)} />}
      <Taste items={list} past />
      {open.length > 0 && <Shelf title="Left to finish" shows={shows(open)} />}
      {planned.length > 0 && <Shelf title={`Still on your plan from ${year}`} shows={shows(planned)} />}
    </>
  );
}
