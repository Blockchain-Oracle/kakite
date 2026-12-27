/** The K: a stem, and two fingers of a hand. Drawn in the colour of the words around it. */
export function Mark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 46" aria-hidden fill="currentColor" className={`shrink-0 ${className}`}>
      <path d="M2 9a5.6 5.6 0 0 1 11.2 0v29A5.6 5.6 0 0 1 2 38Z" />
      <path d="M16 20V7a5.4 5.4 0 0 1 10.8 0v5l8.7-8.5a5.35 5.35 0 1 1 7.5 7.6L27.8 26.3l14.1 7.2a5.4 5.4 0 1 1-5 9.6l-15.2-8C16.6 32.4 16 27.4 16 20Z" />
    </svg>
  )
}
