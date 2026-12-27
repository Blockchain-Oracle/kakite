import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { MAC_RELEASE } from '@app/core/constants/mac-release'
import { DEMO } from '@app/core/constants/site'
import { buttonLook } from '@app/ui/components/button'
import { Talk } from './talk'
import { TalkOpening } from './talk-opening'
import './judges.css'

const Source = ({ href, children }: { href: string; children: string }) => (
  <a href={href} className="talk-source">{children}</a>
)

const STUDY = 'https://arxiv.org/html/2410.21358'

/** Why it exists, for a room or for someone reading alone. */
export function TalkPage() {
  return (
    <Talk>
      <TalkOpening />

      <section className="talk-box" aria-labelledby="talk-2">
        <div className="talk-words">
          <h2 id="talk-2">Every box wants English.</h2>
          <p>An email, a form, a chat. For many people who sign, English is a second language.</p>
          <Source href="https://www.w3.org/WAI/WCAG22/Understanding/sign-language-prerecorded.html">W3C, on sign language</Source>
        </div>
        <div className="talk-empty" aria-hidden><i /></div>
      </section>

      <section className="talk-lilac" aria-labelledby="talk-3">
        <div className="talk-words">
          <h2 id="talk-3">Some borrow someone else’s English.</h2>
        </div>
        <ul className="talk-three">
          <li>
            <strong>Someone at home</strong>
            <p>“I used Word grammar/spell check and my hearing roommate to read.”</p>
            <Source href="https://www.alldeaf.com/community/threads/new-section-or-sub-section-for-writing-help.46612/page-2">A Deaf forum, 2007</Source>
          </li>
          <li>
            <strong>A proofreader</strong>
            <p>Paid, and the answer can take up to two days.</p>
            <Source href="http://www.sally-reynolds.com/feedback">A UK proofreader’s clients</Source>
          </li>
          <li>
            <strong>A chatbot</strong>
            <p>It wants written English too. 44% of the Deaf and hard of hearing people who used AI in one study found prompts hard to write.</p>
            <Source href={STUDY}>A study with 80 people, 2024</Source>
          </li>
        </ul>
      </section>

      <section className="studio talk-split" aria-labelledby="talk-4">
        <div className="talk-words">
          <h2 id="talk-4">One key, and they use their own language.</h2>
          <p>Press, sign, press. The words land in the app they were already in. It knows what they’re answering, and it can set the reminder too.</p>
          <Source href="https://arxiv.org/pdf/2404.14605">Nearly all of 23 Deaf people wanted to sign to a home assistant, 2024</Source>
        </div>
        <img src="/docs/mac-borrowed.webp" alt="Kakite hanging from the top of a Mac. Sam asked to meet tomorrow at 3. The answer: Yes, I can come tomorrow at 3. The button: Put it in Mail." width={1400} height={943} loading="lazy" />
      </section>

      <section className="talk-split" aria-labelledby="talk-5">
        <div className="talk-words">
          <h2 id="talk-5">It reads you twice, because one reading can be wrong.</h2>
          <p>A wrong name came back 99% certain. So two of Sign-Speak’s readers look at every sentence. If a “not”, a day, a number or a name differs, you pick.</p>
          <Source href="/docs/speeds">Our own tests, December 2026</Source>
        </div>
        <img src="/docs/two-card.webp" alt="The two readings don’t match. Which one is right? I can come tomorrow. Can we meet on Tuesday? Or: I can’t come tomorrow. Can we meet on Thursday?" width={1248} height={952} loading="lazy" />
      </section>

      <section className="talk-last" aria-labelledby="talk-6">
        <div className="talk-words">
          <h2 id="talk-6">Next: more Deaf people, telling us where it’s wrong.</h2>
          <p>It’s free, and it needs no account. It works on the web and on a phone today{MAC_RELEASE ? ', and over any app on a Mac.' : '. The Mac app is on its way.'}</p>
          <Link href={DEMO} className={`${buttonLook.primary} min-h-14 self-start text-[1.125rem]`}>
            Try it <ArrowRight aria-hidden className="size-5" />
          </Link>
        </div>
        <img src="/docs/phone-sign.webp" alt="Kakite on a phone, reading someone sign." width={640} height={1280} loading="lazy" />
      </section>
    </Talk>
  )
}
