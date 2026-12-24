'use client';

import { useRef, useState } from 'react';
import { Bookmark } from 'lucide-react';
import type { Ranked } from '@/lib/home';
import { clamp } from '@/lib/motion';
import { pic } from '@/lib/pic';
import { useSettled } from '@/lib/settled';
import { tint } from '@/lib/tint';
import { useFold } from '@/lib/useFold';
import { useHover } from '@/lib/useHover';
import { useTrack } from '@/lib/useTrack';
import { useTitle } from '@/context/PrefsContext';
import { Keep } from './Keep';
import { preload, useSheet } from './Sheet';
import { STATUS } from './status';

const shape = (w: number, h: number) => {
  const v = innerWidth < 720;
  return v ? { v, gap: 6, n: 52, aw: w * 0.42 } : { v, gap: 8, n: clamp(w * 0.056, 52, 84), aw: h * 0.74 };
};

/** A top list, folded like the week: first place is open, the rest are a touch away. */
export function Ranks({ name, shows }: { name: string; shows: Ranked[] }) {
  const root = useRef<HTMLOListElement>(null);
  const fold = useFold(root, { name, count: shows.length, ready: true, start: 0, shape });
  useHover(root, fold);

  return (
    <ol ref={root} className="folds ranks">
      {shows.map((s, i) => (
        <Place key={s.id} show={s} rank={i + 1} onOpen={() => fold.go(i)} />
      ))}
    </ol>
  );
}

function Place({ show, rank, onOpen }: { show: Ranked; rank: number; onOpen: () => void }) {
  const title = useTitle();
  const { open } = useSheet();
  const { entries, setStatus } = useTrack();
  const art = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const settled = useSettled();
  const entry = entries[show.id];
  const S = entry && STATUS[entry.status];
  const openShow = () => open(show, art.current, art.current!.closest<HTMLElement>('.leaf'));

  return (
    <li
      className="leaf"
      style={tint(show)}
      onPointerDown={() => preload(show.id)}
      onPointerEnter={() => setNear(true)}
      // Folded, everything inside is inert, so a tap anywhere on the strip lands here.
      onClick={(e) => e.target === e.currentTarget && onOpen()}
    >
      <div ref={art} className="art" data-show={show.id} onClick={openShow}>
        {settled && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="on" src={pic(show.cover)} alt="" loading={near ? 'eager' : 'lazy'} decoding="async" draggable={false} />
        )}
      </div>
      <div className="pane">
        <header>
          <b className="rank">{rank}</b>
          <h3>
            <button type="button" className="clamp" onClick={openShow}>
              {title(show)}
            </button>
          </h3>
          <p>{[show.studio, show.episodes && show.episodes > 1 && `${show.episodes} eps`].filter(Boolean).join(', ')}</p>
          <p>{show.genres.join(', ')}</p>
        </header>
        <Keep className="swap">
          {S ? (
            <p key="on" className="on-list">
              <S.icon size={18} aria-hidden />
              {S.label}
            </p>
          ) : (
            <button
              key="plan"
              type="button"
              className="btn"
              aria-label={`Plan to watch ${title(show)}`}
              onClick={() => setStatus(show, 'planning')}
            >
              <Bookmark aria-hidden /> Plan to watch
            </button>
          )}
        </Keep>
      </div>
      <button type="button" className="spine" aria-label={`Number ${rank}, ${title(show)}`} onClick={onOpen}>
        <b>{rank}</b>
        <span>{title(show)}</span>
      </button>
    </li>
  );
}
