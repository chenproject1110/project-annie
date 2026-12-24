'use client';

import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Pencil, Search, X } from 'lucide-react';
import { named, Titles } from '@/lib/fuzzy';
import { ago } from '@/lib/time';
import { useCatalogue } from '@/lib/useCatalogue';
import { useItems, watched, type Item } from '@/lib/useItems';
import { useNow } from '@/lib/useNow';
import { useSearch } from '@/lib/useSearch';
import { useList, type Status } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { Blank } from './Blank';
import { Covers } from './Cover';
import { WithAnnie } from './Friend';
import { Fold, Keep } from './Keep';
import { Menu } from './Menu';
import { Resume } from './Resume';
import { Shelf } from './Shelf';
import { Tally, Taste } from './Stats';
import { STATUS, STATUSES } from './status';
import { toast } from './Toaster';
import { YearLink } from './Year';

type Filter = 'all' | 'favourites' | 'notes' | Status;
type Sort = 'recent' | 'title' | 'progress' | 'year';

const SORTS: { id: Sort; label: string }[] = [
  { id: 'recent', label: 'Recently updated' },
  { id: 'title', label: 'Title' },
  { id: 'progress', label: 'Most watched' },
  { id: 'year', label: 'Newest' },
];

/** Enough covers to fill a tall screen; the rest wait for a tap. */
const PAGE = 60;

export function Library() {
  const { ready, user, unreachable, spare, moveToAccount } = useList();
  const now = useNow();
  const { items, count, loading, failed, retry } = useItems();
  const waiting = loading || now === null;

  return (
    <main className="page enter">
      <header className="lib-head">
        <Name />
        {items.length > 0 && (
          <div className="lib-side">
            <Tally items={items} />
            <YearLink items={items} />
          </div>
        )}
      </header>

      <Notice
        show={ready && spare > 0}
        action={
          <button type="button" className="btn" onClick={moveToAccount}>
            Move them over
          </button>
        }
      >
        {spare === 1 ? 'One show is' : `${spare} shows are`} saved on this device from before you signed in.
        Moving them to your account never lowers your progress.
      </Notice>
      <Notice
        show={ready && unreachable}
        action={
          <button type="button" className="btn soft" onClick={() => location.reload()}>
            Try again
          </button>
        }
      >
        The account server isn’t answering, so this is the list on this device. You can keep tracking here and
        move it to your account later.
      </Notice>
      <Notice
        show={ready && !user && !unreachable && count > 0}
        action={
          <Link href="/login" className="btn soft">
            Sign in
          </Link>
        }
      >
        This list is saved on this device only. Sign in to have it everywhere.
      </Notice>
      <Notice
        show={failed}
        action={
          <button type="button" className="btn soft" onClick={retry}>
            Try again
          </button>
        }
      >
        Your list is safe, but AniList didn’t answer, so some titles and covers are missing.
      </Notice>

      <Keep className="blend">
        {waiting ? (
          <div key="wait" className="mt-10">
            <Blank count={12} />
          </div>
        ) : count === 0 ? (
          <div key="empty">
            <Empty />
          </div>
        ) : (
          <div key="list">
            <Resume items={items} now={now} most={6} />
            <Everything items={items} />
            <Taste items={items} />
            <Recent items={items} now={now} />
          </div>
        )}
      </Keep>
    </main>
  );
}

function Notice({ show, children, action }: { show: boolean; children: ReactNode; action: ReactNode }) {
  return (
    <Fold show={show}>
      <div className="notice">
        <p>{children}</p>
        {action}
      </div>
    </Fold>
  );
}

function Empty() {
  return (
    <section>
      <WithAnnie mood="hello" size={168}>
        <h2>Nothing here yet</h2>
        <p className="hint">
          Add a show from this week’s schedule or any season and it lands here, along with how far you’ve got.
        </p>
        <div className="chips mt-5">
          <Link href="/" className="btn">
            See this week
          </Link>
          <Link href="/import" className="btn soft">
            Import from AniList or MyAnimeList
          </Link>
        </div>
      </WithAnnie>
    </section>
  );
}

function Name() {
  const { user, rename } = useList();
  const name = user?.name || user?.email.split('@')[0];
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return <h1 className="title">Library</h1>;
  if (draft === null) {
    return (
      <div className="name-edit">
        <h1 className="title">{name}</h1>
        <button type="button" className="round" aria-label="Change your name" onClick={() => setDraft(name ?? '')}>
          <Pencil size={20} />
        </button>
      </div>
    );
  }
  return (
    <form
      className="name-edit"
      onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
      onSubmit={async (e) => {
        e.preventDefault();
        const next = draft.trim();
        if (!next || next === name) return setDraft(null);
        setBusy(true);
        const ok = await rename(next);
        setBusy(false);
        if (ok) setDraft(null);
        else toast('Your name didn’t save. Check your connection and try again.', 'lost');
      }}
    >
      <input
        className="title"
        value={draft}
        maxLength={50}
        aria-label="Your name"
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
      />
      <button type="submit" className="round" aria-label="Save name" disabled={busy}>
        <Check />
      </button>
      <button type="button" className="round" aria-label="Cancel" onClick={() => setDraft(null)}>
        <X />
      </button>
    </form>
  );
}

/* ---- everything ---- */

function Everything({ items }: { items: Item[] }) {
  const title = useTitle();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [q, setQ] = useState('');
  const find = useDeferredValue(q.trim());
  const [limit, setLimit] = useState(PAGE);
  const notes = useMemo(() => Object.fromEntries(items.map((i) => [i.id, i.entry.notes.trim()])), [items]);

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'all' as const, label: 'All', count: items.length },
    ...STATUSES.map((s) => ({
      id: s.id,
      label: s.label,
      count: items.filter((i) => i.entry.status === s.id).length,
    })),
    { id: 'favourites' as const, label: 'Favourites', count: items.filter((i) => i.entry.favourite).length },
    { id: 'notes' as const, label: 'With a note', count: items.filter((i) => i.entry.notes.trim()).length },
  ].filter((f) => f.count > 0 || f.id === filter || f.id === 'all');

  // By any name it has, whichever one is on show.
  const catalogue = useCatalogue(find !== '');
  const titles = useMemo(
    () => new Titles(items.map(({ id, show }) => named(catalogue?.byId.get(id) ?? show))),
    [items, catalogue],
  );

  const list = useMemo(() => {
    const out = items.filter(({ entry }) =>
      filter === 'all'
        ? true
        : filter === 'favourites'
          ? entry.favourite
          : filter === 'notes'
            ? entry.notes.trim() !== ''
            : entry.status === filter,
    );
    if (sort === 'title') out.sort((a, b) => title(a.show).localeCompare(title(b.show)));
    if (sort === 'progress') out.sort((a, b) => watched(b) - watched(a));
    if (sort === 'year') out.sort((a, b) => (b.show.year ?? 9999) - (a.show.year ?? 9999));
    if (!find) return out;
    // Best match first; what's spelled the same keeps the order above. Your own words count, too.
    const score = new Map(titles.find(find, 1).map((h) => [h.id, h.score]));
    const word = find.toLowerCase();
    for (const { id, entry } of out) {
      if (word.length > 2 && !score.has(id) && entry.notes.toLowerCase().includes(word)) score.set(id, 0);
    }
    return out.filter((i) => score.has(i.id)).sort((a, b) => score.get(b.id)! - score.get(a.id)!);
  }, [items, filter, find, sort, title, titles]);

  return (
    <section>
      <h2>Your list</h2>
      <div className="lib-tools">
        <div className="chips" role="group" aria-label="Status">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              className="chip"
              aria-pressed={f.id === filter}
              onClick={() => {
                setFilter(f.id);
                setLimit(PAGE);
              }}
            >
              {f.label} <b>{f.count}</b>
            </button>
          ))}
        </div>
        <div className="right">
          <label className="find">
            <span className="vh">Find in your list</span>
            <Search size={20} aria-hidden />
            <input value={q} placeholder="Find in your list" onChange={(e) => setQ(e.target.value)} />
          </label>
          <Menu label="Sort by" value={sort} options={SORTS} onPick={setSort} />
        </div>
      </div>

      <Covers
        shows={list.slice(0, limit).map((i) => i.show)}
        note={(s) => (
          <>
            {[s.year, s.studio].filter(Boolean).join(', ')}
            {notes[s.id] && <span className="mine clamp">{notes[s.id]}</span>}
          </>
        )}
        empty={find ? 'Nothing on your list is called that.' : 'Nothing here yet.'}
      />
      {list.length > limit && (
        <button type="button" className="btn soft mt-7" onClick={() => setLimit(limit + PAGE * 2)}>
          Show more
        </button>
      )}
      <Fold show={find.length > 2}>
        <Elsewhere q={find} />
      </Fold>
    </section>
  );
}

/** The same search over everything that isn't on the list yet. */
function Elsewhere({ q }: { q: string }) {
  const { entries } = useList();
  const { results } = useSearch(q, 600);
  const shows = results?.shows.filter((s) => !entries[s.id]);
  if (shows?.length === 0) return null;
  return (
    <Shelf
      title="Not on your list"
      shows={shows}
      link={{ label: 'See all results', href: `/search?q=${encodeURIComponent(q)}` }}
    />
  );
}

function Recent({ items, now }: { items: Item[]; now: number }) {
  const title = useTitle();
  return (
    <section>
      <h2>Recent activity</h2>
      <ul className="hist">
        {items.slice(0, 8).map(({ id, entry, show }) => {
          const total = entry.total ?? show.episodes;
          return (
            <li key={id}>
              <Link href={`/anime/${id}`}>
                <b>{title(show)}</b>
                <span>
                  {STATUS[entry.status].label}
                  {entry.progress > 0 && `, ${entry.progress}${total ? ` of ${total}` : ''}`},{' '}
                  {ago(Math.min(new Date(entry.updatedAt).getTime() / 1000, now), now)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
