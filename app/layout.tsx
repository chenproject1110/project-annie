import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { Dock } from '@/components/Dock';
import { Intro } from '@/components/Intro';
import { Pages } from '@/components/Pages';
import { RadioScreen } from '@/components/RadioScreen';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { SheetProvider } from '@/components/Sheet';
import { SlowNote } from '@/components/Slow';
import { Toaster } from '@/components/Toaster';
import { TopBar } from '@/components/TopBar';
import { ListProvider } from '@/context/ListContext';
import { PrefsProvider, prefsScript } from '@/context/PrefsContext';
import { picScript } from '@/lib/pic';

// Two files instead of Google's 120; see app/fonts/README.md.
const latin = localFont({
  src: './fonts/mplus1-latin.woff2',
  weight: '100 900',
  variable: '--font-latin',
  adjustFontFallback: false,
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
});
/** Macrons and other accents, for romaji and studio names. Only fetched when a page needs one. */
const latinExt = localFont({
  src: './fonts/mplus1-latin-ext.woff2',
  weight: '100 900',
  variable: '--font-latin-ext',
  adjustFontFallback: false,
  preload: false,
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e4ebed' },
    { media: '(prefers-color-scheme: dark)', color: '#0a1013' },
  ],
};

export const metadata: Metadata = {
  title: 'ANNIE',
  description: 'This week’s anime, every season since 2013, and your own list. Powered by AniList.',
  keywords: ['anime', 'schedule', 'anilist', 'seasons'],
  applicationName: 'ANNIE',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ANNIE',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script below sets the theme on <html> before React arrives.
    <html lang="en" className={`${latin.variable} ${latinExt.variable}`} suppressHydrationWarning>
      {/* No <head> of our own: Netlify adds a line there, and React would throw the server's page away over it. */}
      <body>
        {/* Two, because the first comes from a client file: here it's only a reference, not text. */}
        <script dangerouslySetInnerHTML={{ __html: prefsScript }} />
        <script dangerouslySetInnerHTML={{ __html: picScript }} />
        <Intro />
        <PrefsProvider>
          <ListProvider>
            <SheetProvider dock={<Dock />}>
              <TopBar />
              <Pages>{children}</Pages>
            </SheetProvider>
            <RadioScreen />
            <SlowNote />
            <Toaster />
          </ListProvider>
        </PrefsProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
