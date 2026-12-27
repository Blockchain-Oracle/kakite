import { FolderOpen } from 'lucide-react'
import Link from 'next/link'
import { MAC_RELEASE } from '@app/core/constants/mac-release'
import { sitePath } from '@app/core/constants/site'
import { type Language, tryPath } from '@app/core/i18n'
import { buttonLook } from '@app/ui/components/button'
import { PhoneLink } from '../phone/phone-link'
import { Folder } from './folder'
import { Footer } from './footer'
import { GuideBar } from './guide-bar'
import { FIRST_LINES } from './first-lines'
import { Header } from './header'
import { Knows } from './knows'
import { Languages } from './languages'
import { Opening } from './opening'
import { Readings } from './readings'
import { PlusMark } from '../plus-mark'
import { type LandingWords, landingWords } from './words'

const WRAP = 'mx-auto w-[min(90%,84.375rem)]'

type PartProps = { words: LandingWords; tryHref: string }

const Videos = ({ words, tryHref }: PartProps) => (
  <section id="videos" className={`${WRAP} mt-28 grid scroll-mt-24 items-center gap-10 lg:mt-40 lg:grid-cols-[46%_1fr] lg:gap-[8%]`}>
    <Folder href={`${tryHref}#file`} label={words.videos.drop} />
    <div>
      <h2 className="text-section font-[640]">
        {words.videos.title[0]}
        <br />
        {words.videos.title[1]}
      </h2>
      <p className="mt-5 max-w-[24em] text-lead text-pretty text-ink-quiet">{words.videos.body}</p>
      <Link href={`${tryHref}#file`} className={`${buttonLook.primary} mt-8 min-h-14`}>
        <FolderOpen aria-hidden className="size-5" /> {words.videos.action}
      </Link>
    </div>
  </section>
)

function Places({ places, language }: { places: LandingWords['places']; language: Language }) {
  const columns = ['web', 'phone', 'mac'] as const
  const isHere = (where: (typeof columns)[number]) => where !== 'mac' || MAC_RELEASE !== undefined
  return (
    <section id="places" className={`${WRAP} mt-28 scroll-mt-24 lg:mt-40`}>
      <h2 className="text-section font-[640]">{places.title}</h2>
      <table className="mt-10 w-full border-collapse text-left text-body max-sm:hidden">
        <thead>
          <tr className="align-bottom">
            <td aria-hidden className="w-[31%]" />
            {columns.map((where) => (
              <th key={where} scope="col" className="pb-5 pr-6 font-normal">
                <span className="block text-title font-semibold">{places[where]}</span>
                <span className={isHere(where) ? 'font-medium' : 'text-ink-quiet'}>{isHere(where) ? places.now : places.soon}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {places.rows.map((row) => (
            <tr key={row.name} className="border-t border-line">
              <th scope="row" className="py-4 pr-6 font-semibold">{row.name}</th>
              {columns.map((where) => (
                <td key={where} className="py-4 pr-6 text-ink-quiet">{row[where]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 border-t border-line sm:hidden">
        {/* On a phone the phone comes first, and the other two wait behind a press. */}
        {(['phone', 'web', 'mac'] as const).map((where) => (
          <details key={where} className="place group" open={where === 'phone'}>
            <summary>
              <h3 className="text-title font-semibold">{places[where]}</h3>
              <span className={isHere(where) ? 'font-medium' : 'text-ink-quiet'}>{isHere(where) ? places.now : places.soon}</span>
              <PlusMark />
            </summary>
            <dl className="pb-4">
              {places.rows.map((row) => (
                <div key={row.name} className="flex justify-between gap-6 border-t border-line py-3 text-body">
                  <dt className="font-medium">{row.name}</dt>
                  <dd className="text-right text-ink-quiet">{where === 'phone' && 'isToHome' in row ? <PhoneLink language={language}>{row.phone}</PhoneLink> : row[where]}</dd>
                </div>
              ))}
            </dl>
          </details>
        ))}
      </div>
    </section>
  )
}

const Questions = ({ questions }: { questions: LandingWords['questions'] }) => (
  <section id="questions" className={`${WRAP} mt-28 grid scroll-mt-28 gap-8 pb-28 lg:mt-40 lg:grid-cols-[38%_1fr] lg:pb-36`}>
    <h2 className="text-section font-[640]">{questions.title}</h2>
    <div className="border-t border-line">
      {questions.list.map(({ ask, answer }) => (
        <details key={ask} className="group border-b border-line">
          <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-5 py-4 text-reading font-semibold underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
            {ask}
            <PlusMark />
          </summary>
          {answer.map((line) => (
            <p key={line} className="mb-5 max-w-[38em] text-body text-pretty text-ink-quiet">{line}</p>
          ))}
        </details>
      ))}
    </div>
  </section>
)

export function Landing({ language }: { language: Language }) {
  const words = landingWords(language)
  const tryHref = tryPath(language)
  return (
    <>
      <Link href={tryHref} className="fixed top-3 left-3 z-60 -translate-y-24 rounded-full bg-white px-5 py-3 font-semibold focus:translate-y-0">
        {words.skip}
      </Link>
      <Header words={words} language={language} firstLines={FIRST_LINES} />
      <main>
        <Opening words={words} tryHref={tryHref} downloadHref={sitePath(language, 'download')} />
        <section id="knows" className={`${WRAP} mt-28 scroll-mt-24 lg:mt-36`}>
          <Knows words={words.knows} signerLabel={words.hero.signer} />
        </section>
        <section id="check" className={`${WRAP} mt-28 scroll-mt-24 lg:mt-36`}>
          <Readings words={words.check} signerLabel={words.hero.signer} />
        </section>
        <section id="languages" className="mt-28 scroll-mt-20 px-3 lg:mt-36 lg:px-5">
          <Languages words={words.languages} signerLabel={words.hero.signer} />
        </section>
        <Videos words={words} tryHref={tryHref} />
        <Places places={words.places} language={language} />
        <Questions questions={words.questions} />
      </main>
      <Footer words={words} tryHref={tryHref} language={language} />
      <GuideBar words={words.guide} />
    </>
  )
}
