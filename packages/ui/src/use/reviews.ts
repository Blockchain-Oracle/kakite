import type { Card } from '@kakite/core/cards/card'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { matches, type Review } from '../engine/kept/reviews.ts'
import { useEngine } from './provider.tsx'

export function useReviews(owner?: string) {
  const engine = useEngine()
  const { data } = useQuery(engine.reviews.question)
  return useMemo(() => {
    const index = new Map<string, Review>()
    for (const row of data ?? []) if (row.owner === owner) index.set(row.id, row)
    return (card: Card) => {
      const row = index.get(card.id)
      return row && matches(row, card) ? row.choices?.[0] : undefined
    }
  }, [data, owner])
}
