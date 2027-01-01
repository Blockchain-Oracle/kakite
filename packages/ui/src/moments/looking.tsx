// While somebody looks for them and there's nothing to show yet: their own sentence, with the line running under it.
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import { listed } from '@kakite/core/listed'
import type { Place } from '../engine/looks.ts'
import { useInFront } from '../frame/shape-context.ts'
import { AtIt } from './their-letter.tsx'

export const namesOf = (places: readonly Place[]) => listed([...new Set(places.map(({ name }) => name))])

export function Looking({ words, places, done }: { words: string; places: readonly Place[]; done: () => void }) {
  useInFront({
    said: () => undefined,
    heard: (said) => (leavesLetter(said) === 'close' ? (done(), '') : undefined),
  })
  return (
    <div className="reply job does" data-goes="" role="status">
      <div className="job-parts">
        <div className="job-part" data-is="now">
          <p className="part-says" dir="auto">
            <span>{words}</span>
          </p>
        </div>
      </div>
      <AtIt app={places[0]?.app} says={`Looking in ${namesOf(places)}`} stop={done} />
    </div>
  )
}
