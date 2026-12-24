'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Undo2, X } from 'lucide-react';
import { anilistQuery, synopsisOf, type Show } from '@/lib/anilist';
import { formatMediaFormat } from '@/lib/anilist-detail';
import { hapticLight, hapticMedium } from '@/lib/haptics';
import { clamp, drag, Springs } from '@/lib/motion';
import { pic } from '@/lib/pic';
import { artOf } from '@/lib/sharpen';
import { readSkipped, setSkipped } from '@/lib/skipped';
import { tint } from '@/lib/tint';
import { useArt } from '@/lib/useArt';
import { useList } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { Friend } from './Friend';
import { Keep } from './Keep';
import { preload, useSheet } from './Sheet';
import { STATUS } from './status';

export interface DeckShow extends Show {
  genres: string[];
  /** The day it starts, if it hasn't yet. */
  starts: string | null;
}

/** 1 is to the right, onto your plan. -1 is to the left, passed on. */
type Way = 1 | -1;
interface Choice {
  show: DeckShow;
  way: Way;
  /** It wasn't on the list before. */
  added: boolean;
}
interface Thrown extends Choice {
  /** How fast it left the finger. */
  vx: number;
}

/** Cards that can be seen: the one on top and the edges of two under it. */
const SEEN = 3;
/** Synopses come fifty at a time, in one question. */
const PAGE = 50;

/** A season one poster at a time: right to plan it, left to pass. */
export function Deck({ name, shows }: { name: string; shows: DeckShow[] }) {
  const { entries, ready, save, remove } = useList();
  const { isOpen } = useSheet();
  const title = useTitle();

  /* ---- the cards ---- */

  // Settled once the list is known; planning one shouldn't shuffle the rest.
  const [deck, setDeck] = useState<DeckShow[] | null>(null);
  const [at, setAt] = useState(0);
  const [past, setPast] = useState<Choice[]>([]);
  const [thrown, setThrown] = useState<Thrown[]>([]);
  /** The one Undo just brought back. */
  const [returned, setReturned] = useState<Choice | null>(null);
  const list = useRef(entries);
  list.current = entries;
  const lay = useCallback(() => {
    const skipped = readSkipped();
    setDeck(shows.filter((s) => !list.current[s.id] && !skipped.has(s.id)));
    setAt(0);
    setPast([]);
  }, [shows]);
  useEffect(() => {
    if (ready) lay();
  }, [ready, lay]);

  const top = deck?.[at];
  const left = deck ? deck.length - at : 0;

  const decide = useCallback(
    (way: Way, vx = 0) => {
      if (!top) return;
      const added = way === 1 && !list.current[top.id];
      if (added) save(top.id, { status: 'planning', total: top.episodes ?? null });
      if (way === -1) setSkipped([top.id], true);
      if (way === 1) hapticMedium();
      else hapticLight();
      const choice = { show: top, way, added };
      setPast((p) => [...p, choice]);
      setThrown((t) => [...t.filter((c) => c.show.id !== top.id), { ...choice, vx }]);
      setAt((n) => n + 1);
    },
    [save, top],
  );
  const last = past[past.length - 1];
  const undo = useCallback(() => {
    if (!last) return;
    if (last.added) remove(last.show.id);
    if (last.way === -1) setSkipped([last.show.id], false);
    hapticLight();
    setPast((p) => p.slice(0, -1));
    // It comes back from wherever it's got to.
    setThrown((t) => t.filter((c) => c.show.id !== last.show.id));
    setReturned(last);
    setAt((n) => n - 1);
  }, [last, remove]);
  const land = useCallback((id: number) => setThrown((t) => t.filter((c) => c.show.id !== id)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isOpen() || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === 'ArrowRight') decide(1);
      else if (e.key === 'ArrowLeft') decide(-1);
      else if (e.key === 'Backspace') undo();
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [decide, undo, isOpen]);

  /* ---- what they're about ---- */

  const [about, setAbout] = useState<Record<number, string>>({});
  const page = Math.floor((at + 5) / PAGE);
  useEffect(() => {
    const ids = deck?.slice(page * PAGE, (page + 1) * PAGE).map((s) => s.id);
    if (!ids?.length) return;
    let gone = false;
    anilistQuery<{ Page: { media: { id: number; description: string | null }[] } }>(
      'query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids) { id description } } }',
      { ids },
    ).then(
      (d) =>
        !gone &&
        setAbout((old) => ({
          ...old,
          ...Object.fromEntries(d.Page.media.map((m) => [m.id, m.description ? synopsisOf(m.description) : ''])),
        })),
      () => {
        /* the poster, the genres and the show's own page are still there */
      },
    );
    return () => {
      gone = true;
    };
  }, [deck, page]);

  // The next few posters, so none is blank when its turn comes.
  useEffect(() => {
    for (const s of deck?.slice(at + SEEN, at + SEEN + 4) ?? []) new Image().src = artOf(s);
  }, [deck, at]);

  const cards = deck
    ? [
        ...deck.slice(at, at + SEEN).map((show, depth) => ({ show, depth, out: null as Thrown | null })),
        ...thrown.map((out) => ({ show: out.show, depth: 0, out })),
      ]
    : [];
  const planned = past.filter((c) => c.way === 1).map((c) => c.show);

  return (
    <>
      <header className="deck-head">
        <h1 className="title">{name}</h1>
        <p role="status">{!deck ? ' ' : left > 0 ? `${left} to go` : 'That’s all of them'}</p>
      </header>

      <div className="deck">
        {!deck && <div className="card blank" />}
        {cards.map(({ show, depth, out }) => (
          <Card
            key={show.id}
            show={show}
            depth={depth}
            out={out}
            from={returned?.show.id === show.id ? returned.way : null}
            about={about[show.id]}
            onDecide={decide}
            onLand={land}
          />
        ))}
        <Keep className="blend deck-end">
          {deck && left === 0 && (
            <div key="end">
              <End
                planned={planned}
                names={planned.map(title)}
                skipped={shows.some((s) => readSkipped().has(s.id))}
                onAgain={() => {
                  setSkipped(shows.map((s) => s.id), false);
                  lay();
                }}
              />
            </div>
          )}
        </Keep>
      </div>

      <div className="deck-acts">
        <button type="button" className="round big" aria-label="Skip" disabled={!top} onClick={() => decide(-1)}>
          <X />
        </button>
        <button type="button" className="round" aria-label="Undo" disabled={!last} onClick={undo}>
          <Undo2 size={20} />
        </button>
        <button type="button" className="round big yes" aria-label="Plan to watch" disabled={!top} onClick={() => decide(1)}>
          <Bookmark />
        </button>
      </div>
      <p className="deck-keys">
        Left to skip, right to plan. <span>The arrow keys do it, too. </span>Tap a poster to read more.
      </p>
    </>
  );
}

interface CardProps {
  show: DeckShow;
  /** 0 is on top. */
  depth: number;
  out: Thrown | null;
  /** Which side it flies in from, if it was thrown there before. */
  from: Way | null;
  about: string | undefined;
  onDecide: (way: Way, vx: number) => void;
  onLand: (id: number) => void;
}

/** Where a card rests in the pile. */
const rest = (depth: number) => ({ x: 0, y: depth * 15, r: 0, s: 1 - depth * 0.06 });

function Card({ show, depth, out, from, about, onDecide, onLand }: CardProps) {
  const title = useTitle();
  const { open } = useSheet();
  const entry = useList().entries[show.id];
  const S = entry && !out && STATUS[entry.status];
  const src = useArt(show);
  const el = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLSpanElement>(null);
  const no = useRef<HTMLSpanElement>(null);

  const spring = useRef<Springs<{ x: number; y: number; r: number; s: number }>>();
  if (!spring.current) {
    // A new one slides in under the pile.
    const start = from ? { x: from * innerWidth, y: 0, r: from * 18, s: 1 } : rest(depth + 1);
    spring.current = new Springs(start, {
      response: 0.42,
      damping: 0.82,
      eps: 0.2,
      on: (v) => {
        if (!el.current) return;
        el.current.style.transform = `translate3d(${v.x}px,${v.y}px,0) rotate(${v.r}deg) scale(${v.s})`;
        yes.current!.style.opacity = String(clamp(v.x / 90, 0, 1));
        no.current!.style.opacity = String(clamp(-v.x / 90, 0, 1));
      },
    });
  }
  useLayoutEffect(() => {
    const s = spring.current!;
    s.set({ ...s.v });
    return () => s.stop();
  }, []);
  useEffect(() => {
    const s = spring.current!;
    if (!out) return s.to(rest(depth));
    const far = innerWidth / 2 + el.current!.offsetWidth;
    s.to({ x: out.way * far, y: s.v.y + 40, r: out.way * 20, s: 1 }, { velocity: { x: out.vx }, done: () => onLand(show.id) });
  }, [depth, out, onLand, show.id]);

  const decide = useRef(onDecide);
  decide.current = onDecide;
  const active = depth === 0 && !out;
  useEffect(() => {
    if (!active) return;
    const card = el.current!;
    const s = spring.current!;
    return drag<{ x: number; y: number; twist: number }>(card, {
      own: [card],
      start: ({ dx, dy, y }) => {
        if (Math.abs(dy) > Math.abs(dx)) return null;
        s.hold();
        const box = card.getBoundingClientRect();
        // Held by its lower half, it turns the other way, like a real one.
        return { x: s.v.x, y: s.v.y, twist: y > box.top + box.height / 2 ? -1 : 1 };
      },
      move: (c, { dx, dy }) => s.set({ x: c.x + dx, y: c.y + dy * 0.35, r: ((c.x + dx) / 22) * c.twist }),
      end: (_, { vx, cancelled }) => {
        const way = Math.sign(s.v.x) as Way;
        const far = Math.abs(s.v.x) > card.offsetWidth * 0.32;
        const flung = Math.abs(vx) > 520 && Math.sign(vx) === way;
        if (!cancelled && way && (far || flung) && Math.sign(vx) !== -way) decide.current(way, vx);
        else s.to(rest(0), { velocity: { x: vx } });
      },
    });
  }, [active]);

  return (
    <div
      ref={el}
      className="card"
      style={{ ...tint(show), zIndex: out ? 9 : 5 - depth }}
      aria-hidden={!active}
      data-show={active ? show.id : undefined}
      onPointerDown={() => active && preload(show.id)}
      onClick={() => active && open(show, el.current)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} />
      <span ref={yes} className="stamp yes">
        Plan
      </span>
      <span ref={no} className="stamp no">
        Skip
      </span>
      <div className="said">
        <b className="clamp">{title(show)}</b>
        <small>
          {[
            show.format && formatMediaFormat(show.format),
            show.episodes && show.episodes > 1 && `${show.episodes} episodes`,
            show.studio,
            show.starts && `from ${show.starts}`,
          ]
            .filter(Boolean)
            .join(', ')}
        </small>
        {show.genres.length > 0 && <small>{show.genres.slice(0, 4).join(', ')}</small>}
        {about && <p className="fade">{about}</p>}
        {S && (
          <small className="on-it">
            <S.icon aria-hidden /> {S.label}
          </small>
        )}
      </div>
    </div>
  );
}

interface EndProps {
  planned: DeckShow[];
  names: string[];
  skipped: boolean;
  onAgain: () => void;
}

function End({ planned, names, skipped, onAgain }: EndProps) {
  const fan = useMemo(() => planned.slice(-5), [planned]);
  return (
    <>
      <Friend mood={names.length ? 'cheer' : 'proud'} size={124} />
      {fan.length > 0 && (
        <span className="fan" aria-hidden>
          {fan.map((s) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s.id} src={pic(s.cover, 256)} alt="" draggable={false} />
          ))}
        </span>
      )}
      <p>
        {names.length === 0
          ? 'Nothing left to go through here.'
          : names.length === 1
            ? `${names[0]} is on your plan.`
            : `${names.length} new shows on your plan.`}
      </p>
      <div className="chips">
        {names.length > 0 && (
          <Link href="/profile" className="btn">
            See your library
          </Link>
        )}
        {skipped && (
          <button type="button" className="btn soft" onClick={onAgain}>
            Go through the skipped ones
          </button>
        )}
      </div>
    </>
  );
}
