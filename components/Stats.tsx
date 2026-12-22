'use client';

import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { watched, type Item } from '@/lib/useItems';

/** Shows, episodes and hours. */
export function sumsOf(items: Item[]): [number, string][] {
  const eps = items.reduce((n, i) => n + watched(i), 0);
  const hours = Math.round(items.reduce((n, i) => n + watched(i) * (i.show.duration ?? 24), 0) / 60);
  return [
    [items.length, items.length === 1 ? 'show' : 'shows'],
    [eps, eps === 1 ? 'episode' : 'episodes'],
    [hours, hours === 1 ? 'hour' : 'hours'],
  ];
}

/** What shows up most, with how often. Something you've seen once isn't something you go for. */
export function topOf(items: Item[], of: (i: Item) => (string | null | undefined)[]): [string, number][] {
  const n = new Map<string, number>();
  for (const i of items) for (const k of of(i)) if (k) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].filter(([, times]) => times > 1).sort((a, b) => b[1] - a[1]).slice(0, 6);
}

export function Tally({ items }: { items: Item[] }) {
  return (
    <div className="tally">
      {sumsOf(items).map(([n, label]) => (
        <p key={label}>
          <b>{n.toLocaleString('en')}</b>
          <span>{label}</span>
        </p>
      ))}
    </div>
  );
}

/** Which genres and studios show up most. */
export function Taste({ items, past = false }: { items: Item[]; past?: boolean }) {
  const { genres, studios } = useMemo(
    () => ({ genres: topOf(items, (i) => i.show.genres), studios: topOf(items, (i) => [i.show.studio]) }),
    [items],
  );

  // A "favourite genre" drawn from two shows says nothing.
  if (items.length < 5) return null;
  const idOf = (name: string) => items.find((i) => i.show.studio === name)?.show.studioId;

  const go = past ? 'went' : 'go';

  return (
    <div className="two">
      {genres.length > 1 && (
        <section>
          <h2>Genres you {go} for</h2>
          <Tops rows={genres} />
        </section>
      )}
      {studios.length > 1 && (
        <section>
          <h2>Studios you {go} for</h2>
          <Tops
            rows={studios}
            label={(name) => (
              <Link href={`/studio/${idOf(name)}`} className="link">
                {name}
              </Link>
            )}
          />
        </section>
      )}
    </div>
  );
}

function Tops({ rows, label }: { rows: [string, number][]; label?: (name: string) => ReactNode }) {
  const most = rows[0]?.[1] ?? 1;
  return (
    <ol className="tops">
      {rows.map(([name, n]) => (
        <li key={name}>
          <b className="font-semibold">{label ? label(name) : name}</b>
          <div className="bar">
            <i style={{ transform: `scaleX(${n / most})` }} />
          </div>
          <span>
            {n} {n === 1 ? 'show' : 'shows'}
          </span>
        </li>
      ))}
    </ol>
  );
}
