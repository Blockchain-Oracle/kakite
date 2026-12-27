'use client'

import { useEffect } from 'react'
import type { Language } from '@app/core/i18n'
import { type Mine, NOTHING_YET } from '@app/core/mine/contract'
import { keepMine } from '@app/ui/hooks/use-mine'
import { MineScreen } from '@app/ui/mine/mine-screen'

const NAMES = ['Adaeze', 'Okafor', 'Siobhan', 'Kakite', 'Xiomara', 'Dr. Nwachukwu', 'Gallaudet University', 'Tunde', 'Metformin']
const some: Mine = {
  words: NAMES.map((text, i) => ({ id: String(i), text, misread: i === 1 ? ['Ocafor', 'Oak For'] : [] })),
  fixed: [],
  shortcuts: [
    { id: 'a', sign: 'my address', writes: '12 Allen Avenue\nIkeja, Lagos' },
    { id: 'b', sign: 'I am Deaf', writes: 'I’m Deaf. Please write to me, or book an ASL interpreter. I can’t take phone calls.' },
  ],
  ways: [
    { id: 'w', name: 'Email to my boss', how: 'Start with Hi Dana. Short and polite. End with Thanks.', tried: { was: 'I can’t come tomorrow.', now: 'Hi Dana, I can’t come tomorrow. Thanks' } },
    { id: 'v', name: 'Texting friends', how: 'All lower case, no periods.' },
  ],
}
export const MINE_STATES: Record<string, Mine> = {
  'mine-empty': NOTHING_YET,
  mine: some,
  'mine-many': { ...some, words: Array.from({ length: 300 }, (_, i) => ({ id: String(i), text: `${NAMES[i % NAMES.length]} ${i}`, misread: [] })) },
}

/** Their words, kept on this device as they'd be. */
export function MineShot({ state, language }: { state: string; language: Language }) {
  useEffect(() => keepMine(MINE_STATES[state] ?? NOTHING_YET), [state])
  return <MineScreen language={language} />
}
