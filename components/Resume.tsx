'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import type { ListMedia } from '@/lib/anilist';
import { ago } from '@/lib/time';
import { tint } from '@/lib/tint';
import type { Item } from '@/lib/useItems';
import { useTrack } from '@/lib/useTrack';
import { useTitle } from '@/context/PrefsContext';
import { Cover } from './Cover';
import { Keep } from './Keep';

function airedOf(show: ListMedia, now: number): number | null {
  if (show.next) return show.next.at > now ? show.next.ep - 1 : show.next.ep;
  if (show.status === 'NOT_YET_RELEASED') return 0;
  return show.status === 'FINISHED' ? (show.episodes ?? null) : null;
}

interface ResumeProps {
  items: Item[];
  now: number;
  /** How many to show before asking. */
  most: number;
  /** Where the rest are. Without it, they open right here. */
  link?: string;
}

/** What you're watching, with the next episode one tap away. */
export function Resume({ items, now, most, link }: ResumeProps) {
  const { mark } = useTrack();
  const title = useTitle();
  const [all, setAll] = useState(false);

  const rows = items
    .filter(({ entry }) => entry.status === 'watching')
    .map((item) => {
      const aired = airedOf(item.show, now);
      return { ...item, aired, left: aired === null ? null : Math.max(0, aired - item.entry.progress) };
    })
    // Shows with something to watch come before the ones you're waiting on.
    .sort((a, b) => Number(a.left === 0) - Number(b.left === 0));
  if (rows.length === 0) return null;

  return (
    <section>
      <h2>
        Pick up where you left off
        {link && rows.length > most && (
          <small>
            <Link href={link} className="link">
              See all {rows.length}
            </Link>
          </small>
        )}
      </h2>
      <Keep className="conts">
        {(all ? rows : rows.slice(0, most)).map(({ id, entry, show, left }) => {
          const total = entry.total ?? show.episodes;
          const next = entry.progress + 1;
          const at = show.next && show.next.at > now ? show.next : null;
          return (
            <div key={id} className="cont" style={tint(show)}>
              <Cover show={show} within=".cont" />
              <div>
                <b className="clamp">{title(show)}</b>
                <small>
                  {left === 0
                    ? at
                      ? `Up to date. Ep ${at.ep} ${ago(at.at, now)}`
                      : 'Up to date'
                    : `Next is Ep ${next}${left && left > 1 ? `, ${left} to watch` : ''}`}
                </small>
                {total ? (
                  <div className="bar">
                    <i style={{ transform: `scaleX(${Math.min(1, entry.progress / total)})` }} />
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="round"
                disabled={left === 0}
                aria-label={`Mark episode ${next} of ${title(show)} as watched`}
                onClick={() => mark({ ...show, episodes: total ?? null }, next)}
              >
                <Check />
              </button>
            </div>
          );
        })}
      </Keep>
      {!all && rows.length > most && !link && (
        <button type="button" className="more mt-3" onClick={() => setAll(true)}>
          Show all {rows.length} you’re watching
        </button>
      )}
    </section>
  );
}
