import { useEffect, useState } from 'react';
import type { Show } from './anilist';
import { artOf, isSoft, sharpen } from './sharpen';

/** A show's artwork, for places that show it large. Starts as the cover, and sharpens if AniList's is tiny. */
export function useArt(show: Show): string {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!isSoft(show)) return;
    let gone = false;
    sharpen(show).then(() => !gone && redraw((n) => n + 1));
    return () => {
      gone = true;
    };
  }, [show]);
  return artOf(show);
}
