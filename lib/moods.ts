// "Short and cozy": what you feel like watching, in words, against what AniList knows about a show.

import type { Title } from './catalogue';

export interface Pick {
  id: string;
  /** How it reads in a heading, and what its button types. */
  label: string;
  /** Everything people might type for it. */
  words: string[];
}

/** How much of the crowd has to agree with a tag, out of 100. */
const AGREED = 60;
/** Few shows are only this, so half the crowd saying so is a lot. */
const HEALING = 45;

interface Mood extends Pick {
  fits: (is: (...genres: string[]) => boolean, has: (...tags: string[]) => boolean) => boolean;
}

/** Their order is their bit in a title's `moods`. */
const FEELS: Mood[] = [
  {
    id: 'cozy',
    label: 'cozy',
    words: ['cozy', 'cosy', 'calm', 'chill', 'relaxing', 'relaxed', 'relax', 'healing', 'gentle', 'soft', 'wholesome', 'comfy', 'comforting', 'peaceful', 'slow', 'quiet'],
    fits: (is, has) =>
      has('Iyashikei') ||
      (is('Slice of Life') &&
        !is('Horror', 'Thriller', 'Psychological', 'Action', 'Ecchi', 'Drama', 'Romance') &&
        !has('Tragedy', 'Bullying', 'Suicide') &&
        has('Cute Girls Doing Cute Things', 'Cute Boys Doing Cute Things', 'Family Life', 'Rural', 'Food', 'Camping', 'Outdoor Activities', 'Coastal', 'Animals', 'Parenthood')),
  },
  {
    id: 'funny',
    label: 'funny',
    words: ['funny', 'comedy', 'comedies', 'hilarious', 'silly', 'laugh', 'comedic', 'goofy'],
    fits: (is, has) =>
      is('Comedy') && !is('Horror', 'Psychological') && has('Slapstick', 'Parody', 'Surreal Comedy', 'Satire', 'Manzai'),
  },
  {
    id: 'feelgood',
    label: 'feel-good',
    words: ['feelgood', 'uplifting', 'happy', 'warm', 'heartwarming', 'cheerful', 'inspiring', 'hopeful', 'sweet'],
    fits: (is, has) =>
      !is('Horror', 'Thriller', 'Psychological', 'Ecchi') &&
      !has('Tragedy', 'Gore', 'Revenge', 'Suicide', 'Death Game') &&
      (is('Sports') ||
        (is('Slice of Life', 'Music') && has('Found Family', 'Coming of Age', 'Band', 'School Club', 'Parenthood', 'Family Life')) ||
        (is('Comedy') && !is('Adventure') && has('Found Family', 'Parenthood', 'Family Life'))),
  },
  {
    id: 'romantic',
    label: 'romantic',
    words: ['romantic', 'romance', 'romcom', 'love', 'lovey'],
    fits: (is) => is('Romance') && !is('Action', 'Horror', 'Ecchi', 'Mecha'),
  },
  {
    id: 'sad',
    label: 'sad',
    words: ['sad', 'emotional', 'crying', 'cry', 'tearjerker', 'heartbreaking', 'tragic', 'depressing', 'tears'],
    fits: (is, has) => is('Drama') && !is('Action', 'Horror', 'Ecchi') && has('Tragedy'),
  },
  {
    id: 'dark',
    label: 'dark',
    words: ['dark', 'gritty', 'disturbing', 'grim', 'brutal', 'bleak'],
    fits: (is, has) =>
      is('Psychological', 'Thriller', 'Horror') && has('Tragedy', 'Gore', 'Revenge', 'Suicide', 'Death Game', 'Body Horror', 'Torture'),
  },
  {
    id: 'scary',
    label: 'scary',
    words: ['scary', 'horror', 'creepy', 'spooky', 'frightening'],
    fits: (is) => is('Horror'),
  },
  {
    id: 'twisty',
    label: 'twisty',
    words: ['twisty', 'mindbending', 'confusing', 'clever', 'smart', 'trippy', 'psychological', 'twists', 'weird'],
    fits: (is, has) =>
      is('Psychological', 'Mystery', 'Sci-Fi') &&
      has('Time Manipulation', 'Time Loop', 'Memory Manipulation', 'Denpa', 'Achronological Order', 'Dissociative Identities', 'Conspiracy', 'Philosophy'),
  },
  {
    id: 'epic',
    label: 'epic',
    words: ['epic', 'adventure', 'adventures', 'grand', 'adventurous'],
    fits: (is, has) =>
      is('Adventure') && is('Fantasy', 'Sci-Fi') && has('War', 'Politics', 'Gods', 'Travel', 'Medieval', 'Military', 'Mythology', 'Ships'),
  },
  {
    id: 'action',
    label: 'action-packed',
    words: ['action', 'exciting', 'hype', 'intense', 'fights', 'fighting', 'thrilling', 'actionpacked'],
    fits: (is, has) => is('Action') && has('Super Power', 'Martial Arts', 'Swordplay', 'Guns', 'Super Robot', 'Battle Royale', 'Spearplay'),
  },
];

/** A title's moods as bits, worked out once so the browser never needs the tags. */
export function moodsOf(genres: string[], tags: { name: string; rank: number }[]): number {
  const said = new Set(tags.filter((t) => t.rank >= (t.name === 'Iyashikei' ? HEALING : AGREED)).map((t) => t.name));
  const is = (...any: string[]) => any.some((g) => genres.includes(g));
  const has = (...any: string[]) => any.some((t) => said.has(t));
  return FEELS.reduce((bits, m, i) => (m.fits(is, has) ? bits | (1 << i) : bits), 0);
}

/** One sitting or a few. Longer than a weekend isn't short. */
const SHORT = 13;
const LONG = 50;

interface Test extends Pick {
  kind: 'length' | 'feel' | 'genre' | 'film';
  test: (t: Title) => boolean;
}

const LENGTHS: Test[] = [
  {
    id: 'short',
    kind: 'length',
    label: 'short',
    words: ['short', 'quick', 'small', 'tiny', 'brief', 'shorter'],
    test: (t) => !!t.episodes && t.episodes <= SHORT && t.status === 'FINISHED',
  },
  {
    id: 'long',
    kind: 'length',
    label: 'long',
    words: ['long', 'longer', 'huge', 'endless', 'big'],
    test: (t) => (t.episodes ?? 0) >= LONG,
  },
  {
    id: 'movie',
    kind: 'film',
    label: 'movies',
    words: ['movie', 'movies', 'film', 'films'],
    test: (t) => t.format === 'MOVIE' && t.status === 'FINISHED',
  },
];

const FEEL_TESTS: Test[] = FEELS.map((m, i) => ({ ...m, kind: 'feel', test: (t) => (t.moods & (1 << i)) !== 0 }));

const genre = (name: string, label: string, ...words: string[]): Test => ({
  id: name,
  kind: 'genre',
  label,
  words,
  test: (t) => t.genres.includes(name),
});
const GENRES = [
  genre('Fantasy', 'fantasy', 'fantasy', 'magical', 'magic'),
  genre('Sci-Fi', 'sci-fi', 'scifi', 'space', 'futuristic'),
  genre('Sports', 'sports', 'sports', 'sport', 'sporty'),
  genre('Music', 'music', 'music', 'musical'),
  genre('Mystery', 'mystery', 'mystery', 'mysteries', 'detective'),
  genre('Mecha', 'mecha', 'mecha', 'robots', 'robot'),
  genre('Supernatural', 'supernatural', 'supernatural', 'ghosts'),
  genre('Drama', 'drama', 'drama', 'dramatic'),
  genre('Slice of Life', 'slice of life', 'sliceoflife'),
  genre('Mahou Shoujo', 'magical girl', 'mahoushoujo', 'magicalgirl', 'magicalgirls'),
];

const TESTS = [...LENGTHS, ...FEEL_TESTS, ...GENRES];
const BY_WORD = new Map(TESTS.flatMap((t) => t.words.map((w) => [w, t] as const)));

/** The ones with a button of their own. */
export const MOOD_PICKS: Pick[] = [...FEEL_TESTS, ...LENGTHS];

const FILLER = new Set(
  'a an and but the or of in on to for with me my i im is are be want wanna watch watching feel feeling like something some anything any anime animes show shows series one ones very really super kinda quite pretty bit little please tonight today that thats its it stuff mood vibe vibes'.split(' '),
);
const NOT = new Set(['not', 'no', 'without', 'isnt', 'never', 'nothing', 'non']);

export interface MoodSearch {
  ids: Set<string>;
  /** "Short and cozy", "Funny movies that aren’t sad" */
  title: string;
  /** What the length words mean here. */
  about: string | null;
  fits: (t: Title) => boolean;
}

const plain = (q: string) =>
  q
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/feel[- ]good/g, 'feelgood')
    .replace(/slice[- ]of[- ]life/g, 'sliceoflife')
    .replace(/mind[- ]bending/g, 'mindbending')
    .replace(/action[- ]packed/g, 'actionpacked')
    .replace(/sci[- ]fi/g, 'scifi')
    .replace(/rom[- ]com/g, 'romcom')
    .replace(/(magical|mahou) (girls?|shoujo)/g, (m) => m.replace(' ', ''))
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

const listed = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

/** Null unless every word is about a mood, a length or a kind of show; anything else is a title. */
export function readMood(q: string): MoodSearch | null {
  const want = new Set<Test>();
  const not = new Set<Test>();
  let against = false;
  for (const word of plain(q)) {
    const t = BY_WORD.get(word);
    if (t) {
      (against ? not : want).add(t);
      against = false;
    } else if (NOT.has(word)) against = true;
    else if (!FILLER.has(word)) return null;
  }
  if (want.size === 0) return null;
  const on = TESTS.filter((t) => want.has(t));
  const film = on.some((t) => t.kind === 'film');
  const how = listed(on.filter((t) => t.kind !== 'film').map((t) => t.label));
  const said = film ? `${how} movies`.trim() : how;
  const off = [...not].map((t) => t.label);
  return {
    ids: new Set(on.map((t) => t.id)),
    title: `${said.charAt(0).toUpperCase()}${said.slice(1)}${off.length ? `, not ${listed(off)}` : ''}`,
    about: film
      ? null
      : on.some((t) => t.id === 'short')
        ? `up to ${SHORT} episodes`
        : on.some((t) => t.id === 'long')
          ? `${LONG} episodes or more`
          : null,
    fits: (t) => on.every((x) => x.test(t)) && ![...not].some((x) => x.test(t)),
  };
}

/** The search with one of the buttons pressed or let go. */
export function toggleMood(q: string, id: string): string {
  const now = readMood(q)?.ids ?? new Set<string>();
  if (now.has(id)) now.delete(id);
  else now.add(id);
  const on = TESTS.filter((t) => now.has(t.id));
  // A label that's typed back means the same mood.
  const how = listed(on.filter((t) => t.kind !== 'film').map((t) => t.label));
  return on.some((t) => t.kind === 'film') ? `${how} movies`.trim() : how;
}
