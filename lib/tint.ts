import type { CSSProperties } from 'react';
import type { Show } from './anilist';

/** The colour that tints a surface around a show's artwork. */
export const tint = (show: Pick<Show, 'color'>) => ({ '--c': show.color ?? '#8aa0a8' }) as CSSProperties;
