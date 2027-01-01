// A message went: its words go into the picture of whoever gets them, and then only who that was stays.
import { useEffect, useRef, useState } from 'react'
import { reduced } from '../use/reduced.ts'

const WORD_MS = 460,
  NEXT_WORD_MS = 26,
  ALL_WORDS_MS = 420,
  /** Nobody can follow more of them. */ MOST_WORDS = 80

type OnScreen = { says: string; at: DOMRect }
function wordsIn(text: Element): OnScreen[] {
  const all: OnScreen[] = [],
    range = document.createRange(),
    walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT)
  while (walker.nextNode() && all.length < MOST_WORDS) {
    const node = walker.currentNode
    for (const { 0: says, index } of (node.textContent ?? '').matchAll(/\S+/g)) {
      range.setStart(node, index)
      range.setEnd(node, index + says.length)
      const at = range.getBoundingClientRect()
      if (at.width) all.push({ says, at })
    }
  }
  return all
}

async function goInto(text: HTMLElement, who: Element) {
  const words = wordsIn(text),
    to = who.getBoundingClientRect(),
    { font, color } = getComputedStyle(text),
    spring = getComputedStyle(text).getPropertyValue('--spring'),
    step = Math.min(NEXT_WORD_MS, ALL_WORDS_MS / words.length)
  text.style.visibility = 'hidden'
  const flying = words.map(({ says, at }, i) => {
    const one = document.createElement('span')
    one.textContent = says
    Object.assign(one.style, {
      position: 'fixed',
      zIndex: '99',
      left: `${at.left}px`,
      top: `${at.top}px`,
      font,
      lineHeight: `${at.height}px`,
      color,
      pointerEvents: 'none',
    })
    document.body.append(one)
    const x = to.left + to.width / 2 - at.left,
      y = to.top + to.height / 2 - at.top
    return one
      .animate(
        [
          { opacity: 1 },
          { opacity: 1, offset: 0.7 },
          { transform: `translate(${x}px, ${y}px) scale(0.08)`, opacity: 0 },
        ],
        { duration: WORD_MS, delay: i * step, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' },
      )
      .finished.finally(() => one.remove())
  })
  await Promise.allSettled(flying)
  who.animate([{ transform: 'none' }, { transform: 'scale(1.16)', offset: 0.35 }, { transform: 'none' }], {
    duration: WORD_MS,
    easing: spring,
  })
}

/** `isOnlyHead`: they've left. Something that had gone before it was opened shows only that at once. */
export function useWordsLeave(hasGone: boolean) {
  const words = useRef<HTMLDivElement>(null),
    who = useRef<HTMLDivElement>(null),
    [isOnlyHead, setIsOnlyHead] = useState(hasGone)
  useEffect(() => {
    if (!hasGone) return
    let isThere = true
    const text = words.current,
      face = who.current?.firstElementChild
    void (text && face && !reduced() ? goInto(text, face) : Promise.resolve()).then(() => {
      if (isThere) setIsOnlyHead(true)
    })
    return () => {
      isThere = false
      setIsOnlyHead(false)
      text?.style.removeProperty('visibility')
    }
  }, [hasGone])
  return { words, who, isOnlyHead: hasGone && isOnlyHead }
}
