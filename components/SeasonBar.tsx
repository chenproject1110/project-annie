'use client';

import { useEffect, useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, GalleryHorizontalEnd, Search, SlidersHorizontal, X } from 'lucide-react';
import { searchStudios, type Season } from '@/lib/anilist';
import { FIRST_YEAR, seasonLabel, SEASONS, viewQuery, type SeasonView } from '@/lib/seasons';
import { Keep } from './Keep';
import { Menu } from './Menu';
import { Panel } from './Panel';
import { Quote } from './Quote';
import { Seg } from './Seg';
import { Slow } from './Slow';

const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror',
  'Mahou Shoujo', 'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance',
  'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
];

const FORMATS = [
  { id: 'TV', label: 'TV' },
  { id: 'TV_SHORT', label: 'TV short' },
  { id: 'MOVIE', label: 'Movie' },
  { id: 'OVA', label: 'OVA' },
  { id: 'ONA', label: 'ONA' },
  { id: 'SPECIAL', label: 'Special' },
  { id: 'MUSIC', label: 'Music' },
];

interface SeasonBarProps {
  view: SeasonView;
  now: { season: Season; year: number };
  children: ReactNode;
}

const toggled = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** The controls above a season's grid. They answer at once; the grid follows. */
export function SeasonBar({ view, now, children }: SeasonBarProps) {
  const router = useRouter();
  const [loading, start] = useTransition();
  const [v, setV] = useState(view);
  const [open, setOpen] = useState(false);

  // Back and forward change the page from outside.
  const key = JSON.stringify(view);
  useEffect(() => setV(JSON.parse(key) as SeasonView), [key]);

  const go = (patch: Partial<SeasonView>) => {
    const next = { ...v, ...patch };
    setV(next);
    start(() => router.replace(`/browse?${viewQuery(next)}`, { scroll: false }));
  };

  const years = Array.from({ length: now.year + 2 - FIRST_YEAR }, (_, i) => {
    const year = now.year + 1 - i;
    return { id: year, label: String(year) };
  });

  const active = [
    ...(v.studio ? [{ id: 'studio', label: v.studio, off: () => go({ studio: null }) }] : []),
    ...v.formats.map((f) => ({
      id: f,
      label: FORMATS.find((x) => x.id === f)?.label ?? f,
      off: () => go({ formats: toggled(v.formats, f) }),
    })),
    ...v.genres.map((g) => ({ id: g, label: g, off: () => go({ genres: toggled(v.genres, g) }) })),
  ];

  return (
    <>
      <header className="season-head">
        <div>
          <h1 className="title">
            {seasonLabel(v.season)} {v.year}
          </h1>
          <Quote />
        </div>
        <div className="season-pick">
          <div className="year" role="group" aria-label="Year">
            <button
              type="button"
              className="round"
              aria-label="Previous year"
              disabled={v.year <= FIRST_YEAR}
              onClick={() => go({ year: v.year - 1 })}
            >
              <ChevronLeft />
            </button>
            <Menu label="Year" value={v.year} options={years} columns={4} onPick={(year) => go({ year })} />
            <button
              type="button"
              className="round"
              aria-label="Next year"
              disabled={v.year > now.year}
              onClick={() => go({ year: v.year + 1 })}
            >
              <ChevronRight />
            </button>
          </div>
          <Seg label="Season" value={v.season} options={SEASONS} onPick={(season) => go({ season })} />
        </div>
      </header>

      <Keep className="season-bar">
        <button key="filters" type="button" className="chip" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <SlidersHorizontal size={18} aria-hidden /> Filters
        </button>
        <Link key="swipe" href={`/browse/swipe?${viewQuery(v)}`} className="chip">
          <GalleryHorizontalEnd size={18} aria-hidden /> Swipe through
        </Link>
        {(v.season !== now.season || v.year !== now.year) && (
          <button key="now" type="button" className="chip" onClick={() => go(now)}>
            Back to this season
          </button>
        )}
        {active.map((a) => (
          <button key={a.id} type="button" className="chip on" aria-label={`Remove ${a.label}`} onClick={a.off}>
            {a.label} <X size={17} aria-hidden />
          </button>
        ))}
      </Keep>

      <Keep>{open && <Filters key="panel" v={v} go={go} onClose={() => setOpen(false)} />}</Keep>

      <div className="season-grid" style={{ opacity: loading ? 0.45 : 1 }} aria-busy={loading}>
        {children}
        {loading && <Slow />}
      </div>
    </>
  );
}

interface FiltersProps {
  v: SeasonView;
  go: (patch: Partial<SeasonView>) => void;
  onClose: () => void;
}

function Filters({ v, go, onClose }: FiltersProps) {
  const [q, setQ] = useState('');
  const [studios, setStudios] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    if (!q.trim()) return setStudios([]);
    let gone = false;
    const id = setTimeout(() => searchStudios(q).then((s) => !gone && setStudios(s)), 300);
    return () => {
      gone = true;
      clearTimeout(id);
    };
  }, [q]);

  const count = v.genres.length + v.formats.length + (v.studio ? 1 : 0);

  return (
    <Panel label="Filters" className="filters" onClose={onClose}>
      <div>
        <h3>Format</h3>
        <div className="chips">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="chip"
              aria-pressed={v.formats.includes(f.id)}
              onClick={() => go({ formats: toggled(v.formats, f.id) })}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3>Genre</h3>
        <div className="chips">
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              className="chip"
              aria-pressed={v.genres.includes(g)}
              onClick={() => go({ genres: toggled(v.genres, g) })}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3>Studio</h3>
        {v.studio ? (
          <button type="button" className="chip on" onClick={() => go({ studio: null })}>
            {v.studio} <X size={17} aria-hidden />
          </button>
        ) : (
          <>
            <label className="find">
              <span className="vh">Find a studio</span>
              <Search size={20} aria-hidden />
              <input value={q} placeholder="Find a studio" onChange={(e) => setQ(e.target.value)} />
            </label>
            {studios.length > 0 && (
              <div className="chips mt-3">
                {studios.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setQ('');
                      go({ studio: s.name });
                    }}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <div className="flex gap-2.5">
        <button type="button" className="btn flex-1" onClick={onClose}>
          Done
        </button>
        {count > 0 && (
          <button
            type="button"
            className="btn soft"
            onClick={() => go({ genres: [], formats: [], studio: null })}
          >
            Clear all
          </button>
        )}
      </div>
    </Panel>
  );
}
