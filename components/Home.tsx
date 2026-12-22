'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Bookmark } from 'lucide-react';
import { fetchHomeLists, type Coming, type HomeLists } from '@/lib/home';
import type { Week } from '@/lib/week';
import { ago, clock, dateIn } from '@/lib/time';
import { useItems } from '@/lib/useItems';
import { useNow } from '@/lib/useNow';
import { useTrack } from '@/lib/useTrack';
import { usePrefs, useTitle } from '@/context/PrefsContext';
import { Tile } from './Cover';
import { Fold, Keep } from './Keep';
import { Rail } from './Rail';
import { Ranks } from './Ranks';
import { Resume } from './Resume';
import { Seg } from './Seg';
import { Tonight } from './Tonight';
import { WeekView } from './Week';

/** The week first, then what's next on your list, where you left off, the best of now, and what's next. */
export function Home({ week, lists: given }: { week: Week | null; lists: HomeLists | null }) {
  const [late, setLate] = useState<HomeLists | null>(null);
  const lists = given ?? late;
  useEffect(() => {
    // The server couldn't get them, so ask from here.
    if (!given) fetchHomeLists().then(setLate, () => {});
  }, [given]);

  return (
    <main className="home">
      <h1 className="vh">Home</h1>
      <WeekView initial={week} />
      <div className="page">
        <Tonight />
        <Continue />
        {lists && (
          <>
            <Section title={`Top anime of ${lists.season.label}`} link={lists.season.href}>
              <Ranks name="season" shows={lists.season.shows} />
            </Section>
            <Section title={`Top anime of ${lists.year.label}`}>
              <Ranks name="year" shows={lists.year.shows} />
            </Section>
            <ComingUp {...lists} />
          </>
        )}
      </div>
    </main>
  );
}

interface SectionProps {
  title: string;
  link?: string;
  children: ReactNode;
}

function Section({ title, link, children }: SectionProps) {
  return (
    <section>
      <h2>
        {title}
        {link && (
          <small>
            <Link href={link} className="link">
              See all
            </Link>
          </small>
        )}
      </h2>
      {children}
    </section>
  );
}

/** Next season's shows, and the films on their way to the cinema. */
function ComingUp({ coming, movies }: HomeLists) {
  const [what, setWhat] = useState<'season' | 'movies'>('season');
  const options = [
    ...(coming.shows.length ? [{ id: 'season' as const, label: coming.label }] : []),
    ...(movies.length ? [{ id: 'movies' as const, label: 'Movies' }] : []),
  ];
  if (options.length === 0) return null;
  const on = options.some((o) => o.id === what) ? what : options[0].id;
  return (
    <section>
      <div className="h2-row">
        <h2>
          Coming up
          <Keep className="swap">
            {on === 'season' ? (
              <small key="season">
                <Link href={coming.href} className="link">
                  See all
                </Link>
              </small>
            ) : (
              <small key="movies">by release date in Japan</small>
            )}
          </Keep>
        </h2>
        {options.length > 1 && <Seg label="What’s coming" value={on} options={options} onPick={setWhat} />}
      </div>
      <Keep className="blend">
        <div key={on}>
          <Rail>
            {(on === 'season' ? coming.shows : movies).map((s) => (
              <ComingTile key={s.id} show={s} />
            ))}
          </Rail>
        </div>
      </Keep>
    </section>
  );
}

function Continue() {
  const now = useNow();
  const { items } = useItems();
  const any = now !== null && items.some((i) => i.entry.status === 'watching');
  return (
    <Fold show={any}>
      <Resume items={items} now={now ?? 0} most={3} link="/profile" />
    </Fold>
  );
}

function ComingTile({ show }: { show: Coming }) {
  const { zone } = usePrefs();
  const title = useTitle();
  const now = useNow();
  const { entries, setStatus } = useTrack();
  const { at, day } = show;
  const when =
    at && now && at > now
      ? `${dateIn(at, zone, { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(at, zone)}`
      : (day ?? 'Date to come');
  return (
    <div className="soon">
      <Tile show={show} note={when} />
      <div className="over">
        {at && now && at > now && <span>{ago(at, now)}</span>}
        <Keep>
          {!entries[show.id] && (
            <button
              key="plan"
              type="button"
              className="round plan pops"
              aria-label={`Plan to watch ${title(show)}`}
              onClick={() => setStatus(show, 'planning')}
            >
              <Bookmark size={20} />
            </button>
          )}
        </Keep>
      </div>
    </div>
  );
}
