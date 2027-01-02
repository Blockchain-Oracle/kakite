// “Which one is your CV?”: each with its first page, so they know it by how it looks. Press one or sign “the second one”, “Downloads”, “the old one”.
import { fileAbout, saysWhichFile, tellApart, type FoundFile } from '@kakite/core/files/found'
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import type { MadeFile } from '@kakite/core/kept/file'
import { useQuery } from '@tanstack/react-query'
import { File, Folder } from 'lucide-react'
import { useEffect, useState } from 'react'
import { openFile } from '../engine/files.ts'
import { saysOpens, whichOf, type WhichFile as Its } from '../engine/found.ts'
import { useHint, useInFront, useShape } from '../frame/shape-context.ts'
import { Look } from '../parts/made.tsx'
import { useNote } from '../use/note.ts'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useThings } from '../use/things.ts'
import { PickOne } from './pick-one.tsx'

/** Then they've gone on with something else. */
const PASSES_MS = 20_000

export function WhichFile({ its: { asks, files, more, pick }, done }: { its: Its; done: () => void }) {
  const [now] = useState(() => new Date()),
    told = tellApart(files, now),
    picks = (file: FoundFile) => {
      done()
      pick(file)
    }
  usePasses(PASSES_MS, done)
  useHint('Sign which one')
  useInFront({
    said: () => undefined,
    isAnswer: true,
    heard(said) {
      const file = fileAbout(said, files)
      if (file) picks(file)
      else if (leavesLetter(said) === 'close') done()
      else return undefined
      return ''
    },
  })
  return (
    <div className="which-file">
      <PickOne
        asks={asks}
        of={files.map((file, i) => ({
          id: file.id,
          picture: <FirstPage file={file} />,
          name: told[i]!.name,
          when: told[i]!.when,
          isLikely: i === 0,
        }))}
        foot={more > 0 && <small>{more} more. Say more of its name.</small>}
        pick={(id) => picks(files.find((file) => file.id === id)!)}
      />
    </div>
  )
}

/** Until it's drawn, and where there's nothing to draw, it's a sheet with the letters of its kind. */
function FirstPage({ file: { id, kind } }: { file: FoundFile }) {
  const made = useThings().files.find((file) => file.id === id),
    drawn = useQuery({ ...useEngine().questions.foundLooks(id), enabled: !made && kind !== '' }).data,
    at = useAddress(drawn)
  if (kind === '') return <Folder size={54} strokeWidth={1.4} aria-hidden />
  if (made?.picture || at) return <Look file={made ?? { id, kind }} at={made ? undefined : at} />
  return (
    <span className="plain-sheet">
      <File size={26} aria-hidden />
      <b>{kind.toUpperCase()}</b>
    </span>
  )
}
/** An address on this page for as long as it's shown. */
function useAddress(bytes: ArrayBuffer | null | undefined) {
  const [address, set] = useState<string>()
  useEffect(() => {
    if (!bytes) return undefined
    const its = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })),
      shown = requestAnimationFrame(() => set(its))
    return () => {
      cancelAnimationFrame(shown)
      URL.revokeObjectURL(its)
    }
  }, [bytes])
  return address
}

/** Opens something Kakite made in its own app. It can lie somewhere else by now, and then they say which one it is. */
export function useOpensMade() {
  const { found } = useEngine(),
    { say } = useShape(),
    tell = useNote(),
    says = (why: string | undefined) => why && tell({ words: why })
  return async (file: MadeFile) => {
    const came = await openFile(file)
    if (typeof came === 'string') says(saysOpens(came))
    else
      say(
        <WhichFile
          its={whichOf(
            came.among,
            saysWhichFile(file.name, true),
            (one) => void found.isAt(file.id, one).then((then) => says(saysOpens(then))),
          )}
          done={() => say(null)}
        />,
      )
  }
}
