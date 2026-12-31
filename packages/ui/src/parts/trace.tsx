// The mark your signing leaves: how much your hands moved, from the beginning to the end.
const BARS = 14
/** Hands this fast, in heights of the picture a second, fill a bar. */
const FULL = 2.5

export function Trace({ moves }: { moves: readonly number[] }) {
  const bars = Array.from({ length: BARS }, (_, i) => {
    const mine = moves.slice(
      Math.floor((i * moves.length) / BARS),
      Math.max(1, Math.floor(((i + 1) * moves.length) / BARS)),
    )
    return Math.min(1, Math.max(0, ...mine) / FULL)
  })
  return (
    <span className="trace" aria-hidden>
      {bars.map((level, i) => (
        <i key={i} style={{ height: `${18 + 60 * level}%`, animationDelay: `${i * 0.09 - 1}s` }} />
      ))}
    </span>
  )
}
