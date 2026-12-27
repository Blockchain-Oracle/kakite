import { Plus } from 'lucide-react'
import type { ReactNode, Ref } from 'react'
import { Keys } from '@app/ui/components/keys'
import { APP_ORDER, type AppId, appIcon, FILMS, type FilmName, JOB_ORDER, type JobId, type Person } from './films'
import type { Beat } from './show'
import type { LandingWords } from './words'
import { Written } from './written'

export type DeskScene = { job: JobId; beat: Beat }

export const JOB_FILM: Record<JobId, FilmName> = { mail: 'thursday', read: 'laptop', plan: 'dinner', call: 'answer', family: 'saturday' }
/** Someone else signs only when a message is being read to you. */
export const signerOf = (job: JobId): Person => (job === 'read' ? 'reader' : 'you')

/** The words worth a second look are in square brackets. */
const TO_CHECK: Partial<Record<JobId, string>> = {
  mail: 'I [can’t] come [tomorrow]. Can we meet on [Thursday]?',
  plan: 'I’m having dinner with my mother on [Saturday].',
  call: '[No], I [can’t] see your screen.',
}

export const Marked = ({ text }: { text: string }) =>
  text.split(/\[|\]/).map((piece, i) =>
    i % 2 ? (
      <mark key={i} className="worth-a-look">
        {piece}
      </mark>
    ) : (
      piece
    ),
  )

type ViewProps = { beat: Beat; words: LandingWords['mac']; line?: Ref<HTMLDivElement> | undefined }

const landed = (beat: Beat) => beat === 'writing' || beat === 'written' || beat === 'still'

const Mail = ({ beat, words, line }: ViewProps) => (
  <>
    <div className="desk-said" lang="en">
      <strong>Sam Rivera</strong>
      <p>Can you come in tomorrow?</p>
    </div>
    <div className="desk-reply desk-box">
      <span className="desk-quiet">
        {words.reply} {words.to} Sam
      </span>
      <Written film="thursday" beat={beat} line={line} className="desk-words" />
    </div>
  </>
)

const Chat = ({ beat }: ViewProps) => (
  <>
    <ul className="desk-rooms" lang="en" aria-hidden>
      <li>general</li>
      <li>design</li>
      <li>lunch</li>
    </ul>
    <div className="desk-room" lang="en">
      <p>
        <strong>Ana Lopes</strong> Room 4 is free from ten.
      </p>
      <p>
        <strong>Sam Rivera</strong>{' '}
        <span className="desk-lit" data-lit={beat !== 'said'}>
          {FILMS.laptop}
        </span>
      </p>
    </div>
  </>
)

const BUSY = [
  { day: 1, top: 16, tall: 16, name: 'Design review' },
  { day: 0, top: 52, tall: 14, name: 'Gym' },
  { day: 6, top: 30, tall: 20, name: 'Market' },
]

const Plan = ({ beat, words }: ViewProps) => (
  <div className="desk-week">
    {words.days.map((day, i) => (
      <div key={day} className="desk-day">
        <span>{day}</span>
        {BUSY.filter((event) => event.day === i).map(({ name, top, tall }) => (
          <i key={name} lang="en" style={{ top: `${top}%`, height: `${tall}%` }}>
            {name}
          </i>
        ))}
        {i === 5 && (
          <b data-in={landed(beat)} lang="en">
            Dinner with my mother
          </b>
        )}
      </div>
    ))}
  </div>
)

const Call = ({ beat, words, line }: ViewProps) => (
  <>
    <div className="desk-said desk-caller">
      <img src="/signers/sam.webp" alt="" width={700} height={720} loading="lazy" />
      <p lang="en">Can you see my screen?</p>
    </div>
    <div className="desk-side desk-box">
      <span className="desk-quiet">{words.chat}</span>
      <Written film="answer" beat={beat} line={line} className="desk-words" />
    </div>
  </>
)

const Family = ({ beat }: ViewProps) => (
  <>
    <div className="desk-said" lang="en">
      <p className="desk-bubble">
        <strong>Mom</strong> When do we see you?
      </p>
    </div>
    <figure className="desk-side desk-video" data-in={landed(beat)}>
      <img src="/signers/you.webp" alt="" width={700} height={720} loading="lazy" />
      <figcaption lang="en">{FILMS.saturday}</figcaption>
    </figure>
  </>
)

type Space = { icon: AppId | 'calendar' | 'meet'; name: string; View: (props: ViewProps) => ReactNode }

/** Every app has the whole screen to itself, side by side, as full-screen apps are on a Mac. */
const SPACES: Record<JobId, Space> = {
  mail: { icon: 'gmail', name: 'Gmail', View: Mail },
  read: { icon: 'slack', name: 'Slack', View: Chat },
  plan: { icon: 'calendar', name: 'Google Calendar', View: Plan },
  call: { icon: 'meet', name: 'Google Meet', View: Call },
  family: { icon: 'whatsapp', name: 'WhatsApp', View: Family },
}

/** What drops down under her once she has signed: the words, and the one press that uses them. */
function ToCheck({ scene: { job, beat }, words }: { scene: DeskScene; words: LandingWords['mac'] }) {
  const check = TO_CHECK[job]
  // Never before she has finished: nobody should read the English while she's still signing it.
  const isOpen = beat === 'checking' && (check !== undefined || job === 'family')
  return (
    <div className="mac-check" data-open={isOpen} aria-hidden={!isOpen}>
      <p lang="en">{check ? <Marked text={check} /> : FILMS.saturday}</p>
      {job === 'plan' && (
        <span className="mac-add">
          <Plus aria-hidden /> {words.add}
        </span>
      )}
      {(job === 'mail' || job === 'call') && (
        <span className="mac-keys">
          <Keys keys={['⌥', words.space]} /> {words.putIn}
        </span>
      )}
    </div>
  )
}

type DeskProps = { scene: DeskScene; words: LandingWords['mac']; line: Ref<HTMLDivElement>; isAway: boolean; children?: ReactNode }

/** The Mac: five apps to swipe between, and Kakite hanging from the camera over them. */
export function Desk({ scene, words, line, isAway, children }: DeskProps) {
  const at = JOB_ORDER.indexOf(scene.job)
  const front = SPACES[scene.job]
  // The apps already passed keep their words, and the ones still to come wait for theirs.
  const beatOf = (i: number): Beat => (i === at || scene.beat === 'still' ? scene.beat : i < at ? 'written' : 'said')
  return (
    <div data-zoom="mac" className="mac" role="img" aria-label={words.screen}>
      <div className="mac-lid">
        <div data-zoom="screen" className="mac-screen">
          <div className="mac-spaces" style={{ translate: `${-at * 100}% 0` }}>
            {JOB_ORDER.map((job, i) => {
              const { icon, name, View } = SPACES[job]
              return (
                <div key={job} className={`mac-space ${job === 'mail' ? 'studio' : ''}`} data-job={job}>
                  <div className="mac-window zoom-late">
                    <div className="mac-title">
                      <i />
                      <i />
                      <i />
                      <span>
                        <img src={appIcon(icon)} alt="" width={20} height={20} />
                        {name}
                      </span>
                    </div>
                    <div className="desk-body">
                      <View beat={beatOf(i)} words={words} line={i === at ? line : undefined} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mac-menu zoom-late">
            <img src={appIcon('apple')} alt="" width={14} height={16} />
            <strong>{front.name}</strong>
            <span>10:00</span>
          </div>
          <div data-place="window" className="mac-window mac-window-slot" />
          <div className="mac-hang">
            <div className="mac-panel zoom-late" data-away={isAway}>
              {children}
            </div>
            <ToCheck scene={scene} words={words} />
          </div>
          <div data-place="panel" className="mac-slot" />
          <span data-place="notch" className="mac-notch zoom-late" />
          <div className="mac-dock zoom-late">
            {APP_ORDER.map((app) => (
              <span key={app} data-place={`dock-${app}`} data-front={front.icon === app}>
                <img src={appIcon(app)} alt="" width={40} height={40} className="pinned:invisible" />
              </span>
            ))}
            {(['calendar', 'meet'] as const).map((app) => (
              <span key={app} data-front={front.icon === app}>
                <img src={appIcon(app)} alt="" width={40} height={40} />
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="mac-base" />
    </div>
  )
}
