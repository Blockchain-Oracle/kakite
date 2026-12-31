// Put on a phone's home screen, Kakite opens like an app. Held for a moment, its sign offers the two things that can't wait.
import type { MetadataRoute } from 'next'

const ICON = { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Kakite',
    short_name: 'Kakite',
    description:
      'You sign instead of talking. Kakite writes it where you’re typing, does what you ask, and signs back.',
    start_url: '/home',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [ICON],
    shortcuts: [
      { name: 'Talk with somebody in front of you', short_name: 'In person', url: '/in-person', icons: [ICON] },
      { name: 'Your phrases', short_name: 'Phrases', url: '/in-person/phrases', icons: [ICON] },
    ],
  }
}
