/** They asked this device, or Kakite, for less movement. */
export const reduced = () =>
  document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion: reduce)').matches
