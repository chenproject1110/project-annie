'use client';

import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { AnimeDetail } from '@/lib/anilist';
import { formatMediaFormat } from '@/lib/anilist-detail';
import { pic } from '@/lib/pic';
import type { Part } from '@/lib/series';
import { tint } from '@/lib/tint';
import { useList, type Entry } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { Cover } from './Cover';
import { Keep } from './Keep';
import { preload, useSheet } from './Sheet';

/** More seasons than this start out as the stretch around the one you're on. */
const FEW = 7;

/** Every part of a series shares one answer, so moving along it never waits. */
const known = new Map<number, Part[]>();
const asked = new Map<number, Promise<Part[]>>();

function askSeries(id: number): Promise<Part[]> {
  let p = asked.get(id);
  if (!p) {
    p = fetch(`/api/anime/${id}/series`).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const parts = (await r.json()) as Part[];
      known.set(id, parts);
      for (const { show } of parts) known.set(show.id, parts);
      return parts;
    });
    asked.set(id, p);
    p.catch(() => asked.delete(id));
  }
  return p;
}

const SERIES = ['PREQUEL', 'SEQUEL', 'PARENT', 'SIDE_STORY'];
export const inSeries = (type: string) => SERIES.includes(type);

/** The parts of the series `d` belongs to: undefined while they're on their way, null when there's no order to show. */
export function useSeries(d: AnimeDetail | null): Part[] | null | undefined {
  const id = d?.id;
  const linked = !!d?.relations.edges.some((e) => inSeries(e.relationType));
  /** Certain to be a series; a side story alone may not be. */
  const sure = !!d?.relations.edges.some((e) => e.relationType === 'PREQUEL' || e.relationType === 'SEQUEL');
  const [parts, setParts] = useState<Part[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!id || !linked) return;
    let gone = false;
    askSeries(id).then(
      (p) => !gone && setParts(p),
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [id, linked]);
  if (!id || !linked) return null;
  const list = known.get(id) ?? parts;
  if (list) return list.length > 1 ? list : null;
  return sure && !failed ? undefined : null;
}

const said = (entry: Entry | undefined, total: number | null) => {
  if (!entry) return null;
  if (entry.status === 'completed') return 'watched';
  if (entry.status === 'planning') return 'on your plan';
  if (entry.status === 'dropped') return 'dropped';
  return `at Ep ${entry.progress}${total ? ` of ${total}` : ''}`;
};

/** A date as far as it's known: 20261223, or 20261299 without a day. */
const yearOf = (date: number | null) => (date ? String(Math.floor(date / 10_000)) : null);

/** The whole series as a path, with where you are on it and what's next. */
export function WatchOrder({ id, parts }: { id: number; parts: Part[] }) {
  const { entries } = useList();
  const [all, setAll] = useState(false);

  const main = parts.filter((p) => p.main);
  const number = new Map(main.map((p, i) => [p.show.id, i + 1]));
  const statusOf = (p: Part) => entries[p.show.id]?.status;
  const seen = main.reduce((at, p, i) => (statusOf(p) === 'completed' ? i : at), -1);
  /** The one you're in the middle of, or else the first after the last you finished. */
  const next =
    main.find((p) => statusOf(p) === 'watching' || statusOf(p) === 'paused') ??
    main.slice(seen + 1).find((p) => statusOf(p) !== 'completed' && statusOf(p) !== 'dropped');
  const started = main.some((p) => statusOf(p) && statusOf(p) !== 'planning');

  const here = Math.max(0, main.findIndex((p) => p.show.id === id));
  const from = Math.max(0, Math.min(here - Math.floor(FEW / 2), main.length - FEW));
  const near = new Set(main.slice(from, from + FEW).map((p) => p.show.id));
  // One you're looking at, or have seen, is never left out.
  const list = all ? parts : parts.filter((p) => near.has(p.show.id) || p.show.id === id);
  const extras = parts.length - main.length;

  return (
    <>
      <Keep className="order">
        {list.map((p) => (
          <Stop
            key={p.show.id}
            part={p}
            number={number.get(p.show.id) ?? null}
            entry={entries[p.show.id]}
            tag={
              p.show.id === id
                ? 'This one'
                : p !== next
                  ? null
                  : p.show.status === 'NOT_YET_RELEASED'
                    ? 'Coming next'
                    : started
                      ? 'Next for you'
                      : 'Start here'
            }
            here={p.show.id === id}
          />
        ))}
      </Keep>
      {list.length < parts.length && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          {near.size < main.length ? `Show all ${parts.length}` : `Show ${extras} ${extras === 1 ? 'extra' : 'extras'}`}
          {near.size < main.length && extras > 0 && `, ${extras} of them ${extras === 1 ? 'an extra' : 'extras'}`}
        </button>
      )}
    </>
  );
}

interface StopProps {
  part: Part;
  /** Its place in the story; extras have none. */
  number: number | null;
  entry: Entry | undefined;
  tag: string | null;
  here: boolean;
}

function Stop({ part: { show, date }, number, entry, tag, here }: StopProps) {
  const title = useTitle();
  const { open } = useSheet();
  const row = useRef<HTMLDivElement>(null);
  const total = show.episodes ?? null;
  const done = entry?.status === 'completed';
  return (
    <div
      ref={row}
      className={`stop${here ? ' here' : ''}${number ? '' : ' extra'}${done ? ' done' : ''}`}
      style={tint(show)}
      onPointerDown={here ? undefined : () => preload(show.id)}
      onClick={(e) => {
        if (here || (e.target as Element).closest('a')) return;
        open(show, row.current!.querySelector<HTMLElement>('.cover'));
      }}
    >
      <span className="no">{done ? <Check aria-label="Watched" /> : number}</span>
      {here ? (
        <span className="cover" style={{ backgroundImage: `url("${pic(show.cover, 256)}")` }} />
      ) : (
        <Cover show={show} />
      )}
      <div>
        <b className="clamp">{title(show)}</b>
        <small>
          {[
            !number && "Extra",
            show.format && formatMediaFormat(show.format),
            total && total > 1 && `${total} episodes`,
            yearOf(date) ?? 'date to come',
            said(entry, total),
          ]
            .filter(Boolean)
            .join(', ')}
        </small>
      </div>
      {tag && <em>{tag}</em>}
    </div>
  );
}

/** Holds the section's place while the series is on its way. */
export function OrderBlank({ count }: { count: number }) {
  return (
    <div className="order" aria-busy>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="stop blank">
          <span className="no" />
          <span className="cover" />
          <div />
        </div>
      ))}
    </div>
  );
}
