'use client';

import { useCallback } from 'react';
import { useList, type Status } from '@/context/ListContext';
import { useTitle } from '@/context/PrefsContext';
import { toast } from '@/components/Toaster';
import { hapticLight, hapticMedium, hapticSuccess } from './haptics';
import type { Show } from './anilist';

type Tracked = Pick<Show, 'id' | 'title' | 'episodes'>;

/** The rules for changing an entry, shared by every place that can. */
export function useTrack() {
  const { entries, save, remove } = useList();
  const title = useTitle();

  /** Set how many episodes are watched. Reaching the last one completes the show. */
  const mark = useCallback(
    (show: Tracked, watched: number) => {
      const old = entries[show.id];
      const total = show.episodes ?? old?.total ?? null;
      const progress = Math.max(0, total ? Math.min(watched, total) : watched);
      const done = !!total && progress >= total;
      const status: Status = done
        ? 'completed'
        : progress === 0 && old && old.status !== 'completed'
          ? old.status
          : 'watching';
      save(show.id, { status, progress, total });
      if (done && old?.status !== 'completed') {
        hapticSuccess();
        toast(`Finished ${title(show)}`, 'cheer', {
          label: 'Undo',
          run: () => (old ? save(show.id, old) : remove(show.id)),
        });
      } else hapticLight();
    },
    [entries, remove, save, title],
  );

  const setStatus = useCallback(
    (show: Tracked, status: Status) => {
      const old = entries[show.id];
      const total = show.episodes ?? old?.total ?? null;
      save(show.id, { status, total, ...(status === 'completed' && total ? { progress: total } : {}) });
      if (status === 'completed') hapticSuccess();
      else hapticMedium();
      if (!old) toast(status === 'planning' ? `${title(show)} is on your plan` : `Added ${title(show)}`, status === 'planning' ? 'wink' : 'happy');
    },
    [entries, save, title],
  );

  const drop = useCallback(
    (show: Tracked) => {
      const old = entries[show.id];
      if (!old) return;
      remove(show.id);
      toast(`Removed ${title(show)}`, 'cry', { label: 'Undo', run: () => save(show.id, old) });
    },
    [entries, remove, save, title],
  );

  return { entries, save, mark, setStatus, drop };
}
