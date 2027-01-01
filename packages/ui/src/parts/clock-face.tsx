// A small clock with its two hands. What it shows is the time it's about, so a timer and an alarm never look the same.
const MIDDLE = 23,
  SHORT = 9,
  LONG = 15
const to = (degrees: number, length: number) => {
  const turned = (degrees * Math.PI) / 180
  return `M${MIDDLE} ${MIDDLE}L${(MIDDLE + Math.sin(turned) * length).toFixed(1)} ${(MIDDLE - Math.cos(turned) * length).toFixed(1)}`
}
/** A timer begins at twelve, and its long hand stands on how many minutes it was. */
export const ClockFace = ({ hours, minutes }: { hours: number; minutes: number }) => (
  <svg className="clock-face" viewBox="0 0 46 46" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden>
    <path d="M23 5v3M41 23h-3M23 41v-3M5 23h3" strokeWidth="2" opacity=".45" />
    <path d={to(hours * 30 + minutes / 2, SHORT)} strokeWidth="4" />
    <path d={to(minutes * 6, LONG)} strokeWidth="2.6" />
  </svg>
)
