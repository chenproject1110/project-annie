'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { useTitle } from '@/context/PrefsContext';
import { Springs } from '@/lib/motion';
import { pic } from '@/lib/pic';
import { giveBox, stop, toggle, useRadio } from '@/lib/radio';
import { tint } from '@/lib/tint';
import { Peep } from './Friend';
import { Bars, Keys, Progress } from './RadioKeys';

/**
 * The radio's one video. On the radio's page it lies over the artwork of the leaf that's playing;
 * anywhere else that leaf comes along, small, in the corner, with Annie looking over it. The video
 * never leaves its place in the document, because a frame that's moved to another element starts
 * over, so it flies between the two instead.
 */
export function RadioScreen() {
  const { songs, at, on, playing, waiting, seen, seat } = useRadio();
  const here = usePathname() === '/radio';
  const title = useTitle();
  const song = songs[at];
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLDivElement>(null);
  const tube = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    giveBox(tube.current);
    return () => giveBox(null);
  }, []);

  const flight = useRef<Springs<{ x: number; y: number; w: number }>>();
  const place = !song ? 'off' : here && seat ? (seat === 'turning' ? 'turning' : 'seat') : on ? 'corner' : 'off';

  useLayoutEffect(() => {
    const el = root.current!;
    const was = el.dataset.spot;
    const up = el.hasAttribute('data-up');
    // While the leaves turn it's out of the way, unless it's in the corner already.
    const spot = place === 'seat' || place === 'corner' ? place : was;
    const show = place === 'turning' ? up && spot === 'corner' : place !== 'off';
    const from = video.current!.getBoundingClientRect();

    if (spot) el.dataset.spot = spot;
    el.toggleAttribute('data-up', show);
    document.documentElement.toggleAttribute('data-radio', show && spot === 'corner');
    const leaf = seat instanceof HTMLElement ? seat : null;
    if (place === 'seat') lay(el, leaf!);

    const fly = (flight.current ??= new Springs(
      { x: 0, y: 0, w: 1 },
      {
        response: 0.5,
        damping: 0.9,
        on: ({ x, y, w }) => {
          const full = video.current?.offsetWidth || 1;
          el.style.transform = x || y || w !== full ? `translate3d(${x}px,${y}px,0) scale(${w / full})` : '';
        },
      },
    ));
    if (was !== spot) {
      el.style.transform = '';
      const view = video.current!;
      const w = view.offsetWidth;
      // From middle to middle: that's where the picture is, whatever black there is around it.
      el.style.transformOrigin = `${view.offsetLeft + w / 2}px ${view.offsetTop + view.offsetHeight / 2}px`;
      if (up && show && from.width) {
        const to = view.getBoundingClientRect();
        fly.set({
          x: from.left + from.width / 2 - to.left - to.width / 2,
          y: from.top + from.height / 2 - to.top - to.height / 2,
          w: from.width,
        });
        fly.to({ x: 0, y: 0, w });
      } else fly.set({ x: 0, y: 0, w });
    }

    if (place !== 'seat') return;
    // The window or the page above it can change size under a playing song.
    const watch = new ResizeObserver(() => lay(el, leaf!));
    for (const x of [leaf!, leaf!.closest('.folds')!, document.body]) watch.observe(x);
    return () => watch.disconnect();
  }, [place, seat]);

  return (
    <aside
      ref={root}
      className={`radio-screen${seen ? ' seen' : ''}`}
      aria-label="ANNIE Radio"
      style={song && tint(song.show)}
    >
      <div className="shell">
        <div ref={video} className="view">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {song && <img src={pic(song.show.cover)} alt="" />}
          <div ref={tube} className="tube" />
        </div>
        {song && (
          <div className="under">
            <div>
              <Link href="/radio" className="home">
                <Bars on={playing && !waiting} />
                <span>Radio</span>
              </Link>
              <button type="button" className="round" aria-label="Turn the radio off" onClick={stop}>
                <X />
              </button>
            </div>
            <Link href="/radio">
              <b className="clamp">{song.title}</b>
              <small>{title(song.show)}</small>
            </Link>
            <Progress />
            <div className="keys">
              <Keys playing={playing} onPlay={toggle} />
            </div>
          </div>
        )}
      </div>
      <Peep mood={!playing ? 'asleep' : waiting ? 'looking' : 'listening'} size={78} up={place === 'corner'} />
    </aside>
  );
}

/** Lays it over the leaf's artwork. Counted from the page's own layout, which an entrance doesn't change. */
function lay(el: HTMLElement, seat: HTMLElement) {
  const leaf = seat.closest<HTMLElement>('.leaf');
  if (!leaf?.isConnected) return;
  const w = seat.offsetWidth;
  const h = seat.offsetHeight;
  let x = 0;
  let y = 0;
  for (let o: HTMLElement | null = seat; o && o !== leaf; o = o.offsetParent as HTMLElement | null) {
    x += o.offsetLeft;
    y += o.offsetTop;
  }
  // Where it meets the leaf's round corners, it's just as round.
  const [l, t, r, b] = [x < 1, y < 1, x + w > leaf.offsetWidth - 1, y + h > leaf.offsetHeight - 1];
  el.style.setProperty('--r', [t && l, t && r, b && r, b && l].map((c) => (c ? '34px' : '0')).join(' '));

  const turned = new DOMMatrix(leaf.style.transform);
  x += turned.m41;
  y += turned.m42;
  for (let o: HTMLElement | null = leaf; o; o = o.offsetParent as HTMLElement | null) {
    x += o.offsetLeft;
    y += o.offsetTop;
  }
  el.style.setProperty('--x', `${x}px`);
  el.style.setProperty('--y', `${y}px`);
  el.style.setProperty('--w', `${w}px`);
  el.style.setProperty('--h', `${h}px`);
}
