import { useEffect, useState } from 'react'
import { isLevel, LEVELS } from '@app/core/constants/writing'
import { LANGUAGE_NAMES, LANGUAGES, isLanguage, type Language } from '@app/core/i18n'
import { type MacWords, macWords } from '@app/core/i18n/mac'
import { signingWords } from '@app/core/i18n/signing'
import { waitingWords } from '@app/core/i18n/waiting'
import { askMac, hearMac } from '@app/core/mac/ask'
import { type About, type MacShortcut, type NotesLook, type Permissions, type Settings, SPOTS, type Spot } from '@app/core/mac/contract'
import { type Kind, KINDS, levelKey } from '@app/core/mac/kinds'
import { NO_TIPS, TIPS_KEPT, tipsAgain } from '@app/core/mac/tips'
import { type CameraChoice, listCameras } from '@app/core/signing/mirror'
import type { App } from '@app/core/waiting/questions'
import { TextButton } from '../components/button'
import { Choose } from '../components/choose'
import { Group, Quiet, Row } from '../components/group'
import { Switch } from '../components/switch'
import { useKept } from '../hooks/use-kept'
import { useMine } from '../hooks/use-mine'
import { NotOn, useTurnOn } from '../waiting/app-offer'
import { KeyRecorder, ourKey } from './key-recorder'

const lookUp = () => askMac('permissions')

/** Turning it on brings up the Mac's own question, over our window. */
async function putIn(putsIn: boolean) {
  await askMac('changeSettings', { putsIn })
  if (putsIn) await askMac('allowTyping')
  return lookUp()
}

/** As macOS says they are now. They're looked at again when someone comes back from its settings. */
function usePermissions() {
  const [permissions, setPermissions] = useState<Permissions>()
  useEffect(() => {
    const look = () => void lookUp().then(setPermissions)
    look()
    addEventListener('focus', look)
    return () => removeEventListener('focus', look)
  }, [])
  return [permissions, setPermissions] as const
}

function useAbout() {
  const [about, setAbout] = useState<About>()
  useEffect(() => {
    void askMac('about').then(setAbout)
    return hearMac('update', (update) => setAbout((now) => now && { ...now, update }))
  }, [])
  return [about, setAbout] as const
}

function useCameras() {
  const [cameras, setCameras] = useState<CameraChoice[]>([])
  useEffect(() => {
    const look = () => void listCameras().then(setCameras)
    look()
    navigator.mediaDevices.addEventListener('devicechange', look)
    return () => navigator.mediaDevices.removeEventListener('devicechange', look)
  }, [])
  return cameras
}

/** Looked up when this page opens, so one they made just now is there when they come back. */
function useMacShortcuts() {
  const [all, setAll] = useState<readonly MacShortcut[] | 'failed'>()
  useEffect(() => {
    const look = () => void askMac('macShortcuts').then(setAll, () => setAll('failed'))
    look()
    addEventListener('focus', look)
    return () => removeEventListener('focus', look)
  }, [])
  return all
}

const change = (part: Partial<Settings>) => void askMac('changeSettings', part)

/** Every choice there is, on one page, changed the moment it's pressed. */
export function SettingsScreen({ settings, language }: { settings: Settings; language: Language }) {
  const { settings: words, names, front } = macWords(language)
  const [tips, setTips] = useKept('device', TIPS_KEPT)
  const [permissions, setPermissions] = usePermissions()
  const cameras = useCameras()
  const [about, setAbout] = useAbout()

  return (
    <div className="mx-auto w-full max-w-[56rem] pb-10">
      <h1 className="pt-4 text-title font-semibold lg:pt-8">{words.title}</h1>

      <Group name={words.keys}>
        <Row name={words.signKey}>
          <KeyRecorder onPick={ourKey('signKey')} keys={settings.signKey} label={words.signKey} language={language} words={words} />
        </Row>
        <Row name={words.actKey}>
          <KeyRecorder onPick={ourKey('actKey')} keys={settings.actKey} label={words.actKey} language={language} words={words} />
        </Row>
        <li>
          <Switch words="before" isOn={settings.waves} onChange={(waves) => change({ waves })} className="py-3">
            {words.waves}
            <Quiet>{words.wavesBody}</Quiet>
          </Switch>
        </li>
      </Group>

      <Group name={words.writing}>
        <li>
          <Switch words="before" isOn={settings.putsIn} onChange={(isOn) => void putIn(isOn).then(setPermissions)} className="py-3">
            {words.putsIn}
            {!settings.putsIn && <Quiet>{words.putsInBody}</Quiet>}
          </Switch>
          {permissions?.putsIn === 'no' && settings.putsIn && <Refused text={words.putsInRefused} open={words.openPane} onOpen={() => void askMac('openPane', 'typing')} />}
        </li>
        {settings.putsIn && (
          <li>
            <Switch words="before" isOn={settings.seesFront} onChange={(seesFront) => change({ seesFront })} className="py-3">
              {words.seesFront}
              <Quiet>{front.body}</Quiet>
            </Switch>
          </li>
        )}
        {settings.putsIn && !settings.seesFront && (
          <li>
            <Switch words="before" isOn={settings.readsNames} onChange={(readsNames) => change({ readsNames })} className="py-3">
              {words.readsNames}
              <Quiet>{names.body}</Quiet>
            </Switch>
          </li>
        )}
        {[undefined, ...KINDS].map((kind) => (
          <LevelRow key={kind ?? 'all'} kind={kind} language={language} />
        ))}
      </Group>

      <Group name={waitingWords(language).apps.title}>
        <AppRow app="mail" isOn={settings.looksInMail} isRefused={permissions?.mail === 'no'} language={language} onOff={() => change({ looksInMail: false })} />
        <AppRow app="calendar" isOn={settings.looksInCalendar} isRefused={permissions?.calendar === 'no'} language={language} onOff={() => change({ looksInCalendar: false })} />
      </Group>

      <MacShortcuts ticked={settings.macShortcuts} words={words.shortcuts} />

      <Group name={words.panel}>
        <Row name={words.spot} value={words.spots[settings.spot]}>
          <SpotPicker spot={settings.spot} names={words.spots} label={words.spot} />
        </Row>
        <li>
          <Switch words="before" isOn={settings.hiddenFromSharing} onChange={(hiddenFromSharing) => change({ hiddenFromSharing })} className="py-3">
            {words.sharing}
          </Switch>
        </li>
        <li>
          <Switch words="before" isOn={settings.offersCalls} onChange={(offersCalls) => change({ offersCalls })} className="py-3">
            {words.offersCalls}
            <Quiet>{words.offersCallsBody}</Quiet>
          </Switch>
        </li>
        <li>
          <Switch words="before" isOn={settings.offersCaptions} onChange={(offersCaptions) => change({ offersCaptions })} className="py-3">
            {words.offersCaptions}
            <Quiet>{words.offersCaptionsBody}</Quiet>
          </Switch>
        </li>
        <li>
          <Switch words="before" isOn={settings.sharesNotes} onChange={(sharesNotes) => change({ sharesNotes })} className="py-3">
            {words.sharesNotes}
            <Quiet>{words.sharesNotesBody}</Quiet>
          </Switch>
          {settings.sharesNotes && about && <NotesForAi setup={about.notesSetup} language={language} words={words} />}
        </li>
        <li>
          <Switch
            words="before"
            isOn={about?.opensAtLogin ?? false}
            onChange={(isOn) => void askMac('openAtLogin', isOn).then((opensAtLogin) => setAbout((now) => now && { ...now, opensAtLogin }))}
            className="py-3"
          >
            {words.login}
          </Switch>
        </li>
        <li>
          <Switch words="before" isOn={tips !== NO_TIPS} onChange={(isOn) => setTips(isOn ? tipsAgain : NO_TIPS)} className="py-3">
            {words.tips}
          </Switch>
          {tips !== NO_TIPS && tips !== tipsAgain && (
            <TextButton onClick={() => setTips(tipsAgain)} className="-mt-2 mb-1 -ml-2">
              {words.tipsAgain}
            </TextButton>
          )}
        </li>
      </Group>

      <Group name={words.you}>
        <Row name={words.camera}>
          {permissions?.camera === 'no' ? (
            <Refused text={words.cameraOff} open={words.openPane} onOpen={() => void askMac('openPane', 'camera')} />
          ) : (
            <Choose label={words.camera} value={settings.camera ?? ''} onPick={(camera) => change({ camera: camera || null })}>
              <option value="">{words.anyCamera}</option>
              {cameras.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Choose>
          )}
        </Row>
        <Row name={words.language}>
          <Choose label={words.language} value={settings.language ?? ''} onPick={(id) => change({ language: isLanguage(id) ? id : null })}>
            <option value="">{words.followMac}</option>
            {LANGUAGES.map((id) => (
              <option key={id} value={id} lang={id}>
                {LANGUAGE_NAMES[id]}
              </option>
            ))}
          </Choose>
        </Row>
      </Group>

      {about && <Version about={about} words={words} />}
    </div>
  )
}

/** One of their own apps it may look in. The switch only goes over once the Mac let it. */
function AppRow({ app, isOn, isRefused, language, onOff }: { app: App; isOn: boolean; isRefused: boolean; language: Language; onOff: () => void }) {
  const { apps } = waitingWords(language)
  const { step, turnOn } = useTurnOn(app)
  return (
    <li>
      <Switch words="before" isOn={isOn} onChange={(wants) => (wants ? turnOn() : onOff())} className="py-3">
        {apps[app].name}
        <Quiet>{apps[app].body}</Quiet>
        {app === 'mail' && <Quiet>{apps.mail.only}</Quiet>}
      </Switch>
      {isOn ? isRefused && <NotOn app={app} step="refused" language={language} onAgain={turnOn} /> : <NotOn app={app} step={step} language={language} onAgain={turnOn} />}
    </li>
  )
}

/** How it sounds in one sort of app. It also changes by itself, when they pick another one while writing there. */
function LevelRow({ kind, language }: { kind?: Kind; language: Language }) {
  const { settings: words } = macWords(language)
  const { sentence } = signingWords(language)
  const { ways } = useMine()
  const [kept, setKept] = useKept('device', levelKey(kind))
  const isThere = isLevel(kept) || ways.some(({ id }) => id === kept)
  const name = words.levels[levelKey(kind)]
  return (
    <Row name={name}>
      <Choose label={name} value={isThere ? kept : kind ? '' : 'tidy'} onPick={setKept}>
        {kind && <option value="">{words.sameLevel}</option>}
        {LEVELS.map((id) => (
          <option key={id} value={id}>
            {sentence.levels[id]}
          </option>
        ))}
        {ways.map((way) => (
          <option key={way.id} value={way.id}>
            {way.name}
          </option>
        ))}
      </Choose>
    </Row>
  )
}

/** How to set it up, and every time an AI app looked. */
function NotesForAi({ setup, language, words }: { setup: string; language: Language; words: ReturnType<typeof macWords>['settings'] }) {
  const [isCopied, setIsCopied] = useState(false)
  const [looks, setLooks] = useState<NotesLook[]>([])
  useEffect(() => {
    const look = () => void askMac('notesLooks').then(setLooks)
    look()
    addEventListener('focus', look)
    return () => removeEventListener('focus', look)
  }, [])
  const time = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <div className="pb-3 text-body">
      <TextButton onClick={() => void askMac('copy', setup).then(() => setIsCopied(true))} className="-ml-2">
        {words.setUp}
      </TextButton>
      {isCopied && <output className="block text-ink-quiet">{words.setUpCopied}</output>}
      <ul className="mt-1 max-h-40 overflow-y-auto [scrollbar-width:thin]">
        {looks.length === 0 && <li className="text-ink-quiet">{words.looks.none}</li>}
        {looks.map(({ at, app, read, searched = '' }) => (
          <li key={at} className="flex flex-wrap justify-between gap-x-4 py-1">
            <span>{read === undefined ? words.looks.searched(app, searched) : words.looks.read(app, read)}</span>
            <time className="text-ink-quiet">{time.format(at)}</time>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Version({ about: { version, update }, words }: { about: About; words: ReturnType<typeof macWords>['settings'] }) {
  const [hasLooked, setHasLooked] = useState(false)
  const isNewest = hasLooked && update.step === 'none'
  return (
    <p className="mt-8 flex flex-wrap items-center gap-x-3 text-body text-ink-quiet">
      {words.version(version)}
      {isNewest ? (
        <output>{words.upToDate}</output>
      ) : (
        <TextButton
          disabled={update.step === 'looking'}
          onClick={() => {
            setHasLooked(true)
            void askMac('update')
          }}
        >
          {update.step === 'ready' ? words.update.ready(update.version ?? '') : words.update[update.step]}
        </TextButton>
      )}
    </p>
  )
}

const Refused = ({ text, open, onOpen }: { text: string; open: string; onOpen: () => void }) => (
  <p className="words-and-links pb-3 text-body font-normal">
    <span>{text}</span>
    <TextButton onClick={onOpen}>{open}</TextButton>
  </p>
)

/** A small picture of their screen. The panel sits where they press. */
const SpotPicker = ({ spot, names, label }: { spot: Spot; names: Record<Spot, string>; label: string }) => (
  <fieldset className="spots">
    <legend className="sr-only">{label}</legend>
    {SPOTS.map((id) => (
      <label key={id} data-spot={id}>
        <input type="radio" name="spot" value={id} checked={id === spot} onChange={() => change({ spot: id })} className="peer sr-only" aria-label={names[id]} />
        <span aria-hidden className="peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus" />
      </label>
    ))}
  </fieldset>
)

/** What they made themselves in Apple's app. Only what's turned on here can be asked for. */
function MacShortcuts({ ticked, words }: { ticked: readonly MacShortcut[]; words: MacWords['settings']['shortcuts'] }) {
  const all = useMacShortcuts()
  if (!all) return null
  const open = <TextButton onClick={() => void askMac('openApp', 'shortcuts')}>{words.open}</TextButton>
  return (
    <Group name={words.name} body={words.body}>
      {all === 'failed' || all.length === 0 ? (
        <Row name={all === 'failed' ? words.failed : words.none}>{open}</Row>
      ) : (
        all.map((one) => (
          <li key={one.id}>
            <Switch words="before" isOn={ticked.some(({ id }) => id === one.id)} onChange={(isOn) => change({ macShortcuts: isOn ? [...ticked, one] : ticked.filter(({ id }) => id !== one.id) })} className="py-1.5">
              {one.name}
            </Switch>
          </li>
        ))
      )}
    </Group>
  )
}
