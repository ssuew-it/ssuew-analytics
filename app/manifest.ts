import type { MetadataRoute } from 'next'

/** Aplikacja na ekranie głównym telefonu. Na iPhonie dopiero wtedy działają powiadomienia. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'D.E.C.K.',
    short_name: 'DECK',
    description: 'Centrum dowodzenia Samorządu Studentów UEW',
    lang: 'pl',
    start_url: '/',
    display: 'standalone',
    background_color: '#07090D',
    theme_color: '#07090D',
    icons: [
      { src: '/ikona-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/ikona-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
