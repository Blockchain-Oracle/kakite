import { Fragment, type ReactNode } from 'react'

/** Fills "Remind you {what} on {day}." The joining words stay quiet, so the facts stand out by themselves. */
export const Holes = ({ sentence, fill }: { sentence: string; fill: Partial<Record<string, ReactNode>> }) => (
  <p className="text-title leading-[1.3] font-medium text-pretty text-field [overflow-wrap:anywhere]">
    {sentence.split(/(\{\w+\})/).map((part, i) => (
      <Fragment key={i}>{part.startsWith('{') ? fill[part.slice(1, -1)] : part}</Fragment>
    ))}
  </p>
)
