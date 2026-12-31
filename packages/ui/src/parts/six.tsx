import { typeHere } from './focus.ts'

export const NUMBERS = 6

/** The six numbers from an email. One real field under six drawn boxes: pasting, the phone's own "code from Mail" and screen readers all just work. */
export const Six = ({ code, set, waits }: { code: string; set: (code: string) => void; waits: boolean }) => (
  <div className="boxes">
    {Array.from({ length: NUMBERS }, (_, i) => (
      <span key={i} aria-hidden className={i === Math.min(code.length, NUMBERS - 1) ? 'next' : undefined}>
        {code[i]}
      </span>
    ))}
    <input
      aria-label="The six numbers"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={NUMBERS * 2}
      value={code}
      readOnly={waits}
      ref={typeHere}
      onChange={(typed) => set(typed.target.value.replace(/\D/g, '').slice(0, NUMBERS))}
    />
  </div>
)
