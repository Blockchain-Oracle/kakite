'use client'

import { BookOpenText, Captions, Hand, Phone } from 'lucide-react'
import { type ReactNode, ViewTransition } from 'react'
import type { Job } from '@app/core/constants/jobs'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { useFrame } from './frame'

const ICON: Record<Job, typeof Hand> = { sign: Hand, read: BookOpenText, videos: Captions, calls: Phone }

type JobBarProps = {
  /** Unset on a page that isn't one of the jobs. */
  at?: Job
  /** Something is running that only Stop or Cancel should end, so the other jobs step aside. */
  isBusy?: boolean
  /** The key for this job. On a phone it takes this job's own seat in the bar. */
  children?: ReactNode
}

/**
 * On a phone, all the jobs sit in one bar under the thumb, and the seat of the job you're in is its key.
 * Move to another and the key folds back into an icon while that one opens. On a laptop the header holds the jobs.
 */
export function JobBar({ at, isBusy = false, children }: JobBarProps) {
  const { places, LinkTo } = useFrame()
  // In the Mac's window the header always holds the jobs, so there's only the key.
  if (places.length === 0) return children
  return (
    <nav aria-label={PRODUCT_NAME} className="job-bar" data-open={at !== undefined} data-busy={isBusy}>
      {places.map(({ id, name, short, href }) => {
        const Icon = ICON[id]
        return (
          <ViewTransition key={id} name={`seat-${id}`} share="seat" default="none">
            {id === at ? (
              <div className="job-key">{children}</div>
            ) : (
              <LinkTo href={href} className="job-seat" aria-label={name} inert={isBusy}>
                <Icon aria-hidden />
                <span aria-hidden className="job-short">{short}</span>
                <span aria-hidden className="job-name">{name}</span>
              </LinkTo>
            )}
          </ViewTransition>
        )
      })}
    </nav>
  )
}
