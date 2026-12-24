'use client';

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ImportEntry } from '@/lib/anilist';
import { toast } from '@/components/Toaster';

/**
 * The user's list. Signed in, it lives in Supabase. Signed out, or while the
 * account can't be reached, it lives on this device and can be moved over later.
 */

export type Status = 'watching' | 'planning' | 'completed' | 'paused' | 'dropped';

export interface Entry {
  status: Status;
  progress: number;
  total: number | null;
  updatedAt: string;
  favourite: boolean;
  rewatches: number;
  notes: string;
}

export type Entries = Record<number, Entry>;
export type Patch = Partial<Omit<Entry, 'updatedAt'>>;

interface Account {
  id: string;
  email: string;
  name: string | null;
}

interface ListValue {
  entries: Entries;
  /** False until we know which list this is. */
  ready: boolean;
  user: Account | null;
  /** There is a sign-in on this device, but the account server didn't answer. */
  unreachable: boolean;
  /** How many shows are still only on this device while signed in. */
  spare: number;
  save: (id: number, patch: Patch) => void;
  remove: (id: number) => void;
  /** Merge a list in without ever lowering progress. Returns how many were added or updated. */
  importList: (list: ImportEntry[]) => Promise<number>;
  moveToAccount: () => Promise<void>;
  rename: (name: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  reload: () => void;
}

const DEVICE = 'annie_list';
const SAVE_DELAY = 500;
/** Supabase's client retries a dead server for 30 seconds; nobody should wait that long. */
const PATIENCE = 6000;

const FURTHEST: Record<Status, number> = { completed: 5, watching: 4, paused: 3, dropped: 2, planning: 1 };

const blank = (): Entry => ({
  status: 'watching',
  progress: 0,
  total: null,
  updatedAt: new Date().toISOString(),
  favourite: false,
  rewatches: 0,
  notes: '',
});

function readDevice(): Entries {
  try {
    return JSON.parse(localStorage.getItem(DEVICE) ?? '{}') as Entries;
  } catch {
    return {};
  }
}

function writeDevice(entries: Entries) {
  try {
    if (Object.keys(entries).length) localStorage.setItem(DEVICE, JSON.stringify(entries));
    else localStorage.removeItem(DEVICE);
  } catch {
    toast('This browser is blocking storage, so your list won’t be kept.', 'lost');
  }
}

function mergeFurthest(into: Entries, list: ImportEntry[]): Entries {
  const next = { ...into };
  const updatedAt = new Date().toISOString();
  for (const e of list) {
    const old = next[e.animeId];
    const status = e.status as Status;
    next[e.animeId] = {
      ...(old ?? blank()),
      status: old && FURTHEST[old.status] > FURTHEST[status] ? old.status : status,
      progress: Math.max(old?.progress ?? 0, e.progress),
      total: e.totalEpisodes ?? old?.total ?? null,
      updatedAt,
    };
  }
  return next;
}

interface Row {
  anime_id: number;
  status: Status;
  updated_at?: string | null;
  progress?: number | null;
  total_episodes?: number | null;
  is_favourite?: boolean | null;
  rewatches?: number | null;
  notes?: string | null;
}

/** Richest columns first, so the list still loads if a migration hasn't been applied. */
const COLUMNS = [
  'anime_id, status, updated_at, progress, total_episodes, is_favourite, rewatches, notes',
  'anime_id, status, updated_at, progress, total_episodes',
  'anime_id, status, updated_at',
];

async function readAccount(supabase: SupabaseClient, userId: string): Promise<Entries> {
  for (const columns of COLUMNS) {
    const rows: Row[] = [];
    let failed = false;
    // Supabase returns at most 1000 rows at a time.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('anime_tracking')
        .select(columns)
        .eq('user_id', userId)
        .order('anime_id')
        .range(from, from + 999);
      if (error) {
        failed = true;
        break;
      }
      rows.push(...((data ?? []) as unknown as Row[]));
      if (!data || data.length < 1000) break;
    }
    if (failed) continue;
    return Object.fromEntries(
      rows.map((r) => [
        r.anime_id,
        {
          status: r.status,
          progress: r.progress ?? 0,
          total: r.total_episodes ?? null,
          updatedAt: r.updated_at ?? new Date(0).toISOString(),
          favourite: !!r.is_favourite,
          rewatches: r.rewatches ?? 0,
          notes: r.notes ?? '',
        },
      ]),
    );
  }
  throw new Error('Could not read the list');
}

/** Loaded only when someone is signed in; it's the largest script on the page. */
const accounts = () => import('@/lib/supabase/client');

const timeout = <T,>(p: PromiseLike<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

function send(id: number, body: Record<string, unknown>, keepalive = false) {
  return fetch('/api/tracking', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ animeId: id, ...body }),
    keepalive,
  }).then((res) => {
    if (!res.ok) throw new Error(String(res.status));
  });
}

/** The API's names for an entry's fields. */
function toBody({ status, progress, total, favourite, rewatches, notes }: Patch): Record<string, unknown> {
  return { status, progress, totalEpisodes: total ?? undefined, favourite, rewatches, notes };
}

const ListContext = createContext<ListValue | null>(null);

export function ListProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Entries>({});
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<Account | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [spare, setSpare] = useState(0);
  const [round, setRound] = useState(0);

  const now = useRef(entries);
  const account = useRef<Account | null>(null);
  /** Unsaved changes per show, and what the server last confirmed. */
  const pending = useRef(
    new Map<number, { patch: Patch; before: Entry | undefined; timer: ReturnType<typeof setTimeout> }>(),
  );

  const put = useCallback((next: Entries) => {
    now.current = next;
    setEntries(next);
    if (!account.current) writeDevice(next);
  }, []);

  /* ---- which list is this? ---- */

  useEffect(() => {
    let gone = false;

    // In a transition, so a page that's still arriving finishes first (see PrefsContext).
    const show = (who: Account | null, cantReach: boolean, onDevice: number) =>
      startTransition(() => {
        setEntries(now.current);
        setUser(who);
        setUnreachable(cantReach);
        setSpare(onDevice);
        setReady(true);
      });

    const openDeviceList = (cantReach: boolean) => {
      account.current = null;
      now.current = readDevice();
      show(null, cantReach, 0);
    };

    (async () => {
      // Nobody has signed in here, so don't make the page wait on Supabase.
      if (!document.cookie.includes('sb-')) return openDeviceList(false);
      try {
        const { createClient, isSupabaseConfigured } = await accounts();
        if (!isSupabaseConfigured()) return openDeviceList(false);
        const supabase = createClient();
        const { data, error } = await timeout(supabase.auth.getSession(), PATIENCE);
        if (gone) return;
        if (!data.session) return openDeviceList(error?.name === 'AuthRetryableFetchError');

        const { id, email = '' } = data.session.user;
        const [list, profile] = await timeout(
          Promise.all([
            readAccount(supabase, id),
            supabase.from('profiles').select('display_name').eq('id', id).maybeSingle(),
          ]),
          PATIENCE * 2,
        );
        if (gone) return;
        const who = { id, email, name: (profile.data?.display_name as string | undefined) ?? null };
        account.current = who;
        now.current = list;
        show(who, false, Object.keys(readDevice()).length);
      } catch {
        if (!gone) openDeviceList(true);
      }
    })();

    return () => {
      gone = true;
    };
  }, [round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);

  /* ---- saving ---- */

  const flush = useCallback(
    (id: number, leaving = false) => {
      const job = pending.current.get(id);
      if (!job) return;
      clearTimeout(job.timer);
      pending.current.delete(id);
      // Status always goes along: a brand-new row can't be created without one.
      send(id, toBody({ ...job.patch, status: now.current[id]?.status }), leaving).catch((e: Error) => {
        if (leaving) return;
        const next = { ...now.current };
        if (job.before) next[id] = job.before;
        else delete next[id];
        put(next);
        if (e.message === '401') toast('You’ve been signed out. Sign in again to save.', 'confused');
        else toast('That didn’t save.', 'lost', { label: 'Try again', run: () => saveRef.current(id, job.patch) });
      });
    },
    [put],
  );

  const save = useCallback(
    (id: number, patch: Patch) => {
      const old = now.current[id];
      put({ ...now.current, [id]: { ...(old ?? blank()), ...patch, updatedAt: new Date().toISOString() } });
      if (!account.current) return;
      const job = pending.current.get(id);
      clearTimeout(job?.timer);
      pending.current.set(id, {
        patch: { ...job?.patch, ...patch },
        before: job ? job.before : old,
        timer: setTimeout(() => flush(id), SAVE_DELAY),
      });
    },
    [flush, put],
  );
  const saveRef = useRef(save);
  saveRef.current = save;

  const remove = useCallback(
    (id: number) => {
      const old = now.current[id];
      if (!old) return;
      const job = pending.current.get(id);
      clearTimeout(job?.timer);
      pending.current.delete(id);
      const { [id]: _, ...rest } = now.current;
      put(rest);
      if (!account.current) return;
      send(id, { status: null }).catch(() => {
        put({ ...now.current, [id]: old });
        toast('Couldn’t remove that. Check your connection.', 'lost');
      });
    },
    [put],
  );

  // Closing the tab shouldn't lose the last tap.
  useEffect(() => {
    const leave = () => [...pending.current.keys()].forEach((id) => flush(id, true));
    addEventListener('pagehide', leave);
    return () => removeEventListener('pagehide', leave);
  }, [flush]);

  /* ---- bringing lists in ---- */

  const importList = useCallback(
    async (list: ImportEntry[]) => {
      if (!account.current) {
        put(mergeFurthest(now.current, list));
        return list.length;
      }
      const res = await fetch('/api/tracking/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: list, merge: 'furthest' }),
      });
      if (!res.ok) throw new Error('Import failed');
      const { imported } = (await res.json()) as { imported: number };
      reload();
      return imported;
    },
    [put, reload],
  );

  const moveToAccount = useCallback(async () => {
    const device = readDevice();
    const list = Object.entries(device).map(([id, e]) => ({
      animeId: Number(id),
      status: e.status,
      progress: e.progress,
      totalEpisodes: e.total,
    }));
    try {
      await importList(list);
      // The bulk import only knows status and progress; the personal bits go one by one.
      for (const [id, { status, favourite, rewatches, notes }] of Object.entries(device)) {
        if (favourite || rewatches || notes) {
          const kept = now.current[Number(id)]?.status ?? status;
          await send(
            Number(id),
            toBody({
              status: FURTHEST[kept] > FURTHEST[status] ? kept : status,
              ...(favourite && { favourite }),
              ...(rewatches && { rewatches }),
              ...(notes && { notes }),
            }),
          );
        }
      }
      writeDevice({});
      reload();
      toast(`Moved ${list.length} ${list.length === 1 ? 'show' : 'shows'} to your account`, 'cheer');
    } catch {
      toast('Couldn’t move them over. They’re still safe on this device.', 'lost');
    }
  }, [importList, reload]);

  /* ---- account ---- */

  const rename = useCallback(async (name: string) => {
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name: name }),
    }).catch(() => null);
    if (!res?.ok) return false;
    if (account.current) {
      account.current = { ...account.current, name };
      setUser(account.current);
    }
    return true;
  }, []);

  const signOut = useCallback(async () => {
    [...pending.current.keys()].forEach((id) => flush(id, true));
    await (await accounts()).createClient().auth.signOut();
    reload();
  }, [flush, reload]);

  const value = useMemo(
    () => ({ entries, ready, user, unreachable, spare, save, remove, importList, moveToAccount, rename, signOut, reload }),
    [entries, ready, user, unreachable, spare, save, remove, importList, moveToAccount, rename, signOut, reload],
  );

  return <ListContext.Provider value={value}>{children}</ListContext.Provider>;
}

export function useList() {
  const ctx = useContext(ListContext);
  if (!ctx) throw new Error('useList must be used within ListProvider');
  return ctx;
}
