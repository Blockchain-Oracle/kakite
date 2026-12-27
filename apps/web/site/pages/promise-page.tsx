import type { ReactNode } from 'react'
import Link from 'next/link'
import { pathTo } from '@app/core/constants/jobs'
import { PROMISES_CHANGED, TELL_US, THEIR_POLICIES } from '@app/core/constants/site'
import type { Language } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import { textButtonLook } from '@app/ui/components/button'
import { dayIn, PageFrame, WRAP } from './page-frame'
import { SignedTop } from './signed-top'
import { siteWords } from './words'

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={`${textButtonLook} -ml-2`}>
    {children}
  </a>
)

/** One subject: its name at the left, what there is to say at the right. */
const Subject = ({ name, children }: { name: string; children: ReactNode }) => (
  <section className="grid gap-x-12 gap-y-4 border-t border-line py-8 lg:grid-cols-[19rem_1fr] lg:py-10">
    <h2 className="text-card font-semibold text-balance">{name}</h2>
    <div className="grid max-w-[42rem] gap-3 text-reading text-pretty">{children}</div>
  </section>
)

/** Who gets what, and for how long: the part most people come for, so it's a table and not a text. */
function Rows({ words }: { words: ReturnType<typeof siteWords>['privacy'] }) {
  const { columns, rows } = words
  return (
    <table className="kept-table">
      <thead>
        <tr>
          <th scope="col">{columns.what}</th>
          <th scope="col">{columns.who}</th>
          <th scope="col">{columns.long}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ what, who, long }) => (
          <tr key={what}>
            <th scope="row">{what}</th>
            <td data-name={columns.who}>{who}</td>
            <td data-name={columns.long}>{long}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function PromisePage({ language, page }: { language: Language; page: 'privacy' | 'terms' | 'accessibility' }) {
  const words = siteWords(language)
  const { title, short, more } = words[page]
  return (
    <PageFrame language={language} page={page}>
      <SignedTop page={page} title={title} short={short} words={words.signed} {...(page === 'accessibility' && { lastHref: TELL_US })} />
      <div className={`${WRAP} mt-16 lg:mt-24`}>
        {page === 'privacy' && <Rows words={words.privacy} />}
        {more.map(({ name, lines }, i) => (
          <Subject key={name} name={name}>
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
            {/* The last part of the privacy page says how to delete it all. */}
            {page === 'privacy' && i === more.length - 1 && (
              <Link href={pathTo(language, 'kept')} className={`${textButtonLook} -ml-2 justify-self-start`}>
                {frameWords(language).titles.kept}
              </Link>
            )}
          </Subject>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t border-line pt-5 text-body text-ink-quiet">
          <p>{words.updated(dayIn(language, PROMISES_CHANGED))}</p>
          <p className="flex flex-wrap gap-x-5 text-ink">
            {page === 'privacy' && (
              <>
                <Out href={THEIR_POLICIES.signPrivacy}>{words.privacy.theirs.sign}</Out>
                <Out href={THEIR_POLICIES.openai}>{words.privacy.theirs.openai}</Out>
                <Out href={THEIR_POLICIES.composio}>{words.privacy.theirs.composio}</Out>
              </>
            )}
            {page === 'terms' && <Out href={THEIR_POLICIES.signTerms}>{words.terms.theirs}</Out>}
            <Out href={TELL_US}>{words.help.write}</Out>
          </p>
        </div>
      </div>
    </PageFrame>
  )
}
