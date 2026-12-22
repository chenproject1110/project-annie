'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useList } from '@/context/ListContext';
import { usePrefs } from '@/context/PrefsContext';
import { useAdmin } from '@/lib/useAdmin';
import { ChangePassword } from './ChangePassword';
import { ThemePick, TitlesPick, ZonePick } from './PrefPicks';
import { toast } from './Toaster';

function Row({ name, about, children }: { name: string; about?: ReactNode; children: ReactNode }) {
  return (
    <li>
      <div>
        <b>{name}</b>
        {about && <p>{about}</p>}
      </div>
      {children}
    </li>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
    />
  );
}

export function SettingsList() {
  const { minimal, spoilerSafe, setPrefs } = usePrefs();
  const { user, unreachable, signOut } = useList();
  const admin = useAdmin();
  const router = useRouter();
  const leave = () =>
    signOut().then(
      () => {
        toast('Signed out');
        router.push('/');
      },
      () => toast('Couldn’t sign out. Try again.'),
    );

  return (
    <>
      <ul className="sets">
        <Row name="Appearance" about="Auto follows your device.">
          <ThemePick />
        </Row>
        <Row name="Titles">
          <TitlesPick />
        </Row>
        <Row name="Schedule times" about="Whose clock the week and air dates use.">
          <ZonePick />
        </Row>
        <Row name="Just the essentials" about="Hides the synopsis, details and theme songs on a show’s page.">
          <Switch on={minimal} label="Just the essentials" onChange={(v) => setPrefs({ minimal: v })} />
        </Row>
        <Row name="Avoid spoilers" about="Blurs the synopsis of shows you’re part-way through.">
          <Switch on={spoilerSafe} label="Avoid spoilers" onChange={(v) => setPrefs({ spoilerSafe: v })} />
        </Row>
        <Row name="Bring in a list" about="From AniList or MyAnimeList.">
          <Link href="/import" className="btn soft">
            Import
          </Link>
        </Row>
        <Row
          name="Account"
          about={
            user
              ? user.email
              : unreachable
                ? 'The account server isn’t answering, so your list is on this device for now.'
                : 'Your list is saved on this device.'
          }
        >
          {user ? (
            <button type="button" className="btn soft" onClick={leave}>
              Sign out
            </button>
          ) : (
            <Link href="/login" className="btn soft">
              Sign in
            </Link>
          )}
        </Row>
        {user && <ChangePassword />}
        {admin && (
          <Row name="People" about="You’re ANNIE’s super admin. Make accounts for other people, or help them back in.">
            <Link href="/admin" className="btn soft">
              Open
            </Link>
          </Row>
        )}
      </ul>
      <p className="hint mt-7">
        Anime data and artwork come from{' '}
        <a href="https://anilist.co" target="_blank" rel="noopener noreferrer" className="link">
          AniList
        </a>
        , theme songs from{' '}
        <a href="https://animethemes.moe" target="_blank" rel="noopener noreferrer" className="link">
          AnimeThemes
        </a>{' '}
        and MyAnimeList. Misspelled searches are sorted out by{' '}
        <a href="https://kitsu.io" target="_blank" rel="noopener noreferrer" className="link">
          Kitsu
        </a>
        .
      </p>
    </>
  );
}
