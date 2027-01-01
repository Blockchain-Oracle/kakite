// Words that went into a box of another app, and what can still be done with them there.
import type { Signed } from '@kakite/ui/engine/signed'
import { PRESS_IT_MS } from '@kakite/ui/moments/line'
import { PUT_IN_MS, type PutInDoes } from '@kakite/ui/moments/put-in'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Insert } from '../../contract.ts'
import { mac } from '../bridge.ts'

const joinWithinMs = 4_000
/** They wanted it done, and it was written. `before`: what was there from the sentence before, and stays. */
type Instead = { does: () => void; before?: string | undefined }
type Receipt = {
  id: string
  words: string
  original: string
  written: string
  lifetimeMs: number
  until: number
  other?: string
  instead?: Instead | undefined
}

function outcome(result: string) {
  if (result === 'removed') return 'Undone.'
  return result === 'changed' ? 'The box changed. I left it alone.' : 'Check the box. I couldn’t confirm the change.'
}

type Actions = {
  say: (message: string) => void
  sign: (words: string) => void
  repeat: (words: string, target: string) => Promise<void>
  corrected: (words?: string) => void
}

/** Only macOS holds the surrounding text. A token cannot be used to
 * change a different field, even when it happens to contain these words. */
export function usePutIn(quiet: boolean, { say, sign, repeat, corrected }: Actions) {
  const active = useRef<Receipt>(undefined)
  const [last, setLast] = useState<Receipt>()
  const [pointing, point] = useState(false)
  const [visible, show] = useState(false)
  const pending = useRef(0)
  const clear = () => {
    ++pending.current
    active.current = undefined
    setLast(undefined)
    show(false)
  }
  const expireReceipt = useEffectEvent(clear)
  if (quiet && last) setLast(undefined)
  useEffect(() => {
    if (quiet) {
      ++pending.current
      active.current = undefined
    }
  }, [quiet])
  useEffect(() => {
    if (!last) return
    const fold = setTimeout(() => show(false), last.instead ? PRESS_IT_MS : PUT_IN_MS)
    const expire = setTimeout(
      () => {
        if (active.current?.id === last.id) expireReceipt()
      },
      Math.max(0, last.until - performance.now()),
    )
    return () => {
      clearTimeout(fold)
      clearTimeout(expire)
    }
  }, [last])

  const publish = (value: Receipt) => {
    active.current = value
    setLast(value)
    show(true)
  }
  const end = useRef<number>(undefined)
  function prepare(words: string, signed?: Signed, instead?: () => void) {
    const prior = active.current,
      timing = signed?.interval
    const gap = timing && end.current !== undefined ? timing.from - end.current : Infinity
    clear()
    const mine = pending.current
    const request: Insert = { id: crypto.randomUUID() }
    if (prior && gap >= 0 && gap <= joinWithinMs) request.after = prior.id
    const confirm = async () => {
      const state = await mac.ask('receipt', request.id).catch(() => null)
      if (mine !== pending.current || !state) return false
      if (quiet) return true
      const joined = state.joined && prior && request.after === prior.id ? prior : undefined
      const written = joined ? joined.words + ' ' + words : words
      end.current = timing?.to
      publish({
        id: request.id,
        words: written,
        written,
        original: joined ? joined.original + ' ' + (signed?.words ?? words) : (signed?.words ?? words),
        lifetimeMs: state.lifetimeMs,
        until: performance.now() + state.lifetimeMs,
        instead: instead && { does: instead, before: joined?.words },
      })
      corrected(written)
      return true
    }
    return { request, confirm }
  }
  async function clicked(target?: string) {
    const was = active.current
    if (!was) return
    const mine = ++pending.current
    const other = target && (await mac.ask('otherBox', was.id, target).catch(() => false))
    if (mine !== pending.current || active.current !== was) return
    const { other: before, instead: _, ...same } = was
    if (other) publish({ ...same, other: target! })
    else if (before) publish(same)
  }
  function placed(id: string) {
    let used = false
    return async () => {
      if (used) return
      used = true
      const mine = pending.current
      const result = await mac.ask('reviseInsertion', id, crypto.randomUUID()).catch(() => 'uncertain' as const)
      if (mine === pending.current) say(outcome(result))
    }
  }
  const revise = (was: Receipt, undo: boolean) =>
    turnInto(was, undo ? undefined : was.words === was.written ? was.original : was.written)
  /** One word of it was another one. */
  async function corrects(from: string, to: string) {
    const was = active.current
    if (was) await turnInto({ ...was, written: was.words.replace(from, to) }, was.words.replace(from, to), was)
  }
  /** Without `replacement` it's taken out. `then`: what comes of it, instead of saying so. */
  async function turnInto(was: Receipt, replacement: string | undefined, now = was, then?: () => void) {
    if (active.current !== now) return
    clear()
    const mine = pending.current
    const nextId = crypto.randomUUID()
    const result = await mac.ask('reviseInsertion', was.id, nextId, replacement).catch(() => 'uncertain' as const)
    if (mine !== pending.current) return
    if (result === 'removed') {
      corrected()
      if (then) then()
      else say('Undone.')
      return
    }
    if (result === 'replaced' && replacement) {
      corrected(replacement)
      publish({
        ...was,
        id: nextId,
        words: replacement,
        until: performance.now() + was.lifetimeMs,
        instead: undefined,
      })
      then?.()
      return
    }
    corrected()
    say(outcome(result))
  }
  const doIt = (was: Receipt, { does, before }: Instead) => turnInto(was, before, was, does)
  async function here(was: Receipt, target = was.other) {
    if (active.current !== was) return
    if (!target || !(await mac.ask('otherBox', was.id, target).catch(() => false))) {
      if (active.current === was) say('Click in another box first.')
      return
    }
    if (active.current !== was) return
    clear()
    await repeat(was.words, target)
  }
  async function command(words: string, target?: string) {
    const was = active.current
    if (!was || quiet) return false
    switch (
      words
        .trim()
        .replace(/[.?!]+$/, '')
        .toLowerCase()
    ) {
      case 'do it instead':
        if (!was.instead) return false
        await doIt(was, was.instead)
        break
      case 'undo that':
        await revise(was, true)
        break
      case 'as i signed it':
        if (was.original !== was.written) await revise(was, false)
        break
      case 'put it here too':
        await here(was, target)
        break
      case 'sign it to me':
        sign(was.words)
        break
      default:
        return false
    }
    return true
  }
  const { instead, other, original, written } = last ?? {},
    controls: PutInDoes | undefined =
      last && !quiet && (visible || pointing)
        ? {
            undo: () => void revise(last, true),
            instead: instead && (() => void doIt(last, instead)),
            here: other ? () => void here(last) : undefined,
            sign: () => {
              if (active.current === last) sign(last.words)
            },
            asSigned:
              original === written
                ? undefined
                : { does: () => void revise(last, false), isOn: last.words === original },
          }
        : undefined
  return { prepare, corrects, placed, clicked, clear, controls, command, point, watch: Boolean(last) && !quiet }
}
