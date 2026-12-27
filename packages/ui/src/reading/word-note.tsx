import { X } from 'lucide-react'
import type { Language } from '@app/core/i18n'
import type { ReadingWords } from '@app/core/i18n/reading'
import type { ReaderView } from '../hooks/use-reader'
import { troubleLine } from './trouble-line'

type WordNoteProps = { word?: ReaderView['word']; language: Language; words: ReadingWords; onClose: () => void; /** Where it stands. */ className: string }

/** What the word they pressed means there. She signs it, and it stays until she goes on with the letter. */
export function WordNote({ word, language, words, onClose, className }: WordNoteProps) {
  if (!word) return null
  const { text, meaning, trouble } = word
  return (
    <aside data-note="" className={`flex animate-arrive items-start gap-3 rounded-card bg-reader py-2 pr-1.5 pl-4 motion-reduce:animate-none ${className}`}>
      <div className="min-w-0 grow py-1.5" role="status">
        <p lang="en" className="text-reading font-semibold">
          {text}
        </p>
        {meaning ? (
          <p lang="en" className="text-reading text-pretty">
            {meaning}
          </p>
        ) : (
          <p className={`text-body text-pretty ${trouble ? '' : 'animate-pulse motion-reduce:animate-none'}`}>{trouble ? troubleLine(trouble, language, words) : words.asksWord}</p>
        )}
      </div>
      <button type="button" onClick={onClose} aria-label={words.closeWord} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-white/60">
        <X aria-hidden className="size-5" />
      </button>
    </aside>
  )
}
