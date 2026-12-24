'use client';

import type { CSSProperties } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { clamp } from '@/lib/motion';
import { seek, skip, useRadio } from '@/lib/radio';
import { Keep } from './Keep';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Back, play and next. */
export function Keys({ playing, onPlay }: { playing: boolean; onPlay: () => void }) {
  return (
    <>
      <button type="button" className="round skip" aria-label="Back" onClick={() => skip(-1)}>
        <SkipBack />
      </button>
      <button type="button" className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={onPlay}>
        <Keep className="swap">
          {playing ? <Pause key="pause" fill="currentColor" /> : <Play key="play" fill="currentColor" />}
        </Keep>
      </button>
      <button type="button" className="round skip" aria-label="Next song" onClick={() => skip(1)}>
        <SkipForward />
      </button>
    </>
  );
}

/** Three bars that move while there's music. */
export function Bars({ on }: { on: boolean }) {
  return (
    <b className={`bars${on ? ' on' : ''}`} aria-hidden>
      <i />
      <i />
      <i />
    </b>
  );
}

/** How far the song is, and a way to get elsewhere in it. */
export function Progress() {
  const { time, long, playing, waiting } = useRadio();
  const done = long ? clamp(time / long, 0, 1) : 0;
  return (
    <div className={`line${playing && waiting ? ' waiting' : ''}`} style={{ '--done': done } as CSSProperties}>
      <input
        type="range"
        min={0}
        max={Math.max(1, Math.round(long))}
        value={Math.round(time)}
        aria-label="Place in the song"
        aria-valuetext={`${clock(time)} of ${clock(long)}`}
        onChange={(e) => seek(Number(e.target.value))}
      />
      <span>{clock(time)}</span>
      <span>{long ? clock(long) : ''}</span>
    </div>
  );
}
