'use client';

import { useEffect, useRef, useState } from 'react';
import type { ListMedia } from '@/lib/anilist';
import { ago, clock, dateIn, unixNow } from '@/lib/time';
import { tint } from '@/lib/tint';
import { useItems, type Item } from '@/lib/useItems';
import { useNow } from '@/lib/useNow';
import { usePrefs, useTitle, type Prefs } from '@/context/PrefsContext';
import { Cover } from './Cover';
import { Fold } from './Keep';
import { preload, useSheet } from './Sheet';

/** How many more are listed after the first. */
const AFTER = 3;
const DAY = 86_400;

interface Up {
  show: ListMedia;
  ep: number;
  at: number;
  planned: boolean;
}

/** What's still to come from the list, soonest first. An episode counts until it's over. */
function upNext(items: Item[], now: number): Up[] {
  return items
    .flatMap(({ entry, show }) =>
      show.next &&
      (entry.status === 'watching' || entry.status === 'planning') &&
      entry.progress < show.next.ep &&
      show.next.at + (show.duration ?? 24) * 60 > now
        ? [{ show, ...show.next, planned: entry.status === 'planning' }]
        : [],
    )
    .sort((a, b) => a.at - b.at);
}

const dayOf = (at: number, zone: Prefs['zone']) => dateIn(at, zone, { year: 'numeric', month: 'numeric', day: 'numeric' });
const hourOf = (at: number, zone: Prefs['zone']) => Number(dateIn(at, zone, { hour: '2-digit', hourCycle: 'h23' }));

/** When it airs, the way you'd say it. Shows after midnight belong to the evening before. */
function when(at: number, now: number, zone: Prefs['zone']): string {
  if (at <= now) return 'On now';
  const hour = hourOf(at, zone);
  const evening = hour < 5 ? dayOf(at - 6 * 3600, zone) : dayOf(at, zone);
  const today = hourOf(now, zone) < 5 ? dayOf(now - 6 * 3600, zone) : dayOf(now, zone);
  if (evening === today) return hour >= 17 || hour < 5 ? 'Tonight' : 'Today';
  if (dayOf(at, zone) === dayOf(now, zone)) return 'Today';
  if (dayOf(at, zone) === dayOf(now + DAY, zone)) return 'Tomorrow';
  return at - now < 6 * DAY
    ? dateIn(at, zone, { weekday: 'long' })
    : dateIn(at, zone, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** The next episode on your list, counted down to the second. */
export function Tonight() {
  const beat = useNow();
  const { items } = useItems();
  /** When the last countdown ran out, which is sooner than the next beat. */
  const [struck, setStruck] = useState(0);
  const now = beat === null ? null : Math.max(beat, struck);
  const up = now === null ? [] : upNext(items, now);
  return (
    <Fold show={up.length > 0}>
      <Next up={up} now={now ?? 0} onStrike={() => setStruck(unixNow())} />
    </Fold>
  );
}

function Next({ up: now_, now, onStrike }: { up: Up[]; now: number; onStrike: () => void }) {
  const { zone } = usePrefs();
  const title = useTitle();
  const { open } = useSheet();
  const card = useRef<HTMLDivElement>(null);
  // While it folds away there's nothing up any more; keep what was there.
  const kept = useRef(now_);
  if (now_.length) kept.current = now_;
  const [first, ...rest] = kept.current;
  const { show, ep, at, planned } = first;

  return (
    <section>
      <h2>
        {when(at, now, zone)}
        <small>{planned && ep === 1 ? 'the first episode of a show on your plan' : 'the next episode on your list'}</small>
      </h2>
      <div className={`tonight${rest.length ? '' : ' alone'}`}>
        <div
          ref={card}
          className="up"
          style={tint(show)}
          onPointerDown={() => preload(show.id)}
          onClick={(e) => {
            // The artwork is a link and opens by itself.
            if ((e.target as Element).closest('a')) return;
            open(show, card.current!.querySelector<HTMLElement>('.cover'), card.current);
          }}
        >
          <Cover show={show} within=".up" />
          <div>
            <b className="clamp">{title(show)}</b>
            <p>
              Ep {ep}, {clock(at, zone)}
              {zone === 'JST' && ' in Japan'}
            </p>
            {at > now ? (
              <Countdown key={at} to={at} onEnd={onStrike} />
            ) : (
              <p className="air">
                <i className="dot air" /> Started {ago(at, now)}
              </p>
            )}
          </div>
        </div>
        {rest.length > 0 && (
          <ol className="after">
            {rest.slice(0, AFTER).map((u) => (
              <li key={u.show.id} style={tint(u.show)}>
                <Cover show={u.show} />
                <div>
                  <b className="clamp">{title(u.show)}</b>
                  <small>
                    Ep {u.ep}, {when(u.at, now, zone).replace(/^T/, 't').replace(/^O/, 'o')} {u.at > now && clock(u.at, zone)}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

const two = (n: number) => String(n).padStart(2, '0');

function Countdown({ to, onEnd }: { to: number; onEnd: () => void }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil(to - unixNow())));
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const s = to - unixNow();
      setLeft(Math.max(0, Math.ceil(s)));
      if (s <= 0) return end.current();
      // On the second, not a second after the last one.
      id = setTimeout(tick, ((s % 1) || 1) * 1000 + 8);
    };
    tick();
    return () => clearTimeout(id);
  }, [to]);

  const days = Math.floor(left / DAY);
  const hours = Math.floor((left % DAY) / 3600);
  const minutes = Math.floor((left % 3600) / 60);
  const parts: [string, string][] = days
    ? [[String(days), days === 1 ? 'day' : 'days'], [two(hours), 'h'], [two(minutes), 'min']]
    : [[two(hours), 'h'], [two(minutes), 'min'], [two(left % 60), 's']];

  return (
    <div className="count" role="timer" aria-label={parts.map((p) => p.join(' ')).join(' ')}>
      {parts.map(([digits, unit]) => (
        <span key={unit} aria-hidden>
          {[...digits].map((d, i) => (
            // A digit that changes is a new one, so it rolls in.
            <i key={`${i}-${d}`}>{d}</i>
          ))}
          <small>{unit}</small>
        </span>
      ))}
    </div>
  );
}
