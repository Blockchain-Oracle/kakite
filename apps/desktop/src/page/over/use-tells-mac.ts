// What the Mac has to know about the shape: whether it's there, who gets the keyboard, and whether a click is for it.
// What happens over the screen: the key, your words, and where they end up.
import { useSigns } from '@kakite/ui/use/signer'
import { useEffect, useState } from 'react'
import { mac } from '../bridge.ts'
import type { Shape } from './use-shape.ts'

export function useTellsMac({
  shape,
  signs,
  watches,
}: {
  shape: Shape
  signs: ReturnType<typeof useSigns>
  watches: boolean
}) {
  const { now, camera, signing } = shape
  const { is } = now
  const state = camera ? 'signing' : is === 'away' ? 'away' : 'there'
  const plainCopy = now.is === 'waits' && now.copied && now.why === 'nowhere'
  const escape =
    signing || (!plainCopy && (now.is === 'signing' ? Boolean(now.under) : is !== 'away' && is !== 'writing'))
  useEffect(() => {
    void mac.ask('now', state, escape)
  }, [state, escape])
  /** A click says where they go. Selecting old words begins with a click too, so then only the button does it. */
  const needsBox = (now.is === 'waits' && now.why === 'nowhere') || watches
  const waitsForClick = Boolean(camera) || needsBox || is === 'says'
  useEffect(() => {
    if (!waitsForClick) return
    void mac.ask('waitForClick', true, needsBox)
    return () => void mac.ask('waitForClick', false)
  }, [waitsForClick, needsBox])
  useEffect(() => {
    if (is !== 'letMe') return
    return () => void mac.ask('stopAsking')
  }, [is])
  const [editingLink, setEditingLink] = useState(false),
    needsKeyboard = signs.shown?.link?.address ? editingLink : is === 'typing'
  useEffect(() => {
    if (!needsKeyboard) return
    void mac.ask('typing', true)
    return () => void mac.ask('typing', false)
  }, [needsKeyboard])
  return { setEditingLink }
}
