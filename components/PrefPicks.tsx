'use client';

import { usePrefs, type Prefs } from '@/context/PrefsContext';
import { Seg } from './Seg';

const THEMES = [
  { id: 'auto', label: 'Auto' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
] as const;

const TITLES = [
  { id: 'english', label: 'English' },
  { id: 'romaji', label: 'Romaji' },
] as const;

const ZONES = [
  { id: 'LOCAL', label: 'My time' },
  { id: 'JST', label: 'Japan' },
] as const;

export function ThemePick() {
  const { theme, setPrefs } = usePrefs();
  return (
    <Seg
      label="Appearance"
      value={theme || 'auto'}
      options={THEMES}
      onPick={(t) => setPrefs({ theme: t === 'auto' ? '' : (t as Prefs['theme']) })}
    />
  );
}

export function TitlesPick() {
  const { titles, setPrefs } = usePrefs();
  return <Seg label="Titles" value={titles} options={TITLES} onPick={(t) => setPrefs({ titles: t })} />;
}

export function ZonePick() {
  const { zone, setPrefs } = usePrefs();
  return <Seg label="Schedule times" value={zone} options={ZONES} onPick={(z) => setPrefs({ zone: z })} />;
}
