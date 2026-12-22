'use client';

import type { Show } from '@/lib/anilist';
import { useArt } from '@/lib/useArt';
import { useTitle } from '@/context/PrefsContext';

/** The large artwork on a show's sheet or page. */
export function Art({ show }: { show: Show }) {
  const src = useArt(show);
  const title = useTitle();
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={`${title(show)} artwork`} draggable={false} /> : null;
}
