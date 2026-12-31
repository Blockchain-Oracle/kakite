import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Film } from '../parts/local-film.tsx'
import { Movement } from '../parts/moving-line.tsx'
import { Above } from './above.tsx'
import { levels } from './levels.ts'
import { lent, people, type Lent, type Representative } from './prompts.ts'

const arriveMs = 1100,
  endMs = 280,
  readMs = 950
const framesASecond = 30

/**
 * Somebody signs for you, where your own camera would be. Their film plays, the shape gets small while it reads, and
 * the words are yours. Nothing is asked of a server, so it can't fail. Without the film the words still come.
 */
export function Lend({ who, says, done }: { who: Representative; says: Lent; done: (words: string) => void }) {
  const { clip, words } = lent(who, says)
  const { face } = people.find((one) => one.id === who)!
  const [phase, enter] = useState<'arrives' | 'signs' | 'ends' | 'reads'>('arrives')
  const film = useRef<HTMLVideoElement>(null)
  const read = useEffectEvent(() => done(words))
  useEffect(() => {
    if (phase === 'signs') return
    const [wait, next] =
      phase === 'arrives'
        ? [arriveMs, () => enter('signs')]
        : phase === 'ends'
          ? [endMs, () => enter('reads')]
          : [readMs, () => read()]
    const id = setTimeout(next, wait)
    return () => clearTimeout(id)
  }, [phase])
  const [hands] = useState(() => ({
    get moves() {
      return (levels[clip] ?? []).slice(0, Math.floor((film.current?.currentTime ?? 0) * framesASecond))
    },
  }))
  return (
    <Above is={phase === 'reads' ? 'small' : 'down'}>
      <div className="pic">
        <span className="cam">
          <Film
            face={face}
            clip={clip}
            video={film}
            play={phase === 'signs'}
            ended={() => enter('ends')}
            failed={() => enter('ends')}
          />
        </span>
        <em>Signs for you</em>
      </div>
      <Movement turn={hands} reads={phase === 'reads'} />
    </Above>
  )
}
