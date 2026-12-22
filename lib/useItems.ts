import { useMemo } from 'react';
import { useList, type Entry } from '@/context/ListContext';
import type { ListMedia } from './anilist';
import { useMedia } from './useMedia';

/** A show on the list, with where you are in it. */
export interface Item {
  id: number;
  entry: Entry;
  show: ListMedia;
}

/** The whole list, most recently touched first. */
export function useItems() {
  const { entries, ready } = useList();
  const ids = useMemo(() => Object.keys(entries).map(Number), [entries]);
  const { media, failed, retry } = useMedia(ids, ready);
  const items = useMemo<Item[]>(
    () =>
      ids
        .filter((id) => media[id])
        .map((id) => ({ id, entry: entries[id], show: media[id] }))
        .sort((a, b) => b.entry.updatedAt.localeCompare(a.entry.updatedAt)),
    [ids, entries, media],
  );
  return {
    items,
    /** How many shows are on it, including any still loading. */
    count: ids.length,
    loading: !ready || (ids.length > 0 && items.length === 0 && !failed),
    failed,
    retry,
  };
}

/** How many episodes of it you've seen. Older entries and imports can be completed without a count. */
export function watched({ entry, show }: Item) {
  return entry.progress || (entry.status === 'completed' ? (entry.total ?? show.episodes ?? 0) : 0);
}
