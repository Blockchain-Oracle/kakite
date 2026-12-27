import type { Metadata } from 'next'
import { ArrowUpRight, Check } from 'lucide-react'
import { CODE, DEMO, DOCS, PITCH } from '@app/core/constants/site'
import { textButtonLook } from '@app/ui/components/button'
import { DemoSteps } from '@/site/judges/demo-steps'
import { Tour } from '@/site/judges/tour'
import { codeAt, DEMO_STEPS, SIGN_SPEAK_USES } from '@/site/judges/steps'
import { linkCard } from '@/site/link-card'
import { PageFrame, WRAP } from '@/site/pages/page-frame'
import '@/site/judges/judges.css'

export const metadata: Metadata = {
  ...linkCard('demo'),
  title: 'Kakite in a minute',
  description: 'Watch the whole product in a minute, then try each part yourself. You don’t need to know how to sign.',
  alternates: { canonical: DEMO },
}

const LIMITS = [
  ['Names', 'Sign-Speak still gets many names wrong. That’s why every sentence is read twice, and names stay marked.'],
  ['The avatar', 'She often gets a day, a number or a name wrong. The English is always beside her, with the facts in bold.'],
  ['Signing time', 'Each visitor has about two and a half minutes of signing a day, and all visitors together have 15. Judges: the link in our submission gives you an hour a day.'],
  ['Tasks and answers', 'Steps 4 and 5 were built and tested with prepared answers. They haven’t been run on the live model yet.'],
  ['Languages', 'It reads American Sign Language. The English it writes can be put into other written languages.'],
] as const

const NOTE = 'mb-7 hidden max-w-[34rem] scroll-mt-40 items-start gap-3 rounded-card border border-line px-5 py-4 text-body font-semibold text-pretty target:flex'

const StepLink = ({ id, isFirst }: { id: string; isFirst: boolean }) => (
  <>
    {!isFirst && ' and '}
    <a href={`#step-${id}`} className="-my-2 inline-block py-2 underline underline-offset-4">{isFirst ? 'Step' : 'step'} {DEMO_STEPS.findIndex((step) => step.id === id) + 1}</a>
  </>
)

export default function DemoPage() {
  return (
    <PageFrame language="en" page="english-only">
      <div className={WRAP}>
        <header className="pt-22 pb-4 lg:pt-24 lg:pb-2">
          <p id="pass" className={NOTE}>
            <Check aria-hidden className="size-5 shrink-0 translate-y-0.5 stroke-3" />
            Your judge’s pass is on: an hour of signing a day, kept apart from everyone else’s.
          </p>
          <p id="no-pass" className={NOTE}>
            That judge’s link isn’t complete, so you have a visitor’s two and a half minutes of signing a day. Copy all of it from our submission.
          </p>
          <h1 className="text-section font-[640] lg:text-title max-[22.5rem]:text-[2rem]">All of it, in a minute.</h1>
          <p className="mt-1.5 text-reading text-pretty text-ink-quiet">For Deaf people who would rather sign than write English. Prepared examples, playing by themselves.</p>
        </header>
        <Tour />
        <h2 className="mt-24 mb-7 text-title font-semibold lg:mt-32 lg:mb-9">Now try it yourself</h2>
        <DemoSteps />
      </div>

      <section className={`${WRAP} pt-24 lg:pt-32`} aria-labelledby="uses">
        <h2 id="uses" className="mb-9 text-title font-semibold lg:mb-12">Where Sign-Speak is used</h2>
        <table className="demo-uses">
          <thead>
            <tr><th scope="col">Part</th><th scope="col">What it does here</th><th scope="col">See it</th><th scope="col">Code</th></tr>
          </thead>
          <tbody>
            {SIGN_SPEAK_USES.map(({ part, does, seen, at }) => (
              <tr key={part}>
                <th scope="row">{part}</th>
                <td>{does}</td>
                <td className="text-ink-quiet">{seen.map((id, i) => <StepLink key={id} id={id} isFirst={i === 0} />)}</td>
                <td><a href={codeAt(at)} className="words-and-links whitespace-nowrap underline underline-offset-4">{at.split('/').at(-1)}</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={`${WRAP} grid gap-x-[8%] gap-y-14 pt-24 lg:grid-cols-2 lg:pt-32`}>
        <div>
          <h2 className="text-title font-semibold">What it can’t do yet</h2>
          <dl className="mt-8 grid gap-6">
            {LIMITS.map(([name, body]) => (
              <div key={name}>
                <dt className="text-card font-semibold">{name}</dt>
                <dd className="mt-1 max-w-[32rem] text-reading text-pretty text-ink-quiet">{body}</dd>
              </div>
            ))}
          </dl>
          <a href={`${DOCS}/limits`} className={`${textButtonLook} mt-4 -ml-2`}>The whole list</a>
        </div>
        <div>
          <h2 className="text-title font-semibold">Look closer</h2>
          <p className="mt-8 max-w-[32rem] text-reading text-pretty">All of it is new. The first line was written on December 24, 2026, for this hackathon.</p>
          <ul className="demo-links mt-6">
            {([
              ['How Kakite works', DOCS],
              ['Why we made it, in six screens', PITCH],
              ['The code', CODE],
              ['Everything about it in one text file, for your AI', '/llms-full.txt'],
            ] as const).map(([name, href]) => (
              <li key={href}><a href={href}>{name} <ArrowUpRight aria-hidden /></a></li>
            ))}
          </ul>
        </div>
      </section>
    </PageFrame>
  )
}
