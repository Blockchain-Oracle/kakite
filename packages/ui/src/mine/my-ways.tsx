import { type FormEvent, type ReactNode, useState } from 'react'
import { MOST, type Way } from '@app/core/mine/contract'
import { tidy } from '@app/core/signing/api'
import { Button, TextButton } from '../components/button'
import { Group } from '../components/group'
import { useDevice } from '../frame/device'
import { useKeptTurns } from '../hooks/use-kept-turns'
import { useEscape } from '../hooks/use-escape'
import { focusNow, useOpenOne } from '../hooks/use-open-one'
import { AddKey, FIELD, type PartProps, Problem } from './part'

const NEW = 'new'
/** The key that signs in one of their ways, for the Mac app to draw. */
export type WayKeys = (way: Way) => ReactNode

/** How something should sound, in their own words. They hear it on their own last sentence before they keep it. */
export function MyWays({ mine, words, onChange, onRemove, keys }: PartProps & { keys?: WayKeys }) {
  const { ways: said } = words
  const { openId, open, close, closeTo, backTo } = useOpenOne()
  const all = mine.ways

  const form = (way?: Way) => (
    <WayForm
      way={way}
      words={words}
      isTaken={(name) => all.some((one) => one !== way && one.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase())}
      onClose={close}
      onSave={(next) => {
        onChange({ ways: way ? all.map((one) => (one.id === next.id ? next : one)) : [...all, next] })
        close()
      }}
      onRemove={
        way &&
        (() => {
          onRemove(way.name, { ways: all.filter((one) => one.id !== way.id) })
          closeTo(NEW)
        })
      }
    />
  )

  return (
    <Group name={said.group} body={said.body}>
      {all.map((way) => (
        <li key={way.id}>
          {openId === way.id ? (
            form(way)
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <button type="button" aria-label={said.change(way.name)} ref={backTo(way.id)} onClick={() => open(way.id)} className="-mx-3 block min-w-0 grow cursor-pointer rounded-card px-3 py-3 text-left transition-colors duration-touch hover:bg-blush sm:basis-0">
                <span className="block text-card font-medium [overflow-wrap:anywhere]">{way.name}</span>
                <span className="mt-0.5 line-clamp-2 text-body text-ink-quiet [overflow-wrap:anywhere]">{way.tried?.now ?? way.how}</span>
              </button>
              {keys?.(way)}
            </div>
          )}
        </li>
      ))}
      <li className="py-3">
        {openId === NEW ? form() : all.length < MOST.ways && <AddKey ref={backTo(NEW)} onClick={() => open(NEW)}>{said.add}</AddKey>}
      </li>
    </Group>
  )
}

type Tried = { how: string; step: 'trying' | 'failed' } | { how: string; step: 'done'; was: string; now: string }
type WayFormProps = { way?: Way; words: PartProps['words']; isTaken: (name: string) => boolean; onSave: (way: Way) => void; onRemove?: () => void; onClose: () => void }

function WayForm({ way, words: { ways: said, save, cancel, remove }, isTaken, onSave, onRemove, onClose }: WayFormProps) {
  const { base } = useDevice()
  const [last] = useKeptTurns() ?? []
  const [name, setName] = useState(way?.name ?? '')
  const [how, setHow] = useState(way?.how ?? '')
  const [tried, setTried] = useState<Tried | undefined>(way?.tried && { how: way.how, step: 'done', ...way.tried })
  const wanted = how.trim()
  const now = tried?.how === wanted ? tried : undefined
  const isTried = now?.step === 'done' || now?.step === 'failed'
  const isReady = Boolean(name.trim() && wanted) && !isTaken(name)

  const tryIt = async () => {
    const was = last?.text ?? said.example
    setTried({ how: wanted, step: 'trying' })
    const written = await tidy({ text: was, level: { how: wanted }, base }).catch(() => undefined)
    // They may have gone on typing. An answer to the older words says nothing about the new ones.
    setTried((at) => (at?.how !== wanted ? at : written ? { how: wanted, step: 'done', was, now: written.text } : { how: wanted, step: 'failed' }))
  }
  const form = useEscape(onClose)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!wanted) return
    if (!isTried) return void tryIt()
    if (isReady) onSave({ id: way?.id ?? crypto.randomUUID(), name: name.trim(), how: wanted, tried: now?.step === 'done' ? { was: now.was, now: now.now } : undefined })
  }

  return (
    <form ref={form} onSubmit={submit} className="my-1 grid gap-4 rounded-card bg-blush p-4 sm:p-5">
      <label className="grid gap-1 text-body font-medium">
        {said.name}
        <input ref={focusNow} value={name} maxLength={MOST.wayName} placeholder={said.nameEmpty} autoComplete="off" onChange={(event) => setName(event.target.value)} className={`${FIELD} !bg-white !text-card`} />
      </label>
      {isTaken(name) && <Problem>{said.taken}</Problem>}
      <label className="grid gap-1 text-body font-medium">
        {said.how}
        <textarea value={how} maxLength={MOST.how} placeholder={said.howEmpty} onChange={(event) => setHow(event.target.value)} className={`${FIELD} max-h-60 min-h-24 !bg-white !text-body`} />
      </label>
      {now && (
        <div role="status" className="grid gap-3 border-t border-line pt-4 text-body">
          {now.step === 'trying' && <p className="animate-pulse text-ink-quiet motion-reduce:animate-none">{said.trying}</p>}
          {now.step === 'failed' && <p>{said.failed}</p>}
          {now.step === 'done' && (
            <>
              <p>
                <span className="block text-ink-quiet">{said.before}</span>
                <span lang="en">{now.was}</span>
              </p>
              <p>
                <span className="block text-ink-quiet">{said.after}</span>
                <span lang="en" className="block text-card font-medium whitespace-pre-line">
                  {now.now}
                </span>
              </p>
            </>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button look="primary" type="submit" disabled={!wanted || now?.step === 'trying' || (isTried && !isReady)}>
          {isTried ? save : said.test}
        </Button>
        <TextButton onClick={onClose}>{cancel}</TextButton>
        {onRemove && (
          <TextButton onClick={onRemove} className="ml-auto">
            {remove}
          </TextButton>
        )}
      </div>
    </form>
  )
}
