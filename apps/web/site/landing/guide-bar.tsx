'use client'

import { useEffect } from 'react'
import { mayGuide, startGuide, stopGuide, useGuide } from './guide'
import type { LandingWords } from './words'

/** Says the page is moving by itself, and stops it. */
export function GuideBar({ words }: { words: LandingWords['guide'] }) {
  const along = useGuide()
  useEffect(() => {
    if (mayGuide()) startGuide()
    return stopGuide
  }, [])
  return (
    <div className="guide" data-on={along !== undefined} data-begins={along === 0} inert={along === undefined}>
      <span className="guide-line" style={{ scale: `${along ?? 0} 1` }} />
      {words.now}
      <button type="button" onClick={stopGuide}>
        {words.stop}
      </button>
    </div>
  )
}
