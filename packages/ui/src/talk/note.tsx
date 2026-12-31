// One line when something isn't right, with one thing to press. It stands right under the words, where they look anyway.
import type { Talk } from '@kakite/core/talk/talk'
import type { Trouble } from './trouble.ts'

/** Pressing the line itself has it signed. The same stands in words under More. */
export const Note = ({ talk, it: { says, acts = [], isSigned } }: { talk: Talk; it: Trouble }) => (
  <div className="talk-note" role="status">
    {isSigned && typeof says === 'string' ? (
      <button type="button" className="talk-note-says" onClick={() => talk.tells(says)}>
        {says}
      </button>
    ) : (
      <span className="talk-note-says">{says}</span>
    )}
    {acts.length > 0 && (
      <span className="talk-note-acts">
        {acts.map(([name, does]) => (
          <button key={name} type="button" onClick={does}>
            {name}
          </button>
        ))}
      </span>
    )}
  </div>
)
