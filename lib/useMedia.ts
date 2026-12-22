'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchListMedia, type ListMedia } from './anilist';

/** Titles, covers and airing dates for the shows on the list, kept on the device so the library opens at once. */

const KEY = 'annie_media_2';
/** Saved before seasons were part of it. */
const OLD_KEY = 'annie_media';
const FRESH = 6 * 3600 * 1000;

interface Saved {
  at: number;
  media: Record<number, ListMedia>;
}

function read(): Saved {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null) ?? { at: 0, media: {} };
  } catch {
    return { at: 0, media: {} };
  }
}

export function useMedia(ids: number[], ready: boolean) {
  const [media, setMedia] = useState<Saved['media']>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const saved = useRef<Saved>();
  const key = useMemo(() => [...ids].sort((a, b) => a - b).join(), [ids]);

  useEffect(() => {
    if (!ready) return;
    if (!saved.current) {
      saved.current = read();
      localStorage.removeItem(OLD_KEY);
      setMedia(saved.current.media);
    }
    const store = saved.current;
    const all = key ? key.split(',').map(Number) : [];
    const stale = Date.now() - store.at > FRESH;
    const want = stale ? all : all.filter((id) => !store.media[id]);
    if (want.length === 0) return;

    let gone = false;
    setFailed(false);
    fetchListMedia(want).then(
      (list) => {
        const next: Saved['media'] = { ...store.media, ...Object.fromEntries(list.map((m) => [m.id, m])) };
        // Forget shows that have left the list.
        const keep = new Set(all);
        for (const id of Object.keys(next)) if (!keep.has(Number(id))) delete next[Number(id)];
        saved.current = { at: stale ? Date.now() : store.at, media: next };
        try {
          localStorage.setItem(KEY, JSON.stringify(saved.current));
        } catch {
          /* only a cache */
        }
        if (!gone) setMedia(next);
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [key, ready, attempt]);

  return { media, failed, retry: () => setAttempt((n) => n + 1) };
}
