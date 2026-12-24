'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Plus } from 'lucide-react';
import type { Airing, Week } from '@/lib/week';
import type { Show } from '@/lib/anilist';
import { arrival } from '@/lib/arrival';
import { clamp } from '@/lib/motion';
import { useSettled } from '@/lib/settled';
import { ago, clock, dateIn, weekBounds } from '@/lib/time';
import { tint } from '@/lib/tint';
import { useFold } from '@/lib/useFold';
import { useHover } from '@/lib/useHover';
import { useNow } from '@/lib/useNow';
import { useRows } from '@/lib/useRows';
import { useTrack } from '@/lib/useTrack';
import { useWalk } from '@/lib/useWalk';
import { usePrefs, useTitle } from '@/context/PrefsContext';
import { useList } from '@/context/ListContext';
import { Keep } from './Keep';
import { Friend } from './Friend';
import { Seg } from './Seg';
import { preload, useSheet } from './Sheet';
import { ShowArt } from './ShowArt';

/** Most slots are half an hour long. */
const SLOT = 24 * 60;
const onNow = (a: Airing, now: number) => a.at <= now && now < a.at + SLOT;
const SCOPE = 'annie_week_scope';
type Scope = 'all' | 'mine';

/** Bring the highlighted show into view without moving the page. */
function centre(list: HTMLElement | null | undefined, smooth = false) {
  const row = list?.querySelector<HTMLElement>('.sel');
  if (!list || !row) return;
  const top = row.offsetTop - list.offsetTop - list.clientHeight * 0.4;
  list.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
}

/** The show last looked at on each day, for coming back to the page. */
const left = new Map<number, number>();

const SCOPES = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'My list' },
] as const;

/** On a phone, or a window that would leave no room for the titles. The same words are in globals.css. */
const STACKED = '(max-width: 719px), (max-width: 999px) and (min-height: 760px)';
const shape = (w: number, h: number) => {
  const v = matchMedia(STACKED).matches;
  return v
    ? { v, gap: 6, n: clamp(h * 0.074, 44, 56), aw: w * 0.4 }
    : { v, gap: 10, n: clamp(w * 0.066, 68, 116), aw: h * 0.72 };
};

/** Seven days on one spring: the one in focus is wide, the rest fold down to spines. */
export function WeekView({ initial }: { initial: Week | null }) {
  const now = useNow();
  const { zone } = usePrefs();
  const { entries, ready } = useList();
  const [scope, setScope] = useState<Scope>('all');
  const [fetched, setFetched] = useState<Week | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (localStorage.getItem(SCOPE) === 'mine') setScope('mine');
  }, []);

  /* ---- which seven days, and what's on them ---- */

  const monday = now === null ? null : weekBounds(zone, now)[0];
  const bounds = useMemo(() => (monday === null ? null : weekBounds(zone, monday + 1)), [monday, zone]);
  const covers = (w: Week | null) => !!w && !!bounds && w.from <= bounds[0] && w.to >= bounds[7];
  const week = covers(initial) ? initial : covers(fetched) ? fetched : null;
  const missing = !!bounds && !week;

  // Far from Japan the week can turn over on a different day than the one the server sent.
  useEffect(() => {
    if (!missing || !bounds) return;
    let gone = false;
    setFailed(false);
    fetch(`/api/week?from=${bounds[0]}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((w: Week) => !gone && setFetched({ ...w, to: Math.max(w.to, bounds[7]) }))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [missing, bounds, attempt]);

  const days = useMemo(() => {
    if (!week || !bounds) return null;
    return bounds.slice(0, 7).map((from, i) =>
      week.list.filter((a) => a.at >= from && a.at < bounds[i + 1] && (scope === 'all' || entries[a.show.id])),
    );
  }, [week, bounds, scope, entries]);

  const today = bounds && now !== null ? bounds.findIndex((b, i) => now >= b && now < (bounds[i + 1] ?? 0)) : -1;

  /* ---- layout ---- */

  const root = useRef<HTMLDivElement>(null);
  const shown = !!days;
  const fold = useFold(root, { name: 'week', count: 7, ready: shown, start: Math.max(0, today), shape });
  const { focus, go } = fold;
  useHover(root, fold);

  useLayoutEffect(() => {
    if (shown) for (const list of root.current!.querySelectorAll<HTMLElement>('.eps')) centre(list);
  }, [shown]);

  /* ---- moving through the week ---- */

  const { isOpen } = useSheet();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step || isOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
      // Only while the week is what you're looking at.
      if ((root.current?.getBoundingClientRect().bottom ?? 0) < innerHeight * 0.4) return;
      if ((e.target as Element).closest('input, textarea, [role="listbox"], .ranks')) return;
      e.preventDefault();
      go(Math.round(focus.t.f) + step);
    };
    const home = () => go(Math.max(0, today));
    addEventListener('keydown', onKey);
    addEventListener('annie:home', home); // tapping Home in the dock while already here
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('annie:home', home);
    };
  }, [focus, go, isOpen, today]);

  const pickScope = useCallback((s: Scope) => {
    setScope(s);
    localStorage.setItem(SCOPE, s);
  }, []);
  const showAll = useCallback(() => pickScope('all'), [pickScope]);

  const range = bounds && rangeText(bounds, zone);

  return (
    <section className="week-page" aria-label="This week">
      <div className="week-bar">
        <p className="range">{range}</p>
        <Seg label="Which shows" value={scope} options={SCOPES} onPick={pickScope} />
      </div>
      <div ref={root} className="folds week">
        {days && bounds ? (
          days.map((list, i) => (
            <Day
              key={i} // the layout holds on to these seven elements
              index={i}
              from={bounds[i]}
              list={list}
              now={now!}
              today={i === today}
              mine={scope === 'mine'}
              ready={ready}
              onFocusDay={go}
              onShowAll={showAll}
            />
          ))
        ) : null}
      </div>
      <Keep>
        {!shown && (
          <div key="wait" className="week-wait" aria-busy={!failed}>
            {failed ? (
              <p>
                AniList didn’t answer, so there’s no schedule to show yet.
                <br />
                <button type="button" className="more" onClick={() => setAttempt((n) => n + 1)}>
                  Try again
                </button>
              </p>
            ) : (
              Array.from({ length: 7 }, (_, i) => <i key={i} className={i === 3 ? 'open' : ''} />)
            )}
          </div>
        )}
      </Keep>
    </section>
  );
}

function rangeText(bounds: number[], zone: 'LOCAL' | 'JST') {
  const month = (at: number) => dateIn(at, zone, { month: 'long' });
  const [a, b] = [bounds[0], bounds[6]];
  const day = (at: number) => dateIn(at, zone, { day: 'numeric' });
  return `${day(a)}${month(a) === month(b) ? '' : ` ${month(a)}`} to ${day(b)} ${month(b)}`;
}

/* ------------------------------------------------------------------ */

interface DayProps {
  index: number;
  from: number;
  list: Airing[];
  now: number;
  today: boolean;
  mine: boolean;
  ready: boolean;
  onFocusDay: (i: number) => void;
  onShowAll: () => void;
}

const Day = memo(function Day({ index, from, list, now, today, mine, ready, onFocusDay, onShowAll }: DayProps) {
  const { zone } = usePrefs();
  const { entries } = useList();
  const title = useTitle();
  const { open, isOpen } = useSheet();
  const art = useRef<HTMLDivElement>(null);
  const settled = useSettled();
  const [picked, setPicked] = useState(() => (arrival.back ? left.get(index) : null) ?? null);
  useEffect(() => {
    if (picked) left.set(index, picked);
    else left.delete(index);
  }, [index, picked]);

  // What's on right now, yours first, then whatever most people are watching. With nothing on, the
  // day goes from its first show to its last, and round again.
  const turns = useMemo(() => {
    const live = list
      .filter((a) => onNow(a, now))
      .sort((a, b) => Number(!!entries[b.show.id]) - Number(!!entries[a.show.id]) || b.popularity - a.popularity);
    return [...new Map((live.length ? live : list).map((a) => [a.show.id, a])).values()];
  }, [list, entries, now]);
  const cur = list.find((a) => a.show.id === picked) ?? turns[0];

  const eps = useRef<HTMLOListElement>(null);
  /** The list follows when the day moves on by itself, not when you point at something. */
  const follow = useRef<'smooth' | 'jump' | null>(null);
  const curId = cur?.show.id;
  useEffect(() => {
    if (follow.current) centre(eps.current, follow.current === 'smooth');
    follow.current = null;
  }, [curId]);
  const chosen = useWalk({
    art,
    shows: useMemo(() => turns.map((a) => a.show), [turns]),
    current: curId,
    covered: isOpen,
    step: (show) => {
      follow.current = 'smooth';
      setPicked(show.id);
    },
    reset: () => {
      if (picked === null) return;
      follow.current = 'jump';
      setPicked(null);
    },
  });

  const long = dateIn(from, zone, { weekday: 'long' });
  const count = list.reduce((n, a) => n + a.ep - a.first + 1, 0);
  const pick = (id: number) => {
    chosen();
    setPicked(id);
  };
  const openShow = (show: Show) => {
    pick(show.id);
    open(show, art.current, art.current!.closest<HTMLElement>('.day'));
  };
  const row = useRows({ current: curId, pick, open: openShow, warm: preload });
  const nowAt = today ? list.findIndex((a) => a.at > now) : -1;
  const nowLine = (
    <li key="now" className="now">
      Now, {clock(now, zone)}
    </li>
  );

  return (
    <section
      className={`leaf day${today ? ' today' : ''}`}
      aria-label={long}
      style={cur && tint(cur.show)}
      // Folded, everything inside is inert, so a tap anywhere on the strip lands here.
      onClick={(e) => e.target === e.currentTarget && onFocusDay(index)}
    >
      <div ref={art} className="art" data-show={cur?.show.id} onClick={() => cur && openShow(cur.show)}>
        {cur && (today || settled) && <ShowArt show={cur.show} first={today} />}
        <div className={`art-ui${cur ? '' : ' bare'}`}>
          {cur ? (
            <ArtAction airing={cur} now={now} name={title(cur.show)} />
          ) : (
            // Nothing on, so Annie has the place of the picture.
            <Friend mood={mine && !ready ? 'looking' : 'asleep'} size={190} />
          )}
        </div>
      </div>

      <div className="pane">
        <header>
          <h2>{long}</h2>
          <p>
            {dateIn(from, zone, { day: 'numeric', month: 'long' })}
            {today && ', today'}
          </p>
        </header>
        {list.length > 0 ? (
          // Scrolling through it is looking at it, too.
          <ol ref={eps} className="eps" onPointerDown={chosen} onWheel={chosen}>
            {list.flatMap((a, i) => {
              const line = (
                <li key={`${a.show.id}-${a.ep}`}>
                  <button
                    type="button"
                    className={`ep${a.at > now ? ' wait' : ''}${a === cur ? ' sel' : ''}`}
                    style={tint(a.show)}
                    {...row(a.show)}
                  >
                    <time dateTime={new Date(a.at * 1000).toISOString()}>{clock(a.at, zone)}</time>
                    <div>
                      <b>{title(a.show)}</b>
                      <small>
                        <RowStatus airing={a} now={now} />
                      </small>
                    </div>
                    <ChevronRight className="more-in" aria-hidden />
                  </button>
                </li>
              );
              return i === nowAt ? [nowLine, line] : [line];
            })}
            {today && nowAt < 0 && nowLine}
          </ol>
        ) : (
          <div className="none">
            <p>
              {mine
                ? ready
                  ? `Nothing on your list airs on ${long}.`
                  : 'Loading your list.'
                : 'AniList has no episodes listed for this day.'}
            </p>
            {mine && ready && (
              <button type="button" className="btn soft" onClick={onShowAll}>
                Show everything
              </button>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        className="spine"
        aria-label={`${long}, ${count} ${count === 1 ? 'episode' : 'episodes'}`}
        onClick={() => onFocusDay(index)}
      >
        <b>{long.slice(0, 3)}</b>
        <span>{dateIn(from, zone, { day: 'numeric' })}</span>
        <small>
          {count} {count === 1 ? 'ep' : 'eps'}
        </small>
      </button>
    </section>
  );
});

const numbers = (a: Airing) => (a.first < a.ep ? `Eps ${a.first} to ${a.ep}` : `Ep ${a.ep}`);

function RowStatus({ airing: a, now }: { airing: Airing; now: number }) {
  const entry = useList().entries[a.show.id];
  if (entry && entry.progress >= a.ep) {
    return (
      <>
        <Check aria-hidden />
        {numbers(a)}, watched
      </>
    );
  }
  const live = onNow(a, now);
  return (
    <>
      {(live || entry) && <i className={`dot${live ? ' air' : ''}`} />}
      {numbers(a)}, {live ? 'on now' : ago(a.at, now)}
      {entry && <span className="vh">, on your list</span>}
    </>
  );
}

function ArtAction({ airing, now, name }: { airing: Airing; now: number; name: string }) {
  const { entries, mark, setStatus } = useTrack();
  const { show } = airing;
  const entry = entries[show.id];
  const out = airing.at <= now ? airing.ep : airing.first - 1;
  const next = (entry?.progress ?? 0) + 1;

  return (
    <>
      <b>{name}</b>
      <Keep className="swap">
        {!entry ? (
          <button
            key="add"
            type="button"
            className="btn lit"
            aria-label={`Add ${name} to your list`}
            onClick={(e) => {
              e.stopPropagation();
              setStatus(show, 'watching');
            }}
          >
            <Plus aria-hidden />
            <span>
              Add<span className="verb"> to my list</span>
            </span>
          </button>
        ) : next <= out ? (
          <button
            key="watched"
            type="button"
            className="btn lit"
            aria-label={`Mark episode ${next} of ${name} as watched`}
            onClick={(e) => {
              e.stopPropagation();
              mark(show, next);
            }}
          >
            <Check aria-hidden />
            <span>
              <span className="verb">Watched </span>Ep {next}
            </span>
          </button>
        ) : null}
      </Keep>
    </>
  );
}
