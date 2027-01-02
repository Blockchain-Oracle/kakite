// Three things to try, as long as nothing lies on the desk yet.
import type { Thread } from '@kakite/core/inbox/thread'
import { useEffect, useState } from 'react'
import { device } from '../../engine/device.ts'
import { useDesk } from '../../frame/desk.tsx'
import { useShape } from '../../frame/shape-context.ts'
import { TheirLetter } from '../../moments/their-letter.tsx'

export function Starters() {
  const { keep, say } = useShape()
  const { clear } = useDesk()
  const mac = Boolean(device().over)
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme:dark)')
    const update = () =>
      setDark(
        document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : media.matches,
      )
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    media.addEventListener('change', update)
    update()
    return () => {
      observer.disconnect()
      media.removeEventListener('change', update)
    }
  }, [])
  const items = [
    { kind: 'egg', words: 'What can I cook with eggs and rice?' },
    mac
      ? { kind: dark ? 'sun' : 'moon', words: dark ? 'Make my Mac light.' : 'Make my Mac dark.' }
      : { kind: 'bubble', words: 'How do I say no to a friend?' },
    { kind: 'letter', words: 'Sign this letter to me.' },
  ]
  const tryIt = (kind: string, words: string) => {
    clear()
    if (kind === 'letter') {
      say(<ExampleLetter done={() => say(null)} />)
    } else void keep(words, { typed: true, example: true })
  }
  return (
    <section className="starters" aria-label="Try one">
      {items.map(({ kind, words }) => (
        <button key={kind} className="starter" data-kind={kind} onClick={() => tryIt(kind, words)}>
          <span>{words}</span>
          <img src={'/desk/' + kind + '.svg'} alt="" />
        </button>
      ))}
    </section>
  )
}

const RENT = 'From 1 April, your rent will be 1,250 a month. Until then it stays 1,180.',
  DAYS_AGO = 5,
  A_DAY = 86_400_000
/** It's made up, so nothing of theirs is shown or shared. */
const aLetter = (): Thread => ({
  id: 'example',
  at: '',
  app: '',
  about: 'Your rent',
  said: [
    {
      id: 'example',
      by: { name: 'Hill Street Homes' },
      at: new Date(Date.now() - DAYS_AGO * A_DAY).toISOString(),
      words: `Dear tenant,\n\n${RENT}\n\nThe heating will be checked on 14 January, between 9 and 12. Please be at home.`,
    },
  ],
  isNotice: true,
})
function ExampleLetter({ done }: { done: () => void }) {
  const [thread] = useState(aLetter),
    [id] = useState(() => crypto.randomUUID())
  return (
    <TheirLetter
      signs={id}
      part={RENT}
      thread={thread}
      others={NO_OTHERS}
      pick={nothing}
      back={undefined}
      wasRead={nothing}
      begun={undefined}
      look={nothing}
      done={done}
    />
  )
}
const NO_OTHERS: readonly Thread[] = [],
  nothing = () => {}
