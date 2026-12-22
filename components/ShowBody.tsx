'use client';

import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Bookmark, Check, ExternalLink, Heart, Minus, PencilLine, Plus } from 'lucide-react';
import { synopsisOf, type AnimeDetail, type Show } from '@/lib/anilist';
import {
  filterExternalLinks,
  formatDateJST,
  formatMediaFormat,
  formatMediaSource,
  formatRelationType,
} from '@/lib/anilist-detail';
import type { AnimeThemes } from '@/lib/jikan';
import { ago, clock, dateIn } from '@/lib/time';
import { hapticMedium } from '@/lib/haptics';
import { useNow } from '@/lib/useNow';
import { useTrack } from '@/lib/useTrack';
import { usePrefs, useTitle } from '@/context/PrefsContext';
import { Covers, Tile } from './Cover';
import { Fold, Keep } from './Keep';
import { LongText } from './LongText';
import { Seg } from './Seg';
import { Slow } from './Slow';
import { STATUSES } from './status';
import { detailOf, preload } from './Sheet';
import { inSeries, OrderBlank, useSeries, WatchOrder } from './WatchOrder';

const SEASONS = { WINTER: 'Winter', SPRING: 'Spring', SUMMER: 'Summer', FALL: 'Fall' };
/** Longer shows open on the stretch around where you are. */
const LONG = 60;
const CAST = 8;

interface More {
  themes: AnimeThemes | null;
  similar: Show[];
}

/** Everything to the right of the artwork. The sheet and the full page both use it. */
export function ShowBody({ show, initial }: { show: Show; initial?: AnimeDetail }) {
  const title = useTitle();
  const { zone, spoilerSafe } = usePrefs();
  const { entries, save, mark, setStatus, drop } = useTrack();
  const now = useNow();
  const entry = entries[show.id];

  const [d, setDetail] = useState<AnimeDetail | null>(initial ?? detailOf(show.id));
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState<More | null>(null);

  const load = () => {
    setFailed(false);
    // In slices, so a show that's still opening keeps moving while its details are drawn.
    preload(show.id).then(
      (detail) => startTransition(() => setDetail(detail)),
      () => setFailed(true),
    );
  };
  useEffect(() => {
    if (!initial) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per show: the parent keys this by id
  }, []);

  const id = d?.id;
  const mal = d?.idMal;
  useEffect(() => {
    if (!id) return;
    let gone = false;
    fetch(`/api/anime/${id}/more?mal=${mal ?? ''}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m: More | null) => {
        if (!gone) startTransition(() => setMore(m));
      })
      .catch(() => {
        /* extras only; the page is complete without them */
      });
    return () => {
      gone = true;
    };
  }, [id, mal]);

  const total = d?.episodes ?? show.episodes ?? entry?.total ?? null;
  const tracked = { ...show, episodes: total };
  const upcoming = d?.nextAiringEpisode ?? null;
  const status = d?.status ?? show.status;
  const format = d?.format ?? show.format;
  const single = format === 'MOVIE' || total === 1;
  const unreleased = status === 'NOT_YET_RELEASED';
  /** The buttons depend on what kind of show it is, so none are drawn until that's known. */
  const sure = !!d || failed || (!entry && !!status && !!format);
  /** How many episodes are out. Null when AniList doesn't say. */
  const aired = !d
    ? null
    : d.status === 'NOT_YET_RELEASED'
      ? 0
      : upcoming && now
        ? upcoming.episode - (upcoming.airingAt > now ? 1 : 0)
        : total;
  const progress = entry?.progress ?? 0;
  const next = progress + 1;
  const canMark = !!d && !single && (aired === null || next <= aired) && (!total || next <= total);

  const series = useSeries(d);
  /** What the watch order doesn't already show. */
  const related = d?.relations.edges.filter((e) =>
    series ? !series.some((p) => p.show.id === e.node.id) : series === null || !inSeries(e.relationType),
  );

  const name = title(show);
  const other = show.title.romaji && show.title.romaji !== name ? show.title.romaji : show.title.english;
  const native = d?.title.native ?? show.title.native;

  return (
    <>
      {!d && !failed && <Slow />}
      <h1>{name}</h1>
      {(other || native) && (
        <p className="s-alt">
          {other && other !== name && <span>{other} </span>}
          {native && native !== name && native !== other && (
            <span className="jp" lang="ja">
              {native}
            </span>
          )}
        </p>
      )}
      <p key={d ? 'known' : 'waiting'} className="s-meta fade">
        {(d &&
          [
              formatMediaFormat(d.format),
              d.season && d.seasonYear && `${SEASONS[d.season]} ${d.seasonYear}`,
              total && total > 1 && `${total} episodes`,
              d.duration,
              d.status === 'CANCELLED' ? 'Cancelled' : d.status === 'HIATUS' && 'On hiatus',
            ]
            .filter(Boolean)
            .join(' / ')) ||
          ' '}
      </p>

      <Keep className="s-act">
        {sure && !entry && single && !unreleased && (
          <button key="done" type="button" className="btn" onClick={() => setStatus(tracked, 'completed')}>
            <Check /> Mark as watched
          </button>
        )}
        {sure && !entry && !single && !unreleased && (
          <button key="start" type="button" className="btn" onClick={() => setStatus(tracked, 'watching')}>
            <Plus /> Start watching
          </button>
        )}
        {sure && !entry && (
          <button
            key="plan"
            type="button"
            className={`btn${unreleased ? '' : ' soft'}`}
            onClick={() => setStatus(tracked, 'planning')}
          >
            <Bookmark /> Plan to watch
          </button>
        )}
        {sure && entry && canMark && (
          <button key="next" type="button" className="btn" onClick={() => mark(tracked, next)}>
            <Check /> Watched Ep {next}
          </button>
        )}
        {sure && entry && single && !unreleased && entry.status !== 'completed' && (
          <button key="done" type="button" className="btn" onClick={() => setStatus(tracked, 'completed')}>
            <Check /> Mark as watched
          </button>
        )}
        {sure && entry && (
          <button
            key="heart"
            type="button"
            className="round"
            aria-pressed={entry.favourite}
            aria-label="Favourite"
            onClick={() => {
              hapticMedium();
              save(show.id, { favourite: !entry.favourite });
            }}
          >
            <Heart />
          </button>
        )}
      </Keep>
      <Fold show={!!entry}>
        <Seg
          label="Status in your list"
          value={entry?.status ?? null}
          options={STATUSES}
          onPick={(s) => s !== entry?.status && setStatus(tracked, s)}
        />
        <Note text={entry?.notes ?? ''} onChange={(notes) => save(show.id, { notes })} />
      </Fold>

      {failed && (
        <section>
          <p className="hint">AniList didn’t answer, so the rest of this page is missing.</p>
          <button type="button" className="more" onClick={load}>
            Try again
          </button>
        </section>
      )}

      {d && !single && (
        <Episodes
          total={total}
          aired={aired}
          progress={progress}
          upcoming={upcoming && now && upcoming.airingAt > now ? upcoming : null}
          onPick={(n) => mark(tracked, n)}
          note={
            upcoming && now && upcoming.airingAt > now
              ? `Ep ${upcoming.episode} airs ${dateIn(upcoming.airingAt, zone, { weekday: 'long', day: 'numeric', month: 'long' })} at ${clock(upcoming.airingAt, zone)}${zone === 'JST' ? ' in Japan' : ''}, ${ago(upcoming.airingAt, now)}.`
              : null
          }
        />
      )}

      {d?.description && (
        <Synopsis text={d.description} hush={spoilerSafe && entry?.status === 'watching'} />
      )}

      <Fold show={!!entry}>
        <Yours
          rewatches={entry?.rewatches ?? 0}
          seen={entry?.status === 'completed'}
          onRewatches={(rewatches) => save(show.id, { rewatches })}
          onDrop={() => drop(tracked)}
        />
      </Fold>

      {d && (
        <Fold show={series !== null}>
          <Section title="Watch order" count="as they came out">
            <Keep className="blend">
              {series ? (
                <div key="order">
                  <WatchOrder id={show.id} parts={series} />
                </div>
              ) : (
                <div key="wait">
                  <OrderBlank count={1 + d.relations.edges.filter((e) => /QUEL$/.test(e.relationType)).length} />
                </div>
              )}
            </Keep>
          </Section>
        </Fold>
      )}

      {d && <Facts d={d} here={now !== null} />}

      {related && related.length > 0 && (
        <Section title="Related">
          <div className="covers">
            {related.slice(0, 12).map(({ relationType, node }) => (
              <Tile
                key={`${relationType}-${node.id}`}
                show={{
                  id: node.id,
                  title: node.title,
                  cover: node.coverImage.extraLarge,
                  color: node.coverImage.color,
                  format: node.format,
                  status: node.status,
                }}
                note={formatRelationType(relationType)}
              />
            ))}
          </div>
        </Section>
      )}

      {d && d.characters.edges.length > 0 && <Cast cast={d.characters.edges} />}

      {more?.themes && <Songs themes={more.themes} />}

      {more && more.similar.length > 0 && (
        <Section title="If you like this">
          <Covers shows={more.similar} />
        </Section>
      )}
    </>
  );
}

function Section({ title, count, dense, children }: { title: string; count?: ReactNode; dense?: boolean; children: ReactNode }) {
  return (
    <section className={dense ? 'annie-dense' : undefined}>
      <h2>
        {title}
        {count != null && <small>{count}</small>}
      </h2>
      {children}
    </section>
  );
}

interface EpisodesProps {
  total: number | null;
  aired: number | null;
  progress: number;
  upcoming: { episode: number; airingAt: number } | null;
  note: string | null;
  onPick: (n: number) => void;
}

function Episodes({ total, aired, progress, upcoming, note, onPick }: EpisodesProps) {
  const { zone } = usePrefs();
  const [all, setAll] = useState(false);

  const known = Math.max(total ?? 0, aired ?? 0, upcoming?.episode ?? 0);
  const last = known || progress + 12;
  const long = last > LONG && !all;
  const from = long ? Math.max(1, Math.min(progress - 5, last - 35)) : 1;
  const to = long ? Math.min(last, from + 35) : last;

  if (aired === 0 && !upcoming && !total) return null;

  return (
    <Section title="Episodes" count={progress ? `${progress}${total ? ` of ${total}` : ''} watched` : undefined}>
      <div className="nums">
        {Array.from({ length: to - from + 1 }, (_, i) => {
          const n = from + i;
          const out = aired === null || n <= aired;
          const seen = n <= progress;
          const when = upcoming?.episode === n ? dateIn(upcoming.airingAt, zone, { weekday: 'short' }) : null;
          return (
            <button
              key={n}
              type="button"
              className={`num${seen ? ' seen' : out && n === progress + 1 && progress > 0 ? ' next' : ''}`}
              disabled={!out && !seen}
              aria-label={`Episode ${n}${seen ? ', watched' : out ? '' : when ? `, airs ${when}` : ', not aired yet'}`}
              // Tapping the last watched one takes it back.
              onClick={() => onPick(n === progress ? n - 1 : n)}
            >
              {n}
              {when && <small>{when}</small>}
            </button>
          );
        })}
      </div>
      {long && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          Show all {last} episodes
        </button>
      )}
      <p className="key">
        {note} {aired !== 0 && 'Tap a number to mark everything up to it as watched.'}
      </p>
    </Section>
  );
}

function Synopsis({ text, hush }: { text: string; hush: boolean }) {
  const clean = useMemo(() => synopsisOf(text), [text]);
  return (
    <Section title="Synopsis" dense>
      <LongText text={clean} hush={hush} />
    </Section>
  );
}

/** One line to yourself. It grows if you need more, and shows under the cover in your library. */
function Note({ text, onChange }: { text: string; onChange: (v: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    el.style.height = '0';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  return (
    <label className="note">
      <PencilLine size={19} aria-hidden />
      <textarea
        ref={box}
        rows={1}
        value={text}
        aria-label="Private note"
        placeholder="A note only you can see"
        enterKeyHint="done"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
    </label>
  );
}

interface YoursProps {
  rewatches: number;
  /** Only something you've finished can be rewatched. */
  seen: boolean;
  onRewatches: (n: number) => void;
  onDrop: () => void;
}

function Yours({ rewatches, seen, onRewatches, onDrop }: YoursProps) {
  return (
    <section className="s-notes">
      <Fold show={seen || rewatches > 0}>
        <div className="line">
          <span>Times rewatched</span>
          <div className="stepper">
            <button
              type="button"
              className="round"
              aria-label="One fewer rewatch"
              disabled={rewatches === 0}
              onClick={() => onRewatches(rewatches - 1)}
            >
              <Minus />
            </button>
            <output>{rewatches}</output>
            <button
              type="button"
              className="round"
              aria-label="One more rewatch"
              onClick={() => onRewatches(rewatches + 1)}
            >
              <Plus />
            </button>
          </div>
        </div>
      </Fold>
      <button type="button" className="more justify-self-start" onClick={onDrop}>
        Remove from my list
      </button>
    </section>
  );
}

/** `here` is false while the server draws the page: it doesn't know what time it is where you are. */
function Facts({ d, here }: { d: AnimeDetail; here: boolean }) {
  const { zone } = usePrefs();
  const studios = d.studios.nodes.filter((s) => s.isAnimationStudio);
  const producers = d.studios.nodes.filter((s) => !s.isAnimationStudio);
  const links = filterExternalLinks(d.externalLinks);
  const start = formatDateJST(d.startDate);
  const end = d.endDate.year ? formatDateJST(d.endDate) : null;
  const next = d.nextAiringEpisode;

  const rows: [string, ReactNode][] = [
    [
      studios.length > 1 ? 'Studios' : 'Studio',
      studios.length > 0 &&
        studios.map((s, i) => (
          <span key={s.id}>
            {i > 0 && ', '}
            <Link href={`/studio/${s.id}`}>{s.name}</Link>
          </span>
        )),
    ],
    [d.status === 'NOT_YET_RELEASED' ? 'Starts' : 'Aired', end && end !== start ? `${start} to ${end}` : start],
    [
      zone === 'JST' ? 'On air in Japan' : 'On air, your time',
      d.status === 'RELEASING' &&
        next &&
        (here ? (
          <span className="fade">
            {`${dateIn(next.airingAt, zone, { weekday: 'long' })}s at ${clock(next.airingAt, zone)}`}
          </span>
        ) : (
          '\u00a0'
        )),
    ],
    ['Based on', d.source && formatMediaSource(d.source)],
    ['Genres', d.genres.join(', ')],
    ['Producers', producers.map((s) => s.name).join(', ')],
  ];

  return (
    <Section title="Details" dense>
      <dl className="facts">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {links.length > 0 && (
        <div className="chips mt-5">
          {links.map((l) => (
            <a key={l.url} className="chip" href={l.url} target="_blank" rel="noopener noreferrer">
              {l.site}
              <ExternalLink size={16} aria-hidden />
            </a>
          ))}
        </div>
      )}
    </Section>
  );
}

function Portrait({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="pic" src={src} alt="" loading="lazy" /> : <span className="pic" />;
}

function Cast({ cast }: { cast: AnimeDetail['characters']['edges'] }) {
  const [all, setAll] = useState(false);
  return (
    <Section title="Characters and cast">
      <ul className="cast">
        {(all ? cast : cast.slice(0, CAST)).map(({ node, voiceActors: [va] }) => (
          <li key={node.id}>
            <Link href={`/character/${node.id}`}>
              <Portrait src={node.image.large} />
              <span className="clamp">{node.name.full}</span>
            </Link>
            {va && (
              <Link href={`/staff/${va.id}`}>
                <Portrait src={va.image.large} />
                <span className="clamp">{va.name.full}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
      {!all && cast.length > CAST && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          Show all {cast.length}
        </button>
      )}
    </Section>
  );
}

function Songs({ themes }: { themes: AnimeThemes }) {
  const songs = [...themes.openings, ...themes.endings];
  if (songs.length === 0) return null;
  return (
    <Section title="Theme songs" dense>
      <ul className="songs">
        {songs.map((s) => (
          <li key={s.slug}>
            <span>{s.slug}</span>
            <div>
              {s.songTitle}
              {s.artists.length > 0 && <span> by {s.artists.join(', ')}</span>}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
