// What the Apps page has to measure itself: where the paper's tip points, and where an answer has room.
import type { KeyboardEvent as KeyPress } from 'react'

// The pointer follows the selected tile even when navigation folds or
// the row wraps. Only the bottom row touches the paper.
export function pointAt(button: HTMLButtonElement | null) {
  const row = button?.parentElement
  if (!row || !button) return
  const align = () => {
    const last = row.lastElementChild
    row.style.setProperty('--point', button.offsetLeft + button.offsetWidth / 2 + 'px')
    row.toggleAttribute('data-tail', !(last instanceof HTMLElement) || last.offsetTop === button.offsetTop)
  }
  const watch = new ResizeObserver(align)
  watch.observe(row)
  watch.observe(button)
  align()
  return () => watch.disconnect()
}

// Measure the controls, not the result. Text size, a folded sidebar and
// a second pane can all change the free space without a window resize.
const minReplyWidth = 350,
  replyGap = 14
export function roomForReply(tabs: HTMLDivElement | null) {
  const search = tabs?.lastElementChild,
    all = search?.previousElementSibling,
    pane = tabs?.closest('.app-list-pane')
  if (!tabs || !all || !search || !pane) return
  const style = document.documentElement.style
  const align = () => {
    const left = all.getBoundingClientRect().right,
      right = search.getBoundingClientRect().left
    const box = tabs.getBoundingClientRect()
    // The larger-type preference zooms the whole body, including the reply.
    const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1
    const gap = (right - left) / zoom - replyGap * 2
    const below = gap < minReplyWidth
    style.setProperty('--answer-x', (below ? box.left + box.width / 2 : (left + right) / 2) / zoom + 'px')
    style.setProperty('--answer-room', (below ? box.width / zoom : gap) + 'px')
    style.setProperty('--answer-y', (below ? Math.max(0, box.bottom / zoom + replyGap) : 0) + 'px')
    style.setProperty('--answer-corner', below ? '24px' : '0px')
    style.setProperty('--answer-wing', below ? 'none' : 'block')
  }
  const watch = new ResizeObserver(align)
  for (const el of [tabs, ...tabs.children, pane, document.documentElement]) watch.observe(el)
  align()
  return () => {
    watch.disconnect()
    for (const key of ['x', 'room', 'y', 'corner', 'wing']) style.removeProperty('--answer-' + key)
  }
}

export function moveBetweenApps(event: KeyPress<HTMLButtonElement>) {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  const row = event.currentTarget.parentElement
  if (!row) return
  const buttons = Array.from(row.querySelectorAll('button'))
  const at = buttons.findIndex((button) => button === event.target)
  if (at < 0) return
  event.preventDefault()
  buttons[(at + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
}
