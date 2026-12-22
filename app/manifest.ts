import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ANNIE',
    short_name: 'ANNIE',
    description: 'This week’s anime, every season since 2013, and your own list.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0a1013',
    theme_color: '#0a1013',
    categories: ['entertainment'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
