import type { Show } from './anilist';

/** Finding titles by any of their names: English, romaji or Japanese, and roughly spelled is fine. */

const plain = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // é to e; the marks on kana are different ones and stay
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    // Shoujo, shōjo and shojo are one word, and nobody agrees on which.
    .replace(/ou|oo/g, 'o')
    .replace(/uu/g, 'u');

const KANA: Record<string, string> = Object.fromEntries(
  [
    ...(
    'ア a イ i ウ u エ e オ o カ ka キ ki ク ku ケ ke コ ko ガ ga ギ gi グ gu ゲ ge ゴ go サ sa シ shi ス su セ se ソ so ' +
    'ザ za ジ ji ズ zu ゼ ze ゾ zo タ ta チ chi ツ tsu テ te ト to ダ da ヂ ji ヅ zu デ de ド do ナ na ニ ni ヌ nu ネ ne ' +
    'ノ no ハ ha ヒ hi フ fu ヘ he ホ ho バ ba ビ bi ブ bu ベ be ボ bo パ pa ピ pi プ pu ペ pe ポ po マ ma ミ mi ム mu ' +
    'メ me モ mo ヤ ya ユ yu ヨ yo ラ ra リ ri ル ru レ re ロ ro ワ wa ヲ wo ン n ヴ vu'
    ).matchAll(/(\S) (\S+)/g),
  ].map((m) => [m[1], m[2]]),
);
const SMALL: Record<string, string> = { ャ: 'ya', ュ: 'yu', ョ: 'yo', ァ: 'a', ィ: 'i', ゥ: 'u', ェ: 'e', ォ: 'o' };

/** Kana as it's written in romaji titles, so しんげき finds Shingeki. */
function romaji(s: string): string {
  let out = '';
  let double = false;
  for (const ch of s) {
    const code = ch.charCodeAt(0);
    const k = code >= 0x3041 && code <= 0x3096 ? String.fromCharCode(code + 0x60) : ch;
    if (k === 'ッ') double = true;
    else if (k === 'ー') out += out.slice(-1);
    else if (SMALL[k]) {
      const base = out.slice(0, -1);
      out = base + (/(sh|ch|j)$/.test(base) ? SMALL[k].slice(-1) : SMALL[k]);
    } else {
      const r = KANA[k] ?? ch;
      out += double ? r[0] + r : r;
      double = false;
    }
  }
  return out;
}

/** How many slips apart two words are: a letter missing, extra, wrong, or two swapped. */
function slips(a: string, b: string): number {
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, last] = [last, row];
  }
  return last[b.length];
}

const alike = (a: string, b: string) => 1 - slips(a, b) / Math.max(a.length, b.length);

/** One word of the search against one word of a title. The search may still be half typed. */
function word(q: string, t: string): number {
  if (q.length < 3 || t.length < q.length - 2) return 0;
  return Math.max(alike(q, t), t.length > q.length ? alike(q, t.slice(0, q.length)) : 0);
}

export interface Named {
  id: number;
  names: (string | null | undefined)[];
  /** Nicknames and the like. They count, but a proper title that fits as well goes first. */
  also?: string[];
}

export const named = ({ id, title, also }: Show): Named => ({ id, names: [title.english, title.romaji, title.native], also });

export interface Hit {
  id: number;
  /** 1 and up is a real match; less is a guess. */
  score: number;
  /** The name that matched. Empty if it took several. */
  name: string;
}

/** From here up it's a match, not a guess. */
export const REAL = 0.999;
/** Close enough to be the same thing, misspelled. */
const CLOSE = 0.72;

interface Name {
  name: string;
  proper: boolean;
  text: string;
  tight: string;
  words: number[];
}

/** A list of titles, ready to be searched on every keystroke. */
export class Titles {
  private rows: { id: number; names: Name[] }[];
  /** Every different word once, so each is only compared once. */
  private words: string[] = [];

  constructor(items: Named[]) {
    const seen = new Map<string, number>();
    const intern = (w: string) => {
      let i = seen.get(w);
      if (i === undefined) seen.set(w, (i = this.words.push(w) - 1));
      return i;
    };
    this.rows = items.map(({ id, names, also = [] }) => ({
      id,
      names: [...names, ...also].flatMap((name, i) => {
        const text = plain(name ?? '');
        if (!text) return [];
        const tight = text.replaceAll(' ', '');
        return [{ name: name!, proper: i < names.length, text, tight, words: text.split(' ').map(intern) }];
      }),
    }));
  }

  /**
   * Best first; equally good ones keep the order they were given in.
   * With fewer real matches than `enough`, close ones come after them.
   */
  find(search: string, enough = 4): Hit[] {
    const ways = [...new Set([plain(search), plain(romaji(search))])].filter(Boolean);
    const real = this.pass(ways, false);
    const hits = real.length >= enough ? real : [...real, ...this.pass(ways, true, new Set(real.map((h) => h.id)))];
    return hits.sort((a, b) => b.score - a.score);
  }

  private pass(ways: string[], guess: boolean, skip?: Set<number>): Hit[] {
    const best = new Map<number, Hit>();
    for (const q of ways) {
      const tight = q.replaceAll(' ', '');
      const parts = q.split(' ');
      // Two Japanese characters say as much as three letters.
      const long = tight.length > (/[^\0-\u024f]/.test(tight) ? 1 : 2);
      const fits = parts.map((p) => this.words.map((w) => (w.startsWith(p) ? 1 : guess ? word(p, w) : 0)));
      for (const { id, names } of this.rows) {
        if (skip?.has(id)) continue;
        let score = 0;
        let name = '';
        const any = parts.map(() => 0);
        for (const n of names) {
          let s = 0;
          if (n.text === q) s = 1.3;
          else if (n.text.startsWith(`${q} `)) s = 1.25;
          else if (n.text.startsWith(q)) s = 1.2;
          else if (n.text.includes(` ${q}`)) s = 1.1;
          else if (long && n.tight.includes(tight)) s = 1.02;
          else {
            parts.forEach((p, i) => {
              let m = 0;
              for (const w of n.words) if (fits[i][w] > m) m = fits[i][w];
              if (m > any[i]) any[i] = m;
              s += (m * p.length) / tight.length;
            });
          }
          if (!n.proper) s = s >= REAL ? Math.max(1, s - 0.1) : s - 0.1;
          if (s > score) [score, name] = [s, n.name];
        }
        // Half in one language and half in another, like "demon slayer yaiba".
        if (parts.length > 1 && score < 1) {
          const mixed = parts.reduce((s, p, i) => s + (any[i] * p.length) / tight.length, 0);
          if (mixed >= REAL) [score, name] = [1, ''];
        }
        const old = best.get(id);
        if (score >= (guess ? CLOSE : REAL) && score > (old?.score ?? 0)) best.set(id, { id, score, name });
      }
    }
    return [...best.values()];
  }
}

/** Whether this name is what the search was after. */
export const isCalled = (name: string, search: string) => (new Titles([{ id: 0, names: [name] }]).find(search)[0]?.score ?? 0) >= REAL;
