'use client';

import { useCallback, useEffect, useRef } from 'react';
import { Bookmark, RefreshCw } from 'lucide-react';
import { useList } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { clamp } from '@/lib/motion';
import {
  leave,
  listenTo,
  playAt,
  plays,
  sit,
  STATIONS,
  toggle,
  tune,
  useRadio,
  type Kind,
  type Song,
} from '@/lib/radio';
import { pic } from '@/lib/pic';
import { useSettled } from '@/lib/settled';
import { tint } from '@/lib/tint';
import { useCatalogue } from '@/lib/useCatalogue';
import { useFold } from '@/lib/useFold';
import { useTrack } from '@/lib/useTrack';
import type { Mood } from './Annie';
import { BackLink } from './BackLink';
import { Friend } from './Friend';
import { Keep, useOut } from './Keep';
import { Bars, Keys, Progress } from './RadioKeys';
import { Seg } from './Seg';
import { preload, useSheet } from './Sheet';
import { STATUS } from './status';

const KINDS: { id: Kind; label: string }[] = [
  { id: 'any', label: 'Both' },
  { id: 'OP', label: 'Openings' },
  { id: 'ED', label: 'Endings' },
];

/** The artwork is as wide as a video. Where that leaves no room for the buttons, the leaves are stacked. */
const shape = (w: number, h: number) => {
  if (innerWidth < 720) return { v: true, gap: 6, n: 52, aw: w, ah: Math.max(200, Math.round((w * 9) / 16)) };
  if (innerWidth < 1280) return { v: true, gap: 6, n: 52, aw: Math.round(Math.min(((h - 348) * 16) / 9, w - 285)) };
  const video = (h * 16) / 9;
  const n = Math.round(clamp((w - 290 - video) / 6 - 8, 52, 84));
  return { v: false, big: true, gap: 8, n, aw: Math.round(Math.min(video, w - 6 * (n + 8) - 290)) };
};

/** A title that takes two lines, and leaves only one for the show. */
const LONG = 15;
const partOf = (s: Song) => `${s.kind === 'OP' ? 'Opening' : 'Ending'}${s.nth > 1 ? ` ${s.nth}` : ''}`;

export function Radio() {
  const radio = useRadio();
  const catalogue = useCatalogue(true, 'songs');
  const { entries, ready } = useList();
  const { songs, set, trouble, playing, waiting, station, kind } = radio;
  const tuning = !songs.length && !trouble;

  const begun = useRef(false);
  useEffect(() => {
    if (!catalogue || !ready) return;
    listenTo(catalogue, entries);
    if (begun.current) return;
    begun.current = true;
    if (!songs.length) tune({});
  }, [catalogue, ready, entries, songs.length]);

  // Space plays and pauses, unless it's meant for a button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || (e.target as HTMLElement).closest('button, a, input, [role="slider"]')) return;
      e.preventDefault();
      toggle();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const mood: Mood = trouble ? 'lost' : tuning || (playing && waiting) ? 'looking' : playing ? 'listening' : 'hello';

  return (
    <main className="page enter radio-page">
      <BackLink to="/search" />
      <div className="radio-head">
        <h1>Radio</h1>
        <p className="hint">Openings and endings, seven at a time, then seven more.</p>
        <div className="dial" role="group" aria-label="Stations">
          {STATIONS.filter((s) => s.id !== 'mine' || (catalogue && plays(s, catalogue, entries))).map((s) => (
            <button
              key={s.id}
              type="button"
              className="chip"
              aria-pressed={s.id === station}
              onClick={() => tune({ station: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
        <Friend mood={mood} size={120} />
      </div>

      <div className="set" aria-busy={tuning}>
        <Keep className="blend">
          {songs.length ? (
            <div key={set}>
              <Songs songs={songs} />
            </div>
          ) : trouble ? (
            <div key="trouble" className="radio-none">
              <h2>No signal</h2>
              <p>The songs didn’t load.</p>
              <button type="button" className="btn" onClick={() => tune({})}>
                <RefreshCw aria-hidden /> Try again
              </button>
            </div>
          ) : (
            <div key="wait" className="folds-wait blank" aria-label="Loading">
              {Array.from({ length: 7 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          )}
        </Keep>
      </div>

      <div className="radio-foot">
        <Seg label="What to play" value={kind} options={KINDS} onPick={(k) => tune({ kind: k })} />
        <button type="button" className="btn soft" onClick={() => tune({})} disabled={tuning}>
          <RefreshCw aria-hidden /> Seven more
        </button>
      </div>
      <p className="hint radio-from">
        Plays from YouTube, on the official channels.
      </p>
    </main>
  );
}

function Songs({ songs }: { songs: Song[] }) {
  const radio = useRadio();
  // On its way out, this row stays as it was.
  const out = useOut();
  const last = useRef(radio);
  if (!out) last.current = radio;
  const { at, playing } = last.current;
  const root = useRef<HTMLOListElement>(null);

  // The video goes over the artwork of the song that's playing, once its leaf is open.
  const open = useRef<number | null>(null);
  const mine = useRef<HTMLElement | null>(null);
  const seat = useCallback((i: number | null) => {
    open.current = i;
    if (i === null) return sit('turning');
    const leaf = i === last.current.at ? root.current?.children[i] : null;
    mine.current = leaf?.querySelector<HTMLElement>('.seat') ?? null;
    sit(mine.current);
  }, []);
  useEffect(() => () => leave(mine.current), []);

  const { go } = useFold(root, { count: songs.length, ready: true, start: at, shape, onRest: seat });
  // The leaf turns with the song.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (open.current === at) seat(at);
    else go(at);
  }, [at, go, seat]);

  return (
    <ol ref={root} className="folds ranks radio">
      {songs.map((s, i) => (
        <Leaf
          key={s.id}
          song={s}
          on={i === at}
          playing={i === at && playing}
          onOpen={() => (i === at ? go(i) : playAt(i))}
        />
      ))}
    </ol>
  );
}

interface LeafProps {
  song: Song;
  /** The one that's playing, or would be. */
  on: boolean;
  playing: boolean;
  onOpen: () => void;
}

function Leaf({ song, on, playing, onOpen }: LeafProps) {
  const title = useTitle();
  const { open } = useSheet();
  const { entries, setStatus } = useTrack();
  const art = useRef<HTMLDivElement>(null);
  const { show } = song;
  const entry = entries[show.id];
  const S = entry && STATUS[entry.status];
  const settled = useSettled();
  const openShow = () => open(show, art.current, art.current!.closest<HTMLElement>('.leaf'));

  return (
    <li
      className={`leaf${on ? ' on' : ''}`}
      style={tint(show)}
      onPointerDown={() => preload(show.id)}
      onClick={(e) => e.target === e.currentTarget && onOpen()}
    >
      <div ref={art} className="art" data-show={show.id} onClick={openShow}>
        {(on || settled) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="on" src={pic(show.cover)} alt="" fetchPriority={on ? 'high' : undefined} decoding="async" draggable={false} />
        )}
        <div className="seat" />
      </div>
      <div className="pane">
        <header className={song.title.length > LONG ? 'long' : undefined}>
          <p>
            {partOf(song)} of{' '}
            <button type="button" className="link" onClick={openShow}>
              {title(show)}
            </button>
          </p>
          <h3 className="clamp">{song.title}</h3>
          <p>{song.artists}</p>
        </header>
        <div className="controls">
          {on && <Progress />}
          <div className="keys">
            <Keys playing={playing} onPlay={on ? toggle : onOpen} />
            <button
              type="button"
              className="round keep-it"
              aria-label={S ? `${title(show)}: ${S.label}` : `Plan to watch ${title(show)}`}
              title={S ? S.label : 'Plan to watch'}
              disabled={!!S}
              onClick={() => setStatus(show, 'planning')}
            >
              {S ? <S.icon /> : <Bookmark />}
            </button>
          </div>
        </div>
      </div>
      <button type="button" className="spine" aria-label={`Play ${song.title}, from ${title(show)}`} onClick={onOpen}>
        <Bars on={playing} />
        <span>{song.title}</span>
      </button>
    </li>
  );
}
