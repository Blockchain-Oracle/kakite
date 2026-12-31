import { Popover } from '@base-ui/react/popover'
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Face } from '../../parts/face.tsx'

type PeopleProps = {
  names: string[]
  selected: string
  choose: (name: string) => void
  root: RefObject<HTMLDivElement | null>
}

export function LibraryPeople({ names, selected, choose, root }: PeopleProps) {
  const row = useRef<HTMLDivElement>(null)
  const [room, fit] = useState(2)
  const [open, toggle] = useState(false)
  useLayoutEffect(() => {
    const node = row.current
    if (!node) return
    const measure = () => {
      const first = node.querySelector('button')
      if (!first) return
      const gap = parseFloat(getComputedStyle(node).columnGap)
      fit(Math.max(2, Math.floor((node.clientWidth + gap) / (first.offsetWidth + gap))))
    }
    const watch = new ResizeObserver(measure)
    watch.observe(node)
    measure()
    return () => watch.disconnect()
  }, [])
  const visible = names.slice(0, names.length > room ? room - 1 : room)
  if (selected && !visible.includes(selected)) visible.splice(room - 2, 1, selected)
  const hidden = names.filter((name) => !visible.includes(name))
  return (
    <div ref={row} className="library-faces" role="group" aria-label="People">
      {visible.map((name) => (
        <button
          type="button"
          key={name}
          aria-label={name}
          title={name}
          aria-pressed={selected === name}
          onClick={() => choose(selected === name ? '' : name)}
        >
          <Face name={name} />
          <span dir="auto">{name}</span>
        </button>
      ))}
      {hidden.length > 0 && (
        <Popover.Root open={open} onOpenChange={toggle}>
          <Popover.Trigger aria-label={hidden.length + ' more people'}>
            <span className="face">+{hidden.length}</span>
            <span>More</span>
          </Popover.Trigger>
          <Popover.Portal container={root}>
            <Popover.Positioner className="library-floating" sideOffset={6} positionMethod="fixed">
              <Popover.Popup className="library-menu more-people" aria-label="More people">
                {hidden.map((name) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => {
                      choose(name)
                      toggle(false)
                    }}
                  >
                    <Face name={name} />
                    <bdi>{name}</bdi>
                  </button>
                ))}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  )
}
