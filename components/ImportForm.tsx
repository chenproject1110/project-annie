'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Upload } from 'lucide-react';
import { fetchAniListUserList, resolveMalIds, type ImportEntry } from '@/lib/anilist';
import { useList } from '@/context/ListContext';
import { WithAnnie } from './Friend';
import { Seg } from './Seg';

const SOURCES = [
  { id: 'anilist', label: 'AniList' },
  { id: 'mal', label: 'MyAnimeList' },
] as const;
type Source = (typeof SOURCES)[number]['id'];

const MAL_STATUS: Record<string, string> = {
  Watching: 'watching',
  Completed: 'completed',
  'On-Hold': 'paused',
  Dropped: 'dropped',
  'Plan to Watch': 'planning',
};

/** Something the reader can fix, as opposed to a failed request. */
class Problem extends Error {}

async function readMalExport(file: File): Promise<{ list: ImportEntry[]; missed: number }> {
  if (/\.gz$/i.test(file.name)) throw new Problem('That file is still zipped. Extract the .xml inside it first.');
  const doc = new DOMParser().parseFromString(await file.text(), 'application/xml');
  const text = (el: Element, tag: string) => el.getElementsByTagName(tag)[0]?.textContent?.trim() ?? '';
  const rows = [...doc.getElementsByTagName('anime')]
    .map((el) => ({
      mal: Number(text(el, 'series_animedb_id')),
      status: MAL_STATUS[text(el, 'my_status')],
      progress: Number(text(el, 'my_watched_episodes')) || 0,
    }))
    .filter((r) => r.mal && r.status);
  if (rows.length === 0) throw new Problem('There’s no anime in that file. Choose the anime list export from MyAnimeList.');

  const ids = await resolveMalIds(rows.map((r) => r.mal));
  const list = rows.flatMap(({ mal, status, progress }) => {
    const match = ids.get(mal);
    return match ? [{ animeId: match.id, status, progress, totalEpisodes: match.episodes }] : [];
  });
  if (list.length === 0) throw new Problem('AniList didn’t recognise any of those titles. Wait a minute and try again.');
  return { list, missed: rows.length - list.length };
}

export function ImportForm() {
  const { importList, user, ready } = useList();
  const [source, setSource] = useState<Source>('anilist');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState<{ count: number; missed: number } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const run = async (read: () => Promise<{ list: ImportEntry[]; missed: number }>) => {
    setBusy(true);
    setProblem('');
    try {
      const { list, missed } = await read();
      setDone({ count: await importList(list), missed });
    } catch (e) {
      setProblem(e instanceof Problem ? e.message : 'The import didn’t go through. Nothing was changed, so you can try again.');
    } finally {
      setBusy(false);
    }
  };

  const fromAniList = (e: FormEvent) => {
    e.preventDefault();
    const user = name.trim();
    if (!user) return;
    run(async () => {
      const list = await fetchAniListUserList(user).catch((err: Error) => {
        if (/404|not found|private/i.test(err.message)) {
          throw new Problem(`AniList has no public list for “${user}”. Check the spelling, and that the profile isn’t private.`);
        }
        throw err;
      });
      if (list.length === 0) throw new Problem(`${user}’s anime list is empty.`);
      return { list, missed: 0 };
    });
  };

  if (done) {
    return (
      <WithAnnie mood="cheer" size={150}>
        <p role="status">
          {done.count} {done.count === 1 ? 'show is' : 'shows are'} now in your library
          {user ? '' : ', saved on this device'}.
          {done.missed > 0 && ` ${done.missed} couldn’t be found on AniList.`}
        </p>
        <Link href="/profile" className="btn mt-6">
          Open library
        </Link>
      </WithAnnie>
    );
  }

  return (
    <div className="form">
      <p className="hint">
        Statuses and watched episodes come across. Shows you already have keep whichever progress is further along.
      </p>
      <Seg
        label="Import from"
        value={source}
        options={SOURCES}
        onPick={(s) => {
          setSource(s);
          setProblem('');
        }}
      />
      {source === 'anilist' ? (
        <form className="grid gap-[18px]" onSubmit={fromAniList}>
          <label className="field">
            AniList username
            <input value={name} autoComplete="off" spellCheck={false} onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="submit" className="btn" disabled={busy || !ready || !name.trim()}>
            {busy ? 'Importing' : 'Import'}
          </button>
        </form>
      ) : (
        <>
          <p>
            On MyAnimeList, open{' '}
            <a
              href="https://myanimelist.net/panel.php?go=export"
              target="_blank"
              rel="noopener noreferrer"
              className="link"
            >
              the export page
            </a>
            , export your anime list, unzip it, then choose the .xml file here.
          </p>
          <input
            ref={file}
            type="file"
            accept=".xml,text/xml,application/xml"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) run(() => readMalExport(f));
            }}
          />
          <button type="button" className="btn" disabled={busy || !ready} onClick={() => file.current?.click()}>
            <Upload size={20} aria-hidden /> {busy ? 'Importing' : 'Choose file'}
          </button>
        </>
      )}
      {problem && (
        <p className="wrong" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
