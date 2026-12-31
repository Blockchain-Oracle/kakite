// The languages I write in. The first is the usual one, and the others are one press away on what you signed.
import { Combobox } from '@base-ui/react/combobox'
import { asFault } from '@kakite/core/faults'
import {
  baseOf,
  isChecked,
  itsOwnName,
  languageName,
  LANGUAGES,
  MOST_LANGUAGES,
  type Named,
  SPOKEN_MOST,
} from '@kakite/core/languages'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { setWays, useWays } from '../data/me.ts'
import { useNote } from '../frame/note.tsx'
import { Button } from '../parts/button.tsx'
import { Setting } from '../parts/switch.tsx'
import { Window } from '../parts/window.tsx'

export function LanguagesPart() {
  const client = useQueryClient(),
    note = useNote()
  const { languages } = useWays()
  const [adding, setAdding] = useState(false)
  const change = (to: string[], says?: string) =>
    void setWays(client, { languages: to }).then(
      () => says && note({ words: says, undo: () => change(languages) }),
      (error) => note({ words: asFault(error).says }),
    )
  const isFull = languages.length >= MOST_LANGUAGES
  return (
    <>
      <Setting name="You sign" why="I can only read American signing so far. In any other, type.">
        <b>American</b>
      </Setting>
      <h2 className="part">I write in</h2>
      <div className="list" role="radiogroup" aria-label="I write in">
        {languages.map((one, at) => {
          const name = languageName(one),
            own = itsOwnName(one)
          return (
            <div className="item bare" key={one}>
              <button
                type="button"
                role="radio"
                aria-checked={at === 0}
                className="wide"
                onClick={() =>
                  at > 0 && change([one, ...languages.filter((other) => other !== one)], `I write in ${name} now`)
                }
              >
                <span>
                  <b>{name}</b>
                  {own !== name && <small lang={one}>{own}</small>}
                </span>
                {at === 0 && <Check size={21} aria-hidden />}
              </button>
              {languages.length > 1 && (
                <button
                  type="button"
                  className="away"
                  aria-label={`Take ${name} away`}
                  onClick={() =>
                    change(
                      languages.filter((other) => other !== one),
                      `${name} is gone`,
                    )
                  }
                >
                  <X size={20} aria-hidden />
                </button>
              )}
            </div>
          )
        })}
      </div>
      {languages.length > 1 && (
        <p className="tip">
          The ticked one is what I write when you don’t say. The others are a button under your words.
        </p>
      )}
      {languages.some((one) => !isChecked(one)) && (
        <p className="tip">
          Only my English has been checked by people. In any other language, the English stays under it.
        </p>
      )}
      <p className="gap foot">
        <Button look="plain" disabled={isFull} onClick={() => setAdding(true)}>
          <Plus size={19} aria-hidden />
          Add a language
        </Button>
      </p>
      <p className="tip">
        {isFull ? `That’s ${MOST_LANGUAGES}, the most I keep here. ` : ''}You can also sign “in Spanish”, or any other,
        any time.
      </p>
      <Window title="Add a language" open={adding} close={() => setAdding(false)}>
        <Pick
          has={languages}
          pick={(one) => {
            setAdding(false)
            change([...languages, one], `${languageName(one)} is a button now`)
          }}
        />
      </Window>
    </>
  )
}

const FOUND_AT_ONCE = 50
/** Without its accents, so "yoruba" finds Yorùbá. */
const plain = (words: string) => words.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase().trim()
const LOOKED: (Named & { by: string[] })[] = LANGUAGES.map((one) => ({ ...one, by: [plain(one.name), plain(one.own)] }))
const byName = LOOKED.toSorted((a, b) => a.name.localeCompare(b.name))

/** Before you type, what it nearly always is: yours, what this computer or phone is set to, and those most people speak. Then the ones with two letters, which most people look for. What starts with your letters comes before what only has them inside. */
function find(typed: string, has: string[], theirs: string[]) {
  const all = byName.filter(({ language }) => !has.some((one) => baseOf(one) === language)),
    looked = plain(typed)
  if (!looked) {
    const near = [...new Set([...theirs, ...navigator.languages, ...SPOKEN_MOST].map(baseOf))]
    return [
      ...near.flatMap((one) => all.find(({ language }) => language === one) ?? []),
      ...all.filter(({ language }) => language.length === 2 && !near.includes(language)),
    ]
  }
  const starts = all.filter(({ by }) => by.some((one) => one.startsWith(looked)))
  return [
    ...starts,
    ...all.filter((one) => !starts.includes(one) && one.by.some((name) => name.includes(looked))),
  ].slice(0, FOUND_AT_ONCE)
}

export function Pick({ has, pick }: { has: string[]; pick: (language: string) => void }) {
  const { languages } = useWays(),
    [typed, setTyped] = useState(''),
    found = find(typed, has, languages)
  return (
    <Combobox.Root
      inline
      open
      items={found}
      filteredItems={found}
      filter={null}
      autoHighlight
      inputValue={typed}
      onInputValueChange={(now, { reason }) => {
        if (reason !== 'item-press') setTyped(now)
      }}
      itemToStringLabel={({ name }: Named) => name}
      onValueChange={(one: Named | null) => {
        if (one) pick(one.language)
      }}
    >
      <div className="field">
        <Combobox.Input
          aria-label="Find a language"
          placeholder="Find a language"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      <Combobox.Empty className="none">
        {!found.length && 'I don’t know that one. Try another spelling.'}
      </Combobox.Empty>
      <Combobox.List className="picks">
        {(one: Named) => (
          <Combobox.Item key={one.language} value={one} className="pick">
            <b>{one.name}</b>
            {one.own !== one.name && <span lang={one.language}>{one.own}</span>}
          </Combobox.Item>
        )}
      </Combobox.List>
    </Combobox.Root>
  )
}
