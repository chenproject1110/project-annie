'use client';

import type { ReactNode, SyntheticEvent } from 'react';
import { Heart } from 'lucide-react';
import type { Show } from '@/lib/anilist';
import { tint } from '@/lib/tint';
import { useList } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { Keep } from './Keep';
import { preload, useSheet } from './Sheet';
import { STATUS } from './status';

interface CoverProps {
  show: Show;
  /** The surface the sheet should grow out of, if it's bigger than the cover. */
  within?: string;
  children?: ReactNode;
}

/** Artwork that isn't here yet fades in when it is. */
const waitFor = (img: HTMLImageElement | null) => {
  if (img && !img.complete) img.classList.add('wait');
};
const arrived = (e: SyntheticEvent<HTMLImageElement>) => e.currentTarget.classList.remove('wait');

/** A show's artwork. Tapping it opens the show from right where it sits; it's still a real link. */
export function Cover({ show, within, children }: CoverProps) {
  const { open } = useSheet();
  const title = useTitle();
  // AniList serves the same picture at 230 and 460 px wide.
  const small = show.cover.replace('/cover/large/', '/cover/medium/');

  return (
    <a
      href={`/anime/${show.id}`}
      className="cover"
      style={tint(show)}
      aria-label={title(show)}
      draggable={false}
      onPointerDown={() => preload(show.id)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        open(show, e.currentTarget, within ? e.currentTarget.closest<HTMLElement>(within) : null);
      }}
    >
      {show.cover && (
        // eslint-disable-next-line @next/next/no-img-element -- AniList's CDN already sizes these
        <img
          ref={waitFor}
          onLoad={arrived}
          onError={arrived}
          src={show.cover}
          srcSet={small === show.cover ? undefined : `${small} 230w, ${show.cover} 460w`}
          sizes="(max-width: 719px) 32vw, 190px"
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      )}
      {children}
    </a>
  );
}

/** Cover, title and one line of context, with your place in the show marked on the art. */
export function Tile({ show, note, portrait }: { show: Show; note?: ReactNode; portrait?: string | null }) {
  const title = useTitle();
  const entry = useList().entries[show.id];
  const S = entry && STATUS[entry.status];
  const total = entry?.total ?? show.episodes;

  return (
    <div className={`tile${portrait ? ' who' : ''}`}>
      <Cover show={show}>
        {S && (
          <span className="mark">
            <S.icon aria-hidden />
            {entry.status === 'watching' || entry.status === 'paused'
              ? `${entry.progress}${total ? ` / ${total}` : ''}`
              : S.label}
          </span>
        )}
        {entry?.favourite && (
          <span className="heart">
            <Heart aria-label="Favourite" />
          </span>
        )}
      </Cover>
      {portrait && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="portrait" src={portrait} alt="" loading="lazy" draggable={false} />
      )}
      <p className="clamp">{title(show)}</p>
      {note && <small>{note}</small>}
    </div>
  );
}

interface CoversProps {
  shows: Show[];
  note?: (s: Show) => ReactNode;
  /** What to say when there are none. */
  empty?: string;
}

/** A grid of covers. When it changes, the covers glide to their new places. */
export function Covers({ shows, note, empty }: CoversProps) {
  return (
    <Keep className="covers">
      {shows.length === 0 && empty && (
        <p key="empty" className="hint">
          {empty}
        </p>
      )}
      {shows.map((s) => (
        <div key={s.id} className="cell">
          <Tile
            show={s}
            note={note ? note(s) : [s.studio, s.episodes && s.episodes > 1 && `${s.episodes} eps`].filter(Boolean).join(', ')}
          />
        </div>
      ))}
    </Keep>
  );
}
