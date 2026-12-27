// What they made themselves in Apple's Shortcuts app. Only the ones they ticked can be run, and only after a press.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { LONGEST_RAN, LONGEST_SHORTCUT_NAME, type MacShortcut, type RanShortcut } from '@app/core/mac/contract'
import { changeSettings, settings } from './settings'

const PROGRAM = '/usr/bin/shortcuts'
const start = promisify(execFile)
const LISTS_WITHIN_MS = 10_000
/** One may ask them something halfway, so it gets a while. */
const RUNS_WITHIN_MS = 5 * 60_000
/** "Lights off (5E1F…)". macOS knows it by the second part, whatever it's called later. */
const LINE = /^(.+) \(([0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12})\)$/

export async function macShortcuts(): Promise<MacShortcut[]> {
  const { stdout } = await start(PROGRAM, ['list', '--show-identifiers'], { timeout: LISTS_WITHIN_MS })
  const all = stdout.split('\n').flatMap((line) => {
    const [, name, id] = LINE.exec(line) ?? []
    return name && id ? [{ id, name: name.slice(0, LONGEST_SHORTCUT_NAME) }] : []
  })
  // One they renamed goes by its new name, and one they threw away can't be asked for any more.
  const { macShortcuts: ticked } = settings()
  const still = ticked.flatMap(({ id }) => all.find((one) => one.id === id) ?? [])
  if (JSON.stringify(still) !== JSON.stringify(ticked)) changeSettings({ macShortcuts: still })
  return all
}

export async function runMacShortcut({ id, input }: { id: string; input: string | null }): Promise<RanShortcut> {
  if (!settings().macShortcuts.some((one) => one.id === id)) return { how: 'failed' }
  const folder = await mkdtemp(join(tmpdir(), 'kakite-'))
  const [given, said] = [join(folder, 'in.txt'), join(folder, 'out.txt')]
  try {
    if (input) await writeFile(given, input)
    await start(PROGRAM, ['run', id, ...(input ? ['--input-path', given] : []), '--output-path', said], { timeout: RUNS_WITHIN_MS })
    // Most have nothing to say, and then there's no file.
    const text = await readFile(said, 'utf8').catch(() => '')
    return { how: 'ran', said: text.trim().slice(0, LONGEST_RAN) || undefined }
  } catch (cause) {
    return { how: (cause as { killed?: boolean }).killed ? 'slow' : 'failed' }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

/** In Apple's own app, where it can be seen and changed. */
export const showMacShortcut = async (id: string) => void (await start(PROGRAM, ['view', id], { timeout: LISTS_WITHIN_MS }).catch(() => {}))
