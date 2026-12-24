'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Dices, Search, X } from 'lucide-react';
import { fetchRecommendationsForIds, hasRoom, toShow, type EntityHit, type Show } from '@/lib/anilist';
import { arrival } from '@/lib/arrival';
import { isCalled } from '@/lib/fuzzy';
import { MOOD_PICKS, readMood, toggleMood, type MoodSearch } from '@/lib/moods';
import { useSettled } from '@/lib/settled';
import { deal, fillHats } from '@/lib/surprise';
import type { Catalogue } from '@/lib/catalogue';
import { useCatalogue } from '@/lib/useCatalogue';
import { useSearch, type Results } from '@/lib/useSearch';
import { useList } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { Blank } from './Blank';
import { Covers } from './Cover';
import { WithAnnie } from './Friend';
import { Fold, Keep } from './Keep';
import { RadioDoor } from './RadioDoor';
import { Rail } from './Rail';
import { Shelf } from './Shelf';
import { hasSurprise, Surprise } from './Surprise';

interface ExploreProps {
  trending: Show[];
  favourites: Show[];
}

export function Explore(shelves: ExploreProps) {
  const params = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const q = text.trim();
  const mood = useMemo(() => readMood(q), [q]);
  // "Dark" could be a mood or a title, so one word is looked up as both.
  const { results, failed, waiting } = useSearch(mood && /\s/.test(q) ? '' : q);
  // On its way before the first letter, but after the page itself.
  const settled = useSettled();
  const catalogue = useCatalogue(settled || !!q);
  const { entries, ready } = useList();
  const input = useRef<HTMLInputElement>(null);
  /** How often Surprise me was pressed. Null while it's put away. */
  const [turn, setTurn] = useState<number | null>(() => (arrival.back && hasSurprise() ? 0 : null));

  // On a phone this would throw the keyboard over the page, so only with a mouse.
  useEffect(() => {
    if (matchMedia('(hover: hover)').matches) input.current?.focus({ preventScroll: true });
  }, []);

  // The first surprise is ready before anyone asks for it.
  useEffect(() => {
    if (!catalogue || !ready) return;
    const id = setTimeout(() => deal('any', fillHats(catalogue, entries).any), 1200);
    return () => clearTimeout(id);
  }, [catalogue, entries, ready]);

  // Keep the search in the link, without adding a history step per letter.
  useEffect(() => {
    const id = setTimeout(() => {
      if (location.pathname !== '/search') return;
      const url = q ? `/search?q=${encodeURIComponent(q)}` : '/search';
      if (location.pathname + location.search !== url) history.replaceState(null, '', url);
    }, 400);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <main className="page enter">
      <h1 className="vh">Explore</h1>
      <form
        className="searchbox"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          input.current?.blur();
        }}
      >
        <Search size={26} aria-hidden />
        <input
          ref={input}
          type="search"
          value={text}
          aria-label="Search titles, characters, voice actors and studios"
          placeholder="Titles, people, studios"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(e) => setText(e.target.value)}
        />
        <Keep className="swap">
          {!text ? (
            <button
              key="surprise"
              type="button"
              className="surprise-me"
              aria-label="Surprise me"
              onClick={() => setTurn((n) => (n ?? 0) + 1)}
            >
              <Dices size={22} aria-hidden /> <span>Surprise me</span>
            </button>
          ) : (
            <button
              key="clear"
              type="button"
              className="round"
              aria-label="Clear search"
              onClick={() => {
                setText('');
                input.current?.focus();
              }}
            >
              <X />
            </button>
          )}
        </Keep>
      </form>

      <Fold show={!q || !!mood}>
        <Moods on={mood?.ids} onPick={(id) => setText(toggleMood(q, id))} />
      </Fold>

      <Keep className="blend">
        {mood ? (
          <div key="mood">
            <InTheMood mood={mood} catalogue={catalogue} called={/\s/.test(q) || results?.guessed ? [] : results?.shows} q={q} />
          </div>
        ) : !q ? (
          <div key="shelves">
            <Fold show={turn !== null}>
              <Surprise turn={turn ?? 0} onClose={() => setTurn(null)} />
            </Fold>
            <RadioDoor />
            <Shelves {...shelves} />
          </div>
        ) : results ? (
          <div key="found" aria-busy={waiting}>
            <Found results={results} failed={failed} waiting={waiting} />
          </div>
        ) : failed ? (
          <p key="failed" className="hint mt-8" role="status">
            AniList didn’t answer. This will try again by itself in a few seconds.
          </p>
        ) : (
          <div key="wait" className="mt-10">
            <Blank count={12} />
          </div>
        )}
      </Keep>
    </main>
  );
}

/** What you feel like, one tap each. They write what they mean in the box, so typing it does the same. */
function Moods({ on, onPick }: { on?: Set<string>; onPick: (id: string) => void }) {
  return (
    <div className="moods" role="group" aria-label="In the mood for">
      {MOOD_PICKS.map((m) => (
        <button key={m.id} type="button" className="chip" aria-pressed={on?.has(m.id) ?? false} onClick={() => onPick(m.id)}>
          {m.label.charAt(0).toUpperCase() + m.label.slice(1)}
        </button>
      ))}
    </div>
  );
}

const MOOD_PAGE = 36;

interface InTheMoodProps {
  mood: MoodSearch;
  catalogue: Catalogue | null;
  /** Titles that happen to be called that. */
  called?: Show[];
  q: string;
}

/** Shows that fit a mood, best known first, without the ones you've finished with. */
function InTheMood({ mood, catalogue, called = [], q }: InTheMoodProps) {
  const { entries } = useList();
  const [limit, setLimit] = useState(MOOD_PAGE);
  useEffect(() => setLimit(MOOD_PAGE), [mood]);
  const { shows, seen } = useMemo(() => {
    // Only where a series starts: nobody picks up a third season on a whim.
    const all = catalogue?.list.filter((t) => t.first && mood.fits(t)) ?? [];
    const over = (s: Show) => ['completed', 'dropped'].includes(entries[s.id]?.status ?? '');
    return { shows: all.filter((s) => !over(s)), seen: all.filter(over).length };
  }, [catalogue, mood, entries]);
  if (!catalogue) return <Blank count={12} />;
  return (
    <>
      <section className="mt-7">
        <h2>
          {mood.title}
          <small role="status">
            {[
              `${shows.length} to choose from`,
              mood.about,
              seen > 0 && `without the ${seen} you’ve seen`,
            ]
              .filter(Boolean)
              .join(', ')}
          </small>
        </h2>
        <Covers
          shows={shows.slice(0, limit)}
          note={(s) => [s.year, s.episodes && s.episodes > 1 && `${s.episodes} episodes`].filter(Boolean).join(', ')}
          empty="Nothing fits all of that. Let one of them go."
        />
        {shows.length > limit && (
          <button type="button" className="btn soft mt-7" onClick={() => setLimit(limit + MOOD_PAGE * 2)}>
            Show more
          </button>
        )}
      </section>
      <Fold show={called.length > 0}>
        <Shelf title={`Called “${q}”`} shows={called} line={(s) => [s.year, s.studio].filter(Boolean).join(', ')} />
      </Fold>
    </>
  );
}

function Found({ results: r, failed, waiting }: { results: Results; failed: boolean; waiting: boolean }) {
  const title = useTitle();
  const none = r.shows.length + r.characters.length + r.staff.length + r.studios.length === 0;
  /** The name they searched for, under a title that's shown in another language. */
  const also = useMemo(
    () =>
      new Map(
        r.shows.map((s) => {
          const name = r.names.get(s.id);
          return [s.id, name && name !== title(s) && !isCalled(title(s), r.q) ? name : null];
        }),
      ),
    [r, title],
  );

  return (
    <>
      <p className="vh" role="status">
        {r.shows.length} titles, {r.characters.length + r.staff.length} people, {r.studios.length} studios
      </p>
      <Fold show={failed}>
        <p className="hint mt-8">
          AniList is busy, so these are only the best-known titles. People, studios and the rest follow by themselves.
        </p>
      </Fold>
      <Fold show={none}>
        <WithAnnie mood="confused">
          <p className="hint">Nothing is called “{r.q}”, or anything close to it. Try fewer letters.</p>
        </WithAnnie>
      </Fold>
      <Fold show={r.guessed}>
        <p className="hint mt-8">Nothing is called “{r.q}”. These are the closest.</p>
      </Fold>
      <section className="mt-9">
        <h2 className="vh">Titles</h2>
        <Covers
          shows={r.shows}
          note={(s) => (
            <>
              {also.get(s.id) && <span className="also">{also.get(s.id)}</span>}
              {[s.year, s.studio].filter(Boolean).join(', ')}
            </>
          )}
        />
      </section>
      <Alike show={r.shows[0]} not={r.shows} ready={!waiting && !r.guessed} />
      <People title="Characters" base="/character" hits={r.characters} />
      <People title="Voice actors and staff" base="/staff" hits={r.staff} />
      <Fold show={r.studios.length > 0}>
        <section>
          <h2>Studios</h2>
          <div className="chips">
            {r.studios.map((s) => (
              <Link key={s.id} href={`/studio/${s.id}`} className="chip">
                {s.name}
              </Link>
            ))}
          </div>
        </section>
      </Fold>
    </>
  );
}

/** What people who liked the best match went on to like. */
function Alike({ show, not, ready }: { show?: Show; not: Show[]; ready: boolean }) {
  const title = useTitle();
  const [found, setFound] = useState<{ id: number; shows: Show[] } | null>(null);
  const id = show?.id;
  useEffect(() => {
    if (!id || !ready) return;
    let gone = false;
    // Once the typing has stopped, and only if AniList has room for it.
    const wait = setTimeout(() => {
      if (!hasRoom()) return;
      fetchRecommendationsForIds([id], 20).then((r) => !gone && setFound({ id, shows: r.map(toShow) }));
    }, 500);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [id, ready]);
  const fresh = found && found.id === id ? found.shows.filter((s) => !not.some((o) => o.id === s.id)) : [];
  return (
    <Fold show={fresh.length > 0}>
      {show && <Shelf title={`If you like ${title(show)}`} shows={fresh} />}
    </Fold>
  );
}

function People({ title, base, hits }: { title: string; base: string; hits: EntityHit[] }) {
  return (
    <Fold show={hits.length > 0}>
      <section>
        <h2>{title}</h2>
        <Rail className="people">
          {hits.map((h) => (
            <Link key={h.id} href={`${base}/${h.id}`} draggable={false}>
              {h.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="pic" src={h.image} alt="" loading="lazy" draggable={false} />
              ) : (
                <div className="pic" />
              )}
              <span className="clamp">{h.name}</span>
            </Link>
          ))}
        </Rail>
      </section>
    </Fold>
  );
}

function Shelves({ trending, favourites }: ExploreProps) {
  const { entries, ready } = useList();
  const [forYou, setForYou] = useState<Show[] | null>(null);

  // What you've watched most recently says the most about what's next.
  const seeds = useMemo(
    () =>
      Object.entries(entries)
        .filter(([, e]) => e.status !== 'planning' && e.status !== 'dropped')
        .sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 12)
        .map(([id]) => Number(id)),
    [entries],
  );
  const seed = ready ? [...seeds].sort((a, b) => a - b).join() : '';
  useEffect(() => {
    if (!seed) return setForYou(null);
    let gone = false;
    fetchRecommendationsForIds(seed.split(',').map(Number), 24).then((r) => !gone && setForYou(r.map(toShow)));
    return () => {
      gone = true;
    };
  }, [seed]);
  const fresh = forYou?.filter((s) => !entries[s.id]);

  return (
    <>
      {seed && (!fresh || fresh.length > 0) && (
        <Shelf title="Recommended for you" note="from what’s on your list" shows={fresh} />
      )}
      {trending.length > 0 && <Shelf title="Trending now" shows={trending} first />}
      {favourites.length > 0 && (
        <Shelf title="All-time favourites" shows={favourites} line={(s) => [s.year, s.studio].filter(Boolean).join(', ')} />
      )}
      {trending.length + favourites.length === 0 && (
        <p className="hint mt-8">AniList didn’t answer, so there are no suggestions yet. Search still works.</p>
      )}
    </>
  );
}
