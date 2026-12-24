import { useSyncExternalStore } from 'react';
import { toast } from '@/components/Toaster';
import type { Entries } from '@/context/ListContext';
import type { Catalogue, Title } from './catalogue';
import { readMood } from './moods';
import { settled } from './settled';

/**
 * ANNIE Radio: openings and endings, seven at a time. It lives outside the pages, so the music goes
 * on when you leave for another one. The songs play in YouTube's own player, which has to stay in
 * sight while it does: in the open leaf, or in a corner of any other page. See RadioScreen.
 */

export interface Song {
  id: string;
  show: Title;
  title: string;
  artists: string;
  kind: 'OP' | 'ED';
  /** Which opening or ending it is, if the show has more. */
  nth: number;
  /** On YouTube, the best one first. */
  videos: string[];
}

export type Kind = 'OP' | 'ED' | 'any';

/* ---- stations ---- */

export interface Station {
  id: string;
  label: string;
  fits: (t: Title, entries: Entries) => boolean;
}

const mood = (id: string, label: string): Station => {
  const m = readMood(id);
  return { id, label, fits: (t) => !!m?.fits(t) };
};
const years = (label: string, from: number): Station => ({
  id: label,
  label,
  fits: (t) => !!t.year && t.year >= from && t.year < from + 10,
});

export const STATIONS: Station[] = [
  { id: 'best', label: 'Best known', fits: () => true },
  { id: 'air', label: 'On air now', fits: (t) => t.status === 'RELEASING' },
  {
    id: 'mine',
    label: 'Your shows',
    fits: (t, entries) => !!entries[t.id] && entries[t.id].status !== 'dropped' && entries[t.id].status !== 'planning',
  },
  mood('cozy', 'Cozy'),
  mood('epic', 'Epic'),
  mood('romantic', 'Romantic'),
  mood('sad', 'Sad'),
  mood('dark', 'Dark'),
  years('2020s', 2020),
  years('2010s', 2010),
  years('2000s', 2000),
  years('90s', 1990),
];

/** A week of songs. */
export const SET = 7;
/** The best-known station only goes this far down the list. */
const KNOWN = 260;

/** Whether there's enough in a station to fill a set. */
export const plays = (s: Station, { list }: Catalogue, entries: Entries) => {
  let n = 0;
  return list.some((t) => songs?.has(t.id) && s.fits(t, entries) && ++n >= SET + 2);
};

/* ---- the songs ---- */

/** One song as it's kept. The list was put together by hand and by title, from official channels. */
type Row = [show: number, kind: 'OP' | 'ED', nth: number, title: string, artists: string, videos: string];

/** Every song there is, by show. */
let songs: Map<number, Row[]> | null = null;
let reading: Promise<Map<number, Row[]>> | null = null;
const readSongs = () =>
  (reading ??= import('./songs.json').then(
    (m) => {
      songs = new Map();
      for (const row of m.default as unknown as Row[]) songs.set(row[0], [...(songs.get(row[0]) ?? []), row]);
      return songs;
    },
    (e) => {
      reading = null;
      throw e;
    },
  ));

const toSong = (show: Title, [, kind, nth, title, artists, videos]: Row): Song => ({
  id: `${show.id}-${kind}${nth}`,
  show,
  title,
  artists,
  kind,
  nth,
  videos: videos.split(' '),
});

/* ---- the player ---- */

export interface Radio {
  station: string;
  kind: Kind;
  songs: Song[];
  /** Counts the sets, so a new one is a new row of leaves. */
  set: number;
  at: number;
  /** Switched on, playing or paused. */
  on: boolean;
  playing: boolean;
  /** Playing, but there's nothing to hear yet. */
  waiting: boolean;
  /** The video has something to show; until then the artwork does. */
  seen: boolean;
  trouble: boolean;
  time: number;
  long: number;
  /** Where the video belongs on the radio's own page: over this artwork, or nowhere while leaves turn. */
  seat: HTMLElement | 'turning' | null;
}

const START: Radio = {
  station: 'best',
  kind: 'any',
  songs: [],
  set: 0,
  at: 0,
  on: false,
  playing: false,
  waiting: false,
  seen: false,
  trouble: false,
  time: 0,
  long: 0,
  seat: null,
};

let now = START;
const heard = new Set<string>();
const ears = new Set<() => void>();
const say = (change: Partial<Radio>) => {
  now = { ...now, ...change };
  ears.forEach((f) => f());
};
/** For filling the next set without a page being there to ask. */
let source: { catalogue: Catalogue; entries: Entries } | null = null;

/** The part of YouTube's player that's used here. */
interface Tube {
  cueVideoById(id: string): void;
  loadVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, ahead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  /** Not in YouTube's guide, though it's been there for years. Nothing breaks without it. */
  getVideoData?(): { video_id?: string };
}
interface YouTube {
  Player: new (el: HTMLElement, options: object) => Tube;
}
declare global {
  interface Window {
    YT?: Partial<YouTube>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

/** YouTube's numbers for what the player is doing. */
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const LOADING = 3;
const READY = 5;

/** What the player goes in. It stays there: moving a frame to another element would restart it. */
let box: HTMLElement | null = null;
export const giveBox = (el: HTMLElement | null) => {
  box = el;
};

const youTube = () =>
  new Promise<YouTube>((ok, no) => {
    if (window.YT?.Player) return ok(window.YT as YouTube);
    window.onYouTubeIframeAPIReady = () => ok(window.YT as YouTube);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      script.remove();
      no(new Error('YouTube didn’t answer'));
    };
    document.head.append(script);
    setTimeout(() => no(new Error('YouTube’s script didn’t start')), 12_000);
  });

let tube: Tube | null = null;
let opening: Promise<Tube> | null = null;
/** The player, made the first time it's needed. */
const player = () =>
  // The page first: YouTube's scripts are a megabyte.
  (opening ??= settled()
    .then(youTube)
    .then(
      ({ Player }) =>
        new Promise<Tube>((ok, no) => {
          const el = document.createElement('div');
          box!.replaceChildren(el);
          const made = new Player(el, {
            width: '100%',
            height: '100%',
            playerVars: { controls: 0, playsinline: 1, rel: 0, iv_load_policy: 3, fs: 0, disablekb: 1, origin: location.origin },
            events: {
              onReady: () => ok((tube = made)),
              onStateChange: (e: { data: number }) => onState(e.data),
              onError: onDud,
              // Some phones want the first tap on the video itself.
              onAutoplayBlocked: () => say({ seen: true, playing: false, waiting: false }),
            },
          });
          setTimeout(() => no(new Error('YouTube’s player didn’t open')), 15_000);
        }),
    )
    .catch((e) => {
      opening = null;
      throw e;
    }));

/** Whether the player has this song in mind. The one before it still has a word to say sometimes. */
const current = () => (tube?.getVideoData?.().video_id ?? wanted) === wanted;

function onState(state: number) {
  if (!current()) return;
  if (state === PLAYING) {
    // Paused a moment before it started.
    if (!now.playing && Date.now() - hushed < 2000) return tube?.pauseVideo();
    duds = 0;
    clearTimeout(slow);
    say({ on: true, playing: true, waiting: false, seen: true, trouble: false });
    clearInterval(clock);
    clock = setInterval(tick, 250);
    tick();
  } else if (state === LOADING) say({ waiting: now.playing });
  else if (state === PAUSED && now.seen) say({ playing: false, waiting: false });
  else if (state === ENDED && now.seen) skip(1);
  if (state !== PLAYING && state !== LOADING) clearInterval(clock);
}

let clock: ReturnType<typeof setInterval>;
function tick() {
  if (tube && now.seen) say({ time: tube.getCurrentTime() || 0, long: tube.getDuration() || 0 });
}

/** Which of the song's videos, and the one that was asked for last. */
let link = 0;
let wanted = '';
/** Counts the orders. Given two at once, the player does neither, so only the last one goes out. */
let order = 0;
/** Songs in a row that wouldn't play. */
let duds = 0;
let slow: ReturnType<typeof setTimeout>;
let hushed = 0;
function hush() {
  hushed = Date.now();
  tube?.pauseVideo();
  clearTimeout(slow);
}

function onDud() {
  const song = now.songs[now.at];
  if (!song || !current()) return;
  if (++link < song.videos.length) load(song, now.playing);
  else if (now.playing && ++duds < 3) skip(1);
  else if (now.playing) lost();
}

/** Nothing to play: says so and stops asking. */
function lost() {
  duds = 0;
  clearTimeout(slow);
  toast('No signal. Try again in a moment.', 'lost');
  say({ on: false, playing: false, waiting: false, trouble: true });
}

function load(song: Song, play: boolean) {
  const id = (wanted = song.videos[link]);
  const mine = ++order;
  clearTimeout(slow);
  clearInterval(clock);
  say({ seen: false, time: 0, long: 0 });
  player().then(
    (t) => {
      if (mine !== order) return;
      if (play && now.playing) {
        t.loadVideoById(id);
        lookSoon();
      } else t.cueVideoById(id);
    },
    () => now.playing && mine === order && lost(),
  );
}

/** An ad, or a phone that wants a tap first, has to be seen as well. */
function lookSoon() {
  clearTimeout(slow);
  slow = setTimeout(() => {
    if (!now.playing) return;
    say({ seen: true });
    // Still at the start: ask once more.
    if (tube?.getPlayerState() === READY) tube.playVideo();
  }, 2500);
}

/** Plays the song in this place. */
export function playAt(at: number) {
  const song = now.songs[at];
  if (!song) return;
  link = 0;
  heard.add(song.id);
  say({ at, on: true, playing: true, waiting: true, trouble: false });
  load(song, true);
}

export function toggle() {
  if (now.playing) {
    hush();
    say({ playing: false, waiting: false });
  } else if (tube && wanted && wanted === now.songs[now.at]?.videos[link] && !now.trouble) {
    // Already there, so it starts right away.
    heard.add(now.songs[now.at].id);
    say({ on: true, playing: true, waiting: true });
    tube.playVideo();
    lookSoon();
  } else playAt(now.at);
}

export function skip(by: 1 | -1) {
  // Like any player: back starts the song again first.
  if (by < 0 && now.time > 4) return seek(0);
  const at = Math.max(0, now.at + by);
  if (at < now.songs.length) playAt(at);
  else tune({}, true);
}

export function seek(to: number) {
  tube?.seekTo(to, true);
  say({ time: to });
}

export function stop() {
  hush();
  say({ on: false, playing: false, waiting: false });
}

/** Where the video goes on the radio's own page. */
export const sit = (seat: Radio['seat']) => {
  if (seat !== now.seat) say({ seat });
};
/** This row of leaves is gone. If there's a new one, the video is on that already. */
export const leave = (seat: HTMLElement | null) => {
  if (now.seat === seat || now.seat === 'turning') sit(null);
};

/** Knows where to find songs from here on. */
export function listenTo(catalogue: Catalogue, entries: Entries) {
  source = { catalogue, entries };
}

/** Fills a new set. */
export async function tune(to: Partial<Pick<Radio, 'station' | 'kind'>>, play = now.playing) {
  if (!source) return;
  const before = { station: now.station, kind: now.kind };
  say({ ...to, trouble: false });
  const { station: on, kind } = now;
  let all: Map<number, Row[]>;
  try {
    all = await readSongs();
  } catch {
    return lost();
  }
  // Another station was picked meanwhile.
  if (now.station !== on || now.kind !== kind) return;
  const { catalogue, entries } = source;
  const station = STATIONS.find((s) => s.id === on)!;
  const of = (t: Title) => (all.get(t.id) ?? []).filter((r) => kind === 'any' || r[1] === kind);
  const shows = catalogue.list.filter((t) => of(t).length && station.fits(t, entries)).slice(0, on === 'best' ? KNOWN : undefined);
  // Mixed, with the better-known ones more likely to come early.
  const mixed = shows
    .map((t, i) => ({ t, by: Math.random() * (1 + i / 220) }))
    .sort((a, b) => a.by - b.by)
    .map(({ t }) => {
      const rows = of(t).map((r) => toSong(t, r));
      const fresh = rows.filter((s) => !heard.has(s.id));
      const from = fresh.length ? fresh : rows;
      return from[Math.floor(Math.random() * from.length)];
    });
  // What was played before comes last. One singer has several shows, but only one place in a set.
  const picked: Song[] = [];
  for (const s of [...mixed.filter((s) => !heard.has(s.id)), ...mixed.filter((s) => heard.has(s.id))]) {
    if (picked.length === SET) break;
    if (!picked.some((p) => p.videos[0] === s.videos[0] || (p.artists && p.artists === s.artists))) picked.push(s);
  }
  if (!picked.length) {
    toast('No songs there yet.', 'confused');
    return say(before);
  }
  say({ songs: picked, set: now.set + 1, at: 0 });
  if (play) playAt(0);
  else {
    link = 0;
    load(picked[0], false);
  }
}

const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
export const useRadio = () =>
  useSyncExternalStore(
    listen,
    () => now,
    () => START,
  );
