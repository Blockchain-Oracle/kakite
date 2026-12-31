'use client'
import { FAULTS } from '@kakite/core/faults'

export default function Broke({ reset }: { reset: () => void }) {
  return (
    <main className="empty" style={{ margin: 'auto' }}>
      <p>{FAULTS.broke.says}</p>
      <p className="gap">
        <button type="button" className="btn" onClick={reset}>
          Try again
        </button>
      </p>
    </main>
  )
}
