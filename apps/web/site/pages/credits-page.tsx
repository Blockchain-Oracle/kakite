import type { ReactNode } from 'react'
import type { Language } from '@app/core/i18n'
import { textButtonLook } from '@app/ui/components/button'
import { CODE_USED } from './code-used'
import { PageFrame, WRAP } from './page-frame'
import { siteWords } from './words'

type Part = { name: string; licence: string; link: string }

/** What was made by others and didn't come as a package. */
const PIECES: readonly Part[] = [
  { name: 'DM Sans', licence: 'OFL-1.1', link: 'https://github.com/googlefonts/dm-fonts' },
  { name: 'circle-flags', licence: 'MIT', link: 'https://github.com/HatScripts/circle-flags' },
  { name: 'React Bits: Infinite Menu', licence: 'MIT + Commons Clause', link: 'https://github.com/DavidHDev/react-bits' },
  { name: 'Motion Primitives: Text Morph', licence: 'MIT', link: 'https://github.com/ibelick/motion-primitives' },
  { name: 'New General Service List 1.2, Browne, Culligan and Phillips', licence: 'CC BY-SA 4.0', link: 'https://www.newgeneralservicelist.com' },
  { name: 'MediaPipe: gesture recognizer, BlazeFace', licence: 'Apache-2.0', link: 'https://github.com/google-ai-edge/mediapipe' },
]

const Group = ({ name, children }: { name: string; children: ReactNode }) => (
  <section className="grid gap-x-12 gap-y-5 border-t border-line py-8 lg:grid-cols-[19rem_1fr] lg:py-10">
    <h2 className="text-card font-semibold text-balance">{name}</h2>
    <div>{children}</div>
  </section>
)

const Parts = ({ list }: { list: readonly Part[] }) => (
  <ul className="-mt-2.5">
    {list.map(({ name, licence, link }) => (
      <li key={name} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-line/70 py-1.5 last:border-b-0">
        <a href={link} target="_blank" rel="noreferrer" className={`${textButtonLook} -ml-2 whitespace-normal`}>
          {name}
        </a>
        <span className="text-body text-ink-quiet">{licence}</span>
      </li>
    ))}
  </ul>
)

export function CreditsPage({ language }: { language: Language }) {
  const { credits: words } = siteWords(language)
  return (
    <PageFrame language={language} page="credits">
      <div className={`${WRAP} pt-32 lg:pt-40`}>
        <h1 className="text-section font-[640]">{words.title}</h1>
        <p className="mt-5 mb-14 max-w-[26em] text-lead text-pretty text-ink-quiet lg:mb-20">{words.lead}</p>
        <Group name={words.services.name}>
          <dl className="grid gap-5 text-reading">
            {words.services.list.map(({ name, body }) => (
              <div key={name}>
                <dt className="font-semibold">{name}</dt>
                <dd className="max-w-[42rem] text-pretty text-ink-quiet">{body}</dd>
              </div>
            ))}
          </dl>
        </Group>
        {[words.signers, words.voices].map(({ name, body }) => (
          <Group key={name} name={name}>
            <p className="max-w-[42rem] text-reading text-pretty">{body}</p>
          </Group>
        ))}
        <Group name={words.parts}>
          <Parts list={PIECES} />
        </Group>
        <Group name={words.code}>
          <Parts list={CODE_USED} />
          <a href="/licences.txt" target="_blank" className={`${textButtonLook} mt-4 -ml-2`}>
            {words.texts}
          </a>
        </Group>
      </div>
    </PageFrame>
  )
}
