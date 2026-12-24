'use client';

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Show } from '@/lib/anilist';

export interface Prefs {
  /** '' follows the device. */
  theme: '' | 'light' | 'dark';
  titles: 'english' | 'romaji';
  /** Whose clock the schedule uses. */
  zone: 'LOCAL' | 'JST';
  /** Hide the synopsis and dense metadata. */
  minimal: boolean;
  /** Blur the synopsis of shows you're part-way through. */
  spoilerSafe: boolean;
}

const DEFAULTS: Prefs = {
  theme: '',
  titles: 'english',
  zone: 'LOCAL',
  minimal: false,
  spoilerSafe: false,
};

// The first three keys are older than this file, so existing choices carry over.
const THEME = 'annie_theme';
const ZONE = 'annie_schedule_tz';
const SETTINGS = 'annie_settings';
const TITLES = 'annie_titles';

/**
 * Runs before first paint so the page never flashes the wrong theme. It reads the cookies as well:
 * the first read holds up the page, which is quick now, but took up to a second with dozens of
 * covers on their way.
 *
 * Some browsers, like Samsung's, repaint light pages for the phone's dark mode while telling the page
 * it's light: Annie's face went brown. White that comes out dark gives them away, and then Auto means our own dark design. The
 * color-scheme tag's "only" stops them from repainting that too. The tag is made here and not in the
 * layout, where React would keep adding one of its own.
 */
export const prefsScript = `(function(){try{document.cookie;var d=document.documentElement,t;try{t=localStorage.getItem('${THEME}')}catch(e){}var i=document.createElement('i');i.style.cssText='display:none;color-scheme:light;background-color:canvas';d.appendChild(i);if(/^rgb\\(\\d\\d?,/.test(getComputedStyle(i).backgroundColor))d.dataset.repaints='';d.removeChild(i);if(t!=='light'&&t!=='dark')t='repaints'in d.dataset?'dark':'';if(t)d.dataset.theme=t;var m=document.createElement('meta');m.name='color-scheme';m.content=t?'only '+t:'light dark';document.head.appendChild(m);var s=localStorage.getItem('${SETTINGS}');if(s&&JSON.parse(s).minimal)d.classList.add('minimal')}catch(e){}})()`;

function read(): Prefs {
  const p = { ...DEFAULTS };
  try {
    const theme = localStorage.getItem(THEME);
    if (theme === 'light' || theme === 'dark') p.theme = theme;
    if (localStorage.getItem(TITLES) === 'romaji') p.titles = 'romaji';
    if (localStorage.getItem(ZONE) === 'JST') p.zone = 'JST';
    const s = JSON.parse(localStorage.getItem(SETTINGS) ?? '{}') as Partial<Prefs>;
    p.minimal = !!s.minimal;
    p.spoilerSafe = !!s.spoilerSafe;
  } catch {
    /* storage may be blocked; defaults are fine */
  }
  return p;
}

/** The theme on the page, and in the tag that keeps a browser from repainting it for the phone's dark mode. */
function wear(chosen: Prefs['theme']) {
  const root = document.documentElement;
  const theme = chosen || ('repaints' in root.dataset ? 'dark' : '');
  if (theme) root.dataset.theme = theme;
  else delete root.dataset.theme;
  const tag = document.querySelector<HTMLMetaElement>('meta[name=color-scheme]');
  if (tag) tag.content = theme ? `only ${theme}` : 'light dark';
}

function write(p: Prefs) {
  const root = document.documentElement;
  wear(p.theme);
  root.classList.toggle('minimal', p.minimal);
  try {
    if (p.theme) localStorage.setItem(THEME, p.theme);
    else localStorage.removeItem(THEME);
    localStorage.setItem(TITLES, p.titles);
    localStorage.setItem(ZONE, p.zone);
    localStorage.setItem(SETTINGS, JSON.stringify({ minimal: p.minimal, spoilerSafe: p.spoilerSafe }));
  } catch {
    /* storage may be blocked; the choice still applies until reload */
  }
}

interface PrefsValue extends Prefs {
  setPrefs: (patch: Partial<Prefs>) => void;
}

const PrefsContext = createContext<PrefsValue>({ ...DEFAULTS, setPrefs: () => {} });

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, set] = useState(DEFAULTS);

  // In a transition, so a page that's still arriving finishes first. Otherwise React throws away
  // what came from the server and draws it again, which shows as a blink.
  useEffect(() => startTransition(() => set(read())), []);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    set((old) => {
      const next = { ...old, ...patch };
      write(next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ ...prefs, setPrefs }), [prefs, setPrefs]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);

export function titleIn(title: Show['title'], titles: Prefs['titles']): string {
  const [a, b] = titles === 'romaji' ? [title.romaji, title.english] : [title.english, title.romaji];
  return a?.trim() || b?.trim() || title.native?.trim() || 'Untitled';
}

/** Returns a function that names a show in the reader's chosen language. */
export function useTitle() {
  const { titles } = usePrefs();
  return useCallback((show: Pick<Show, 'title'>) => titleIn(show.title, titles), [titles]);
}
