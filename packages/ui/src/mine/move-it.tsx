import { useRef, useState } from 'react'
import type { MineWords } from '@app/core/i18n/mine'
import { CHOICES, joined, MOST_FILE_BYTES, unpack } from '@app/core/mine/move'
import { Button } from '../components/button'
import { Group } from '../components/group'
import { useDevice } from '../frame/device'
import { keepNow, keptNow } from '../hooks/use-kept'
import { keepMine, mineNow } from '../hooks/use-mine'
import { myFile } from './my-file'

/** One file out, one file in. Opening it adds to what's here. */
export function MoveIt({ words }: { words: MineWords['move'] }) {
  const { saveFile } = useDevice()
  const chooser = useRef<HTMLInputElement>(null)
  const [says, setSays] = useState('')

  const open = async (file?: File) => {
    if (!file) return
    const opened = file.size <= MOST_FILE_BYTES ? unpack(await file.text().catch(() => '')) : undefined
    if (!opened) return setSays(words.broken)
    const { mine, added } = joined(mineNow(), opened.mine)
    keepMine(mine)
    // A choice they made here already is theirs, and stays.
    for (const key of CHOICES) if (opened.choices[key] && !keptNow('device', key)) keepNow('device', key, opened.choices[key])
    const parts = (['words', 'shortcuts', 'ways'] as const).flatMap((kind) => (added[kind] > 0 ? [words[kind](added[kind])] : []))
    setSays(parts.length > 0 ? words.added(parts) : words.nothingNew)
  }

  return (
    <Group name={words.group} body={words.body}>
      <li className="py-3">
        <div className="flex flex-wrap gap-3">
          <Button look="quiet" onClick={() => void saveFile(myFile(words.fileName))}>
            {words.save}
          </Button>
          <Button look="quiet" onClick={() => chooser.current?.click()}>
            {words.open}
          </Button>
        </div>
        <output className="mt-3 block text-body font-medium empty:hidden">{says}</output>
        <input ref={chooser} type="file" accept="application/json,.json" aria-label={words.open} tabIndex={-1} className="sr-only" onChange={(event) => (void open(event.target.files?.[0]), (event.target.value = ''))} />
      </li>
    </Group>
  )
}
