// When Kakite may look at what's in front of you, and where it never does. Kept on this computer only: which banks and apps you have is nobody's business.
import type { MaySee, NeverLooked } from '@kakite/core/device/device'
import { EyeOff, Globe, Landmark, Lock, Plus, X, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { device } from '../engine/device.ts'
import { introName, isExample } from '@kakite/core/now/offers'
import { enabled as enabledHere } from '@kakite/core/now/offers'
import { useOfferHistory, useSaidYesToOffers, useSuggestions } from '../use/offers.ts'
import { useEngine } from '../use/provider.tsx'
import { useNote } from '../use/note.ts'
import { Go } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { Field } from '../parts/field.tsx'
import { Loading } from '../parts/empty.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting, SwitchSetting } from '../parts/switch.tsx'
import { CloseIt, Window } from '../parts/window.tsx'

const WHEN = [
  ['always', 'Always'],
  ['ask', 'Ask me'],
  ['never', 'Never'],
] as const
/** Left out from the start. */
const USUAL: { id: 'passwords' | 'banks' | 'privates'; name: string; Icon: LucideIcon }[] = [
  { id: 'passwords', name: 'Passwords', Icon: Lock },
  { id: 'banks', name: 'Your bank', Icon: Landmark },
  { id: 'privates', name: 'Private windows', Icon: EyeOff },
]

const without = (all: NeverLooked[], id: string) => all.filter((one) => one.id !== id)

export function MaySeePart() {
  const { sees, types } = device(),
    note = useNote()
  const [now, setNow] = useState<MaySee>(),
    [isAllowed, setIsAllowed] = useState(true),
    [adds, setAdds] = useState(false)
  // What's allowed while a window was in front is there when they come back.
  useEffect(() => {
    const look = () => void sees?.now().then(setNow)
    look()
    addEventListener('focus', look)
    return () => removeEventListener('focus', look)
  }, [sees])
  useEffect(() => {
    void types?.now().then(setIsAllowed)
    return types?.hear(setIsAllowed)
  }, [types])
  if (!sees) return <InYourApps />
  if (!now) return <Loading />

  const set = (change: Partial<MaySee>) => void sees.set(change).then(setNow)
  const { when, apps, allowed } = now
  /** Whatever changed can be taken back. */
  const put = (change: Partial<MaySee>, words: string) => {
    set(change)
    note({ words, undo: () => set(now) })
  }
  const addSite = (site: string) => {
    setAdds(false)
    put(
      {
        apps: [...without(apps, site), { id: site, name: site }],
        allowed: allowed.filter(({ id }) => id !== site && !id.endsWith(`.${site}`)),
      },
      `I never look at ${site}`,
    )
  }
  return (
    <>
      <Setting
        name="What’s in front of you"
        why={
          when === 'always' && (now.offers || now.unasked)
            ? `When you sign to me about it, ask me to do something there${now.offers ? ', or press your key' : ''}${now.unasked ? ', or open something' : ''}. I don’t keep it`
            : 'Only when you sign to me about it, or ask me to do something there. I don’t keep it'
        }
      >
        {isAllowed ? (
          <Choice name="What’s in front of you" of={WHEN} now={when} change={(to) => set({ when: to })} />
        ) : (
          <Button look="main" onClick={() => void types?.set(true)}>
            Let me
          </Button>
        )}
      </Setting>
      {isAllowed && when === 'always' && (
        <SwitchSetting
          name="Offer answers"
          why="Each time you press your key, I read the window, and offer a few answers if a message waits there"
          on={now.offers === true}
          change={(offers) => set({ offers })}
        />
      )}
      <InYourApps
        reads={
          isAllowed && when === 'always'
            ? { on: now.unasked === true, change: (unasked) => set({ unasked }) }
            : undefined
        }
      />
      <h2 className="part">I never look in these</h2>
      <ul className="list">
        {USUAL.map(({ id, name, Icon }) => (
          <One key={id} name={name} Icon={Icon} />
        ))}
        {apps.map((one) => (
          <One
            key={one.id}
            {...one}
            press={() => put({ apps: without(apps, one.id) }, `I may look at ${one.name} now`)}
            says={`Allow ${one.name}`}
          />
        ))}
      </ul>
      <p className="gap foot">
        <Button look="plain" onClick={() => void sees.add().then(setNow)}>
          <Plus size={19} aria-hidden />
          Add an app
        </Button>
        <Button look="plain" onClick={() => setAdds(true)}>
          <Plus size={19} aria-hidden />
          Add a website
        </Button>
      </p>
      {allowed.length > 0 && (
        <>
          <h2 className="part">You said these are okay</h2>
          <ul className="list">
            {allowed.map((one) => (
              <One
                key={one.id}
                {...one}
                press={() => put({ allowed: without(allowed, one.id) }, `${one.name} isn’t on this list any more`)}
                says={`Take ${one.name} off this list`}
              />
            ))}
          </ul>
        </>
      )}
      <Window title="Never look at this website" open={adds} close={() => setAdds(false)}>
        <Site add={addSite} />
      </Window>
    </>
  )
}

const OPENED = [
  ['date', 'When there’s a date in it', 'Then I ask if it goes into your calendar.'],
  ['letter', 'When it’s long', 'Then I ask if somebody should sign it to you.'],
  ['form', 'When it’s a form', 'Then I ask if I should fill in what I know about you.'],
] as const

/** Each app has its own page for it, so here's only the way there. `reads`: what they open may be looked through, which only a computer can, and only once they've let it look. */
function InYourApps({ reads }: { reads?: { on: boolean; change: (on: boolean) => void } | undefined }) {
  const { offers } = useEngine(),
    usual = useSuggestions(),
    passive = useSaidYesToOffers(),
    mac = Boolean(device().over)
  const enabled = mac ? passive : usual
  const history = useOfferHistory(),
    muted = history.muted.filter(isExample)
  return (
    <>
      <Setting name="What’s in the apps you connected" why="Only when you ask me for something there">
        <Go className="btn plain" to={['apps']}>
          Open Apps
        </Go>
      </Setting>
      <SwitchSetting
        name="I offer things"
        why="Up to three times a day. You can always ask me yourself."
        on={enabled}
        change={offers.turn}
      />
      {enabled && mac && (
        <>
          <SwitchSetting
            name="When I open an app or a website"
            why="I remember which tips I showed on this Mac. I don’t keep a list of pages you visit."
            on={enabledHere(history, 'app')}
            change={(on) => offers.note({ kind: 'app' }, on ? 'resume' : 'never')}
          />
          <SwitchSetting
            name="When I write for a while"
            why="Then you can go on by signing. I only count how much you type, never what."
            on={enabledHere(history, 'typing')}
            change={(on) => offers.note({ kind: 'typing' }, on ? 'resume' : 'never')}
          />
          {reads && (
            <SwitchSetting
              name="Look through what I open"
              why="For a date, a long text, or a form. That happens on this Mac, without an AI, and nothing of it goes anywhere before your yes."
              {...reads}
            />
          )}
          {reads?.on &&
            OPENED.map(([kind, name, why]) => (
              <SwitchSetting
                key={kind}
                name={name}
                why={why}
                on={enabledHere(history, kind)}
                change={(on) => offers.note({ kind }, on ? 'resume' : 'never')}
              />
            ))}
          {muted.map((app) => (
            <Setting key={app} name={'Never in ' + introName(app)}>
              <Button onClick={() => offers.note({ kind: 'app', app }, 'resume')}>Allow</Button>
            </Setting>
          ))}
        </>
      )}
      {enabled && !mac && (
        <SwitchSetting
          name="Offer to go on by signing"
          why="Only while you type on Home in this browser. The suggestion never turns on your camera."
          on={enabledHere(history, 'typing')}
          change={(on) => offers.note({ kind: 'typing' }, on ? 'resume' : 'never')}
        />
      )}
    </>
  )
}

export const One = ({
  id = '',
  name,
  icon,
  Icon = id === name ? Globe : undefined,
  press,
  says,
}: {
  id?: string
  name: string
  icon?: string
  Icon?: LucideIcon | undefined
  press?: () => void
  says?: string
}) => (
  <li className="item">
    <span className="mark" aria-hidden>
      {icon ? <img src={icon} alt="" width={34} height={34} /> : Icon ? <Icon size={21} /> : name.slice(0, 1)}
    </span>
    <span>
      <b>{name}</b>
    </span>
    {press && (
      <button type="button" className="away" aria-label={says} onClick={press}>
        <X size={20} aria-hidden />
      </button>
    )}
  </li>
)

/** "https://www.example.com/page" and "example.com" are the same place. */
function siteOf(words: string) {
  const { hostname = '' } = URL.parse(/^https?:\/\//.test(words) ? words : `https://${words}`) ?? {}
  return hostname.includes('.') ? hostname.replace(/^www\./, '') : undefined
}

function Site({ add }: { add: (site: string) => void }) {
  const [words, setWords] = useState(''),
    [wrong, setWrong] = useState(false)
  const sent = (form: FormEvent) => {
    form.preventDefault()
    const site = siteOf(words.trim())
    if (site) add(site)
    else setWrong(true)
  }
  return (
    <form className="fields" onSubmit={sent} noValidate>
      <Field
        name="Its address"
        value={words}
        change={(to) => {
          setWords(to)
          setWrong(false)
        }}
        wrong={wrong ? 'That isn’t a web address.' : undefined}
        placeholder="example.com"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
      />
      <div className="end">
        <Button type="submit" disabled={!words.trim()}>
          Add it
        </Button>
        <CloseIt says="Not now" />
      </div>
    </form>
  )
}
