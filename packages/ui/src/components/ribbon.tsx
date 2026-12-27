import { type Ribbon, strandOf } from '../ribbon/geometry'

type RibbonProps = {
  id: string
  ribbon: Ribbon
  /** Width of the thin line and of the pale edge that keeps it readable over a picture. */
  thin: number
  edge: number
  thick: number
  /** Where it crosses itself, the stretch that lies on top (shares of the thick part). */
  over?: readonly [from: number, to: number]
}

/** Draws itself out of both ends and meets in the middle. Goes inside an `<svg>`. */
export function RibbonShape({ id, ribbon, thin, edge, thick, over }: RibbonProps) {
  const top = over && strandOf(ribbon, ...over)
  const drawn = { pathLength: 1, strokeDasharray: 1, className: 'animate-draw motion-reduce:animate-none' }
  const band = { ...drawn, style: { animationDelay: '500ms', animationDuration: '900ms' } }
  const line = { ...drawn, style: { animationDuration: '700ms' } }
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <mask id={`${id}-reveal`} maskUnits="userSpaceOnUse" x="-10%" y="-30%" width="120%" height="160%">
        <g stroke="white" strokeWidth={thick + edge * 2 + 12} strokeLinecap="butt">
          <path d={ribbon.bandFromLeft} {...band} />
          <path d={ribbon.bandFromRight} {...band} />
        </g>
      </mask>
      <g className="stroke-page" strokeWidth={thin + edge * 2}>
        <path d={ribbon.fromLeft} {...line} />
        <path d={ribbon.fromRight} {...line} />
      </g>
      <g mask={`url(#${id}-reveal)`}>
        <path d={ribbon.band} className="stroke-page" strokeWidth={edge * 2} />
        <path d={ribbon.band} className="fill-ribbon" />
        {top && <path d={top.sides} className="stroke-page" strokeWidth={edge * 4} strokeLinecap="butt" />}
        {top && <path d={top.band} className="fill-ribbon" />}
      </g>
      <g className="stroke-ribbon" strokeWidth={thin}>
        <path d={ribbon.fromLeft} {...line} />
        <path d={ribbon.fromRight} {...line} />
      </g>
    </g>
  )
}
