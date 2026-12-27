'use client'

import { History, Settings, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { LETTERS } from '@app/core/constants/reading'
import { isLanguage } from '@app/core/i18n'
import { keyCaps, macSigningWords, macWords } from '@app/core/i18n/mac'
import { readingWords } from '@app/core/i18n/reading'
import type { FillResult, FormAnswer, Spot, Target } from '@app/core/mac/contract'
import { TENANT } from './read-screens'
import { linesOf } from '@app/core/reading/sentences'
import { type Tip, TIPS } from '@app/core/mac/tips'
import { createSights } from '@app/core/signing/sights'
import { Mark } from '@app/ui/components/mark'
import { DeviceProvider } from '@app/ui/frame/device'
import { Answering } from '@app/ui/panel/answering'
import { frontWords } from '@app/core/i18n/front'
import { FRONTS, type Shown } from './fronts'
import { Facts } from '@app/ui/signing/notices'
import { AT_REST, type SentenceView, type StageView } from '@app/ui/signing/view'
import { type Did, DidBody } from '@app/ui/panel/did-body'
import { AskBody, LateBody, MenuBody, ReadBody, TipBody } from '@app/ui/panel/other-bodies'
import { RewriteBody } from '@app/ui/panel/rewrite-body'
import { MorningCard } from '@app/ui/waiting/morning-card'
import { Shell, type Wide } from '@app/ui/panel/shell'
import { Signing } from '@app/ui/reading/signing'
import { Cap, type Nudge, StageBody, TargetIcon } from '@app/ui/panel/stage-body'
import { PanelCallShot } from './panel-call-screens'
import { PanelFilmShot } from './panel-film-screens'
import { MORNINGS } from './mornings'
import { REWRITES } from './rewrites'
import { live, read, shot, STATES } from './screens'
import { review } from './review'

const nothing = () => {}
const NONE: ReadonlySet<string> = new Set()
/** One that goes in, one the page changes, and one it won't take. */
const fillForm = async (answers: FormAnswer[]): Promise<FillResult> => ({
  how: 'filled',
  boxes: answers.map(({ id, text }) => (id === 'b3' ? { id, how: 'other', now: '04/01' } : id === 'b4' ? { id, how: 'left', now: '' } : { id, how: 'filled', now: text })),
})
type State = { stage?: { view?: StageView; sentence?: SentenceView; nudge?: Nudge }; about?: keyof typeof FRONTS | 'closed'; isAsking?: boolean; other?: 'front' | 'menu' | 'facts' | 'allow' | 'late' | 'read' | 'read-word' | 'read-empty' | 'names' | 'did' | `tip-${Tip}`; did?: Did; strip?: 'put' | 'copied'; rewrite?: { of: keyof typeof REWRITES; view?: StageView }; wide: Wide }

const sentence = (from: string, nudge?: Nudge): State => ({ stage: { sentence: STATES[from]?.sentence, nudge }, wide: 'check' })
const STAGES: Record<string, State> = {
  rest: { wide: 'strip' },
  menu: { other: 'menu', wide: 'menu' },
  facts: { other: 'facts', wide: 'facts' },
  asking: { stage: { view: { ...AT_REST, phase: 'asking' } }, wide: 'sign' },
  opening: { stage: { view: live({ phase: 'opening' }) }, wide: 'sign' },
  signing: { stage: { view: live({ phase: 'signing', handsSeen: true }) }, wide: 'sign' },
  reading: { stage: { view: live({ phase: 'reading' }) }, wide: 'sign' },
  check: sentence('agrees'),
  long: { stage: { sentence: read({ text: 'Hi Sam, I can’t come tomorrow because the plumber is here until four. Can we meet on Thursday at the office instead? I’ll bring the drawings and the two keys.' }) }, wide: 'check' },
  differs: sentence('differs', 'pick'),
  task: sentence('reminder', 'act'),
  answer: sentence('answer'),
  'calendar-off': sentence('calendar-off'),
  'mail-failed': sentence('mail-failed'),
  'told-apps': sentence('told-apps'),
  ...Object.fromEntries(['turn-looking', 'turn-do', 'turn-connect', 'turn-asks', 'turn-unfinished', 'turn-told', 'act-mail', 'act-move'].map((state) => [state, sentence(state)])),
  moved: sentence('agrees', 'moved'),
  elsewhere: { ...sentence('message-answered', 'elsewhere'), about: 'message' },
  front: { stage: { view: live({ phase: 'signing' }) }, about: 'message', wide: 'answer' },
  'front-looking': { stage: { view: live({ phase: 'opening' }) }, about: 'looking', wide: 'answer' },
  'front-signing': { stage: { view: live({ phase: 'signing', handsSeen: true }) }, about: 'message', wide: 'answer' },
  'front-letter': { stage: { view: live({ phase: 'signing' }) }, about: 'letter', wide: 'answer' },
  'front-check': { ...sentence('message-answered'), about: 'message' },
  'front-borrowed': { ...sentence('message-borrowed'), about: 'message' },
  'front-asks': { ...sentence('message-asks', 'answer'), about: 'message' },
  'front-tell': { ...sentence('answer'), about: 'message' },
  run: sentence('run'),
  'run-with': sentence('run-with'),
  form: { ...sentence('form'), about: 'form' },
  'form-gaps': { ...sentence('form-gaps'), about: 'form' },
  'front-several': { ...sentence('several'), about: 'message' },
  'front-closed': { stage: { view: live({ phase: 'signing' }) }, about: 'closed', wide: 'sign' },
  'front-offer': { other: 'front', wide: 'sign' },
  ask: { stage: { view: live({ phase: 'signing' }) }, about: 'message', isAsking: true, wide: 'answer' },
  password: sentence('agrees', 'password'),
  'check-way': sentence('ways'),
  'check-translated': sentence('translated'),
  'check-teach': sentence('teach'),
  'did-delete': { other: 'did', did: { command: 'delete', said: 'Remove my last sentence.', app: 'Mail' }, wide: 'facts' },
  'did-line': { other: 'did', did: { command: 'new-line', said: 'Go to the next line.', app: 'Mail' }, wide: 'facts' },
  'did-send': { other: 'did', did: { command: 'send', said: 'Send this message.', app: 'Mail' }, wide: 'facts' },
  'did-refused': { other: 'did', did: { command: 'send', said: 'Send this message.', app: 'Mail', isRefused: true }, wide: 'facts' },
  names: { other: 'names', wide: 'sign' },
  put: { strip: 'put', wide: 'strip' },
  copied: { strip: 'copied', wide: 'strip' },
  allow: { other: 'allow', wide: 'sign' },
  late: { other: 'late', wide: 'facts' },
  refused: { stage: { view: { ...AT_REST, phase: 'failed', trouble: 'camera-refused' } }, wide: 'sign' },
  offline: { stage: { view: live({ phase: 'failed', trouble: 'offline', canRetry: true }) }, wide: 'sign' },
  cancelled: { stage: { view: live({ phase: 'cancelled', canRetry: true }) }, wide: 'sign' },
  read: { other: 'read', wide: 'read' },
  'read-word': { other: 'read-word', wide: 'read' },
  'read-empty': { other: 'read-empty', wide: 'read' },
  rewrite: { rewrite: { of: 'first' }, wide: 'rewrite' },
  'rewrite-signing': { rewrite: { of: 'first', view: live({ phase: 'signing', handsSeen: true }) }, wide: 'rewrite' },
  'rewrite-shorter': { rewrite: { of: 'shorter' }, wide: 'rewrite' },
  'rewrite-lost': { rewrite: { of: 'lost' }, wide: 'rewrite' },
  ...Object.fromEntries(Object.keys(MORNINGS).map((state) => [state, { wide: 'facts' } satisfies State])),
  ...Object.fromEntries(TIPS.map((tip) => [`tip-${tip}`, { other: `tip-${tip}`, wide: 'facts' } satisfies State])),
}

/** Every state of the Mac's panel, hanging from a camera, without a Mac app. */
export function PanelScreens() {
  const params = useSearchParams()
  const asked = params.get('language') ?? ''
  const state = params.get('state') ?? ''
  return state.startsWith('call-') ? <PanelCallShot state={state} language={isLanguage(asked) ? asked : 'en'} /> : <PanelStages />
}

function PanelStages() {
  const params = useSearchParams()
  const state = params.get('state') ?? 'rest'
  const isFilm = /^(film|send)(-|$)/.test(state)
  const { stage, other, did, strip, rewrite, wide, about, isAsking } = STAGES[state] ?? { wide: isFilm ? (state.startsWith('send') ? 'send' : state === 'film-facts' || state === 'film-trouble' ? 'facts' : 'film') : 'strip' }
  const morning = MORNINGS[state]
  const asked = params.get('language') ?? ''
  const language = isLanguage(asked) ? asked : 'en'
  const spot = (params.get('spot') ?? 'top') as Spot
  const words = macSigningWords(language, 'Alt+Space')
  const mac = macWords(language)
  const [sights] = useState(createSights)
  const [icon, setIcon] = useState<string>()
  useEffect(() => {
    const at = (x: number, y: number) => Array.from({ length: 21 }, () => ({ x, y }))
    const timer = setInterval(() => {
      const now = performance.now()
      setIcon((globalThis as { labIcon?: string }).labIcon)
      sights.tell({ hands: [at(0.4, 0.55 + Math.sin(now / 260) * 0.2), at(0.68, 0.7 - Math.sin(now / 410) * 0.25)], dark: false })
    }, 100)
    return () => clearInterval(timer)
  }, [sights])

  const target: Target = { name: state === 'moved' ? 'Notes' : 'Mail', icon, isOurs: false }
  const act = { near: nothing, sign: nothing, signHere: nothing, signAgain: nothing, another: nothing, stop: nothing, cancel: nothing, undo: nothing, retry: nothing, doIt: nothing }
  const signCaps = keyCaps('Alt+Space', language).join(' ')
  const actCaps = keyCaps('Alt+Shift+Space', language).join(' ')
  const seen: Shown | undefined = about && about !== 'closed' ? FRONTS[about] : undefined
  const isWord = other === 'read-word'
  const isRead = other === 'read' || isWord
  const told = isWord ? TENANT : LETTERS.en
  const name: ReactNode = (
    <>
      <TargetIcon target={target} /> <span>{target.name}</span>
    </>
  )

  return (
    <DeviceProvider device={{ copy: async () => {}, paste: async () => '', saveFile: async () => true, actKey: actCaps, apps: { isOn: { mail: false, calendar: false }, turnOn: async () => 'refused', letters: async () => ({ how: 'off', letters: [] }), planned: async () => null, answer: async () => false, open: async () => false, openMail: nothing }, openPane: nothing, addDated: async () => ({ how: 'added' }), fillForm, shortcuts: { run: async (_, input) => (input === null ? { how: 'failed' } : { how: 'ran', said: 'Added. 7 things on your list.' }), show: nothing } }}>
      <div className="relative studio h-screen w-screen overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[37px] bg-white/50" />
        <Shell
          screen={{ housing: params.has('flat') ? undefined : { width: 185, height: 37 }, menuBar: params.has('flat') ? 30 : 37, spot }}
          label={mac.panel.label}
          isResting={state === 'rest'}
          isOpen={isFilm || Boolean(stage ?? other ?? rewrite ?? morning)}
          wide={wide}
          left={
            state === 'rest' ? null : morning || other === 'menu' || other?.startsWith('tip') ? (
              <>
                <Mark className="size-4.5" /> <span>{PRODUCT_NAME}</span>
              </>
            ) : strip === 'copied' ? (
              <span>{`${mac.panel.done.copied}. ${mac.panel.done.paste}`}</span>
            ) : strip === 'put' ? (
              <>
                <TargetIcon target={target} /> <span>{mac.panel.done.put('Mail')}</span>
              </>
            ) : other?.startsWith('read') ? (
              <span>{mac.panel.read.title}</span>
            ) : (
              name
            )
          }
          right={
            state === 'rest' ? null : other === 'menu' ? (
              <>
                <button type="button" aria-label={mac.menu.kept}>
                  <History aria-hidden />
                </button>
                <button type="button" aria-label={mac.settings.title}>
                  <Settings aria-hidden />
                </button>
              </>
            ) : strip ? (
              <button type="button">{strip === 'put' ? mac.panel.done.undo : mac.panel.done.allow}</button>
            ) : (
              <button type="button" aria-label={mac.panel.close}>
                {stage?.view?.phase === 'signing' && <span className="opacity-75">{mac.panel.escape}</span>}
                <X aria-hidden />
              </button>
            )
          }
        >
          {other === 'menu' && <MenuBody mac={mac} signCaps={signCaps} actCaps={actCaps} last="I can’t come tomorrow. Can we meet on Thursday?" onSign={nothing} onRead={nothing} onFilm={nothing} onCall={nothing} onCaptions={nothing} onLast={nothing} />}
          {TIPS.map((tip) => other === `tip-${tip}` && <TipBody key={tip} tip={tip} mac={mac} actKeys={keyCaps('Alt+Shift+Space', language)} onPoint={nothing} />)}
          {other === 'facts' && (
            <div className="flex flex-col p-6">
              <Facts words={words} onNo={nothing} onYes={nothing} />
            </div>
          )}
          {other === 'allow' && <AskBody title={mac.allow.title} body={mac.allow.body} yes={mac.allow.yes} no={mac.allow.no} onYes={nothing} />}
          {other === 'names' && <AskBody title={mac.names.title} body={mac.names.body} yes={mac.names.yes} no={mac.names.no} onYes={nothing} />}
          {did && <DidBody did={did} mac={mac} language={language} signCap={<Cap>{signCaps}</Cap>} onBack={did.command === 'send' ? undefined : nothing} onWrite={nothing} onSend={nothing} />}
          {morning && <MorningCard morning={morning} language={language} answered={NONE} onAnswer={async () => false} onOpen={async () => false} onSignIt={nothing} className="px-6 pt-5 pb-4" />}
          {other === 'late' && <LateBody second="I can’t come tomorrow." words={words} onUse={nothing} onKeep={nothing} />}
          {other === 'front' && <AskBody title={mac.front.title} body={mac.front.body} yes={mac.front.yes} no={mac.front.no} onYes={nothing} />}
          {stage && (
            <Answering
              front={about === 'closed' ? 'closed' : seen?.front}
              look={seen?.look}
              isLooking={seen?.isLooking ?? false}
              words={frontWords(language)}
              isRead={stage.sentence !== undefined}
              hasReplies={!stage.sentence && !isAsking && !stage.view?.handsSeen}
              onSignIt={nothing}
              onUse={nothing}
              onReach={nothing}
              onStop={nothing}
              onAll={nothing}
              onRound={nothing}
            >
              <StageBody
                view={stage.view ?? AT_REST}
                read={stage.sentence && { id: 'one', view: stage.sentence, shot }}
                sights={sights}
                words={words}
                mac={mac}
                language={language}
                target={target}
                signCaps={signCaps}
                actCaps={actCaps}
                nudge={stage.nudge}
                isAsking={isAsking}
                act={act}
                review={review}
                onPut={nothing}
                onSend={nothing}
                onCopy={nothing}
                onClose={nothing}
                onTyping={nothing}
              />
            </Answering>
          )}
          {isFilm && <PanelFilmShot state={state} language={language} target={target} signCaps={signCaps} />}
          {rewrite && (
            <RewriteBody
              view={REWRITES[rewrite.of]}
              stage={rewrite.view ?? AT_REST}
              language={language}
              words={words}
              mac={mac}
              target={target}
              signCaps={signCaps}
              act={{ change: nothing, sign: nothing, back: nothing, leave: nothing, use: nothing, signIt: nothing }}
              onStop={nothing}
              onCancel={nothing}
              signer={<Signing take={0} isPlaying={false} label={readingWords(language).signer} onEnded={nothing} className="size-full" />}
            />
          )}
          {other?.startsWith('read') && (
            <ReadBody
              view={{ phase: isRead ? 'signing' : 'empty', lines: isRead ? linesOf(told) : [], at: isWord ? 1 : 3, word: isWord ? { text: 'premises', meaning: 'The building, and the land around it.' } : undefined, take: 1, film: isRead ? '/samples/letter/3.mp4' : undefined }}
              letter={isRead ? { english: told } : undefined}
              isSlow={false}
              canSelect
              note={isRead ? undefined : mac.panel.read.nothing}
              language={language}
              words={readingWords(language)}
              mac={mac}
              actCaps={actCaps}
              onGo={nothing}
              onWord={nothing}
              onDropWord={nothing}
              onPause={nothing}
              onOn={nothing}
              onAgain={nothing}
              onSlow={nothing}
              onEnded={nothing}
              onAnswer={nothing}
              onRewrite={nothing}
              onPaste={nothing}
              onPoint={nothing}
            />
          )}
        </Shell>
      </div>
    </DeviceProvider>
  )
}
