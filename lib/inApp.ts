import { headers } from 'next/headers';

/**
 * Whether someone is coming from another page of ANNIE. Next holds such a page back, its loading
 * state too, until the tab's title is known. Those pages then name the tab with <TabName> once
 * they're there, instead of leaving a tap without an answer while AniList thinks.
 */
export const inApp = () => headers().has('next-url');
