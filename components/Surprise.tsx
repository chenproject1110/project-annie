'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Dices, X } from 'lucide-react';
import { hasRoom, synopsisOf } from '@/lib/anilist';
import { formatMediaFormat } from '@/lib/anilist-detail';
import type { Title } from '@/lib/catalogue';
import { hapticLight } from '@/lib/haptics';
import { Springs } from '@/lib/motion';
import { pic } from '@/lib/pic';
import { deal, fillHats, small, take, type From } from '@/lib/surprise';
import { tint } from '@/lib/tint';
import { useCatalogue } from '@/lib/useCatalogue';
import { useTrack } from '@/lib/useTrack';
import { useTitle } from '@/context/PrefsContext';
import { Friend } from './Friend';
import { Keep } from './Keep';
import { Seg } from './Seg';
import { preload, useSheet } from './Sheet';
import { STATUS } from './status';

const FROM: { id: From; label: string }[] = [
  { id: 'any', label: 'Anything' },
  { id: 'taste', label: 'My taste' },
  { id: 'plan', label: 'My plan' },
];
/** The last one drawn, so coming back from its page finds it here. */
let last: { pick: Title; from: From } | null = null;
export const hasSurprise = () => last !== null;

interface Slide {
  key: number;
  show: Title;
  /** One it stops on, so it's seen up close. */
  stop?: boolean;
}

/** Can't choose? The covers spin like a reel and stop on one. Each new `turn` is another spin. */
export function Surprise({ turn, onClose }: { turn: number; onClose: () => void }) {
  const catalogue = useCatalogue();
  const { entries, setStatus } = useTrack();
  const { open } = useSheet();
  const title = useTitle();

  const [from, setFrom] = useState<From>(last?.from ?? 'any');
  /** Top to bottom, with one more than it needs: it runs a little past its mark and comes back. */
  const [strip, setStrip] = useState<Slide[]>(last ? [{ key: 0, show: last.pick, stop: true }] : []);
  const [pick, setPick] = useState<Title | null>(last?.pick ?? null);
  const spinning = useRef(false);
  /** Where to draw from, also when that's changed while it spins. */
  const want = useRef(from);

  const hats = useMemo(() => (catalogue ? fillHats(catalogue, entries) : null), [catalogue, entries]);
  const options = FROM.filter((f) => hats?.[f.id]?.titles.length);

  /* ---- the reel ---- */

  const reel = useRef<HTMLDivElement>(null);
  const spring = useRef<Springs<{ y: number }>>();
  const count = useRef(1);
  const landed = useRef<() => void>(() => {});
  if (!spring.current) {
    spring.current = new Springs(
      { y: 0 },
      {
        response: 1.25,
        damping: 0.8,
        eps: 0.002,
        on: ({ y }) => {
          const el = reel.current?.firstElementChild as HTMLElement | undefined;
          if (el) el.style.transform = `translate3d(0,${(-y * 100) / count.current}%,0)`;
          if (y > count.current - 2.4) landed.current();
        },
      },
    );
  }
  useEffect(() => () => spring.current!.stop(), []);

  const spin = useCallback(
    async (where: From) => {
      want.current = where;
      if (spinning.current) return;
      const drawn = take(where, hats?.[where]);
      if (!drawn) return;
      const { next } = drawn;
      spinning.current = true;
      hapticLight();
      setPick(null);
      await drawn.ready;
      const passing = drawn.passing();
      landed.current = () => {
        landed.current = () => {};
        spinning.current = false;
        if (want.current !== where) {
          again.current(want.current);
          return;
        }
        last = { pick: next, from: where };
        setPick(next);
        deal(where, hats?.[where]);
      };
      setStrip((old) => {
        const now = old.length > 1 ? old[old.length - 2] : old[0];
        const key = (now?.key ?? 0) + 1;
        // It starts on the one that's showing, which stays the same picture on the page.
        const rest: Omit<Slide, 'key'>[] = [
          ...passing.map((show) => ({ show })),
          { show: next, stop: true },
          { show: passing[0] ?? next },
        ];
        return [...(now ? [now] : []), ...rest.map((slide, i) => ({ ...slide, key: key + i }))];
      });
    },
    [hats],
  );
  const again = useRef(spin);
  again.current = spin;

  useLayoutEffect(() => {
    if (strip.length < 2) return;
    count.current = strip.length;
    spring.current!.set({ y: 0 });
    spring.current!.to({ y: strip.length - 2 });
  }, [strip]);

  // The button that opened this is also a way to spin it again.
  const turned = useRef(0);
  useEffect(() => {
    if (!hats || turned.current === turn) return;
    turned.current = turn;
    if (turn) spin(from);
  }, [turn, hats, from, spin]);

  /* ---- what it's about ---- */

  const [about, setAbout] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!pick) return;
    let gone = false;
    // Only for one that's being looked at, not for every spin.
    const wait = setTimeout(() => {
      if (!hasRoom()) return;
      preload(pick.id).then(
        (d) => !gone && d.description && setAbout({ id: pick.id, text: synopsisOf(d.description) }),
        () => {},
      );
    }, 900);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [pick]);

  const why = pick ? (hats?.[from]?.why(pick) ?? []) : [];
  const entry = pick && entries[pick.id];
  const S = entry && STATUS[entry.status];
  const openIt = () => pick && open(pick, reel.current);

  return (
    <section className="surprise" aria-label="Surprise me" style={pick ? tint(pick) : undefined}>
      <div
        ref={reel}
        className={`reel${strip.length ? '' : ' empty'}`}
        data-show={pick?.id}
        onClick={openIt}
        onPointerDown={() => pick && preload(pick.id)}
      >
        <div>
          {strip.map(({ key, show, stop }) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={key}
              src={stop ? pic(show.cover) : small(show)}
              // Until the sharp one is here.
              style={stop ? { backgroundImage: `url("${small(show)}")` } : undefined}
              alt=""
              decoding="sync"
              draggable={false}
            />
          ))}
        </div>
      </div>

      <div className="about">
        {options.length > 1 && (
          <Seg
            label="Pick from"
            value={from}
            options={options}
            onPick={(f) => {
              setFrom(f);
              spin(f);
            }}
          />
        )}
        <div role="status">
          <Keep className="blend">
            {pick && (
              <div key={pick.id}>
                <h2 className="clamp">{title(pick)}</h2>
                <p>
                  {[
                    pick.year,
                    pick.format && formatMediaFormat(pick.format),
                    pick.episodes && pick.episodes > 1 && `${pick.episodes} episodes`,
                    pick.studio,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                <p>{why.length ? `You like ${why.slice(0, 2).join(' and ')}` : pick.genres.slice(0, 3).join(', ')}</p>
                {about?.id === pick.id && <p className="gist fade">{about.text}</p>}
              </div>
            )}
          </Keep>
        </div>
        <div className="acts">
          <button type="button" className="btn" onClick={() => spin(from)}>
            <Dices aria-hidden /> Spin again
          </button>
          <Keep className="swap">
            {S ? (
              <p key="on" className="on-list">
                <S.icon size={18} aria-hidden /> {S.label}
              </p>
            ) : (
              <button
                key="plan"
                type="button"
                className="btn soft"
                disabled={!pick}
                onClick={() => pick && setStatus(pick, 'planning')}
              >
                <Bookmark aria-hidden /> Plan to watch
              </button>
            )}
          </Keep>
        </div>
      </div>

      <Friend mood={pick ? 'wow' : 'looking'} size={104} />

      <button
        type="button"
        className="round close"
        aria-label="Close"
        onClick={() => {
          last = null;
          onClose();
        }}
      >
        <X />
      </button>
    </section>
  );
}
