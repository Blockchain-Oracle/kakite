'use client'

import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import { sendingWords } from '@app/core/i18n/sending'
import { Button, TextButton } from '../components/button'
import { Sheet } from '../components/sheet'
import { useDevice } from '../frame/device'
import { JobBar } from '../frame/job-bar'
import type { useOutgoing } from '../hooks/use-outgoing'
import { canSend } from '../hooks/use-saver'
import { KEY } from '../signing/controls'
import { DeskLayout } from '../signing/desk-layout'
import { createPlayer } from '../videos/player'
import { SendPicture, SendWords } from './send-parts'

type SendScreenProps = { sending: ReturnType<typeof useOutgoing>; language: Language; onBack: () => void; /** It left, one way or another. */ onSent: () => void }

/** The sentence they've just signed, as a video with its words under it. */
export function SendScreen({ sending: { now, outgoing }, language, onBack, onSent }: SendScreenProps) {
  const words = sendingWords(language)
  const { saveFile } = useDevice()
  const [player] = useState(createPlayer)
  const [saved, setSaved] = useState<File>()
  const { made } = now
  const mayShare = made !== undefined && canSend(made)
  const save = async () => {
    if (!made || !(await saveFile(made))) return
    setSaved(made)
    onSent()
  }
  const send = () => made && void navigator.share({ files: [made] }).then(onSent, () => {}) // They closed the sheet.
  return (
    <DeskLayout
      isFixed
      picture={<SendPicture now={now} player={player} language={language} />}
      bar={
        <JobBar at="sign">
          <Button look="primary" onClick={mayShare ? send : () => void save()} disabled={!made} className={KEY}>
            {mayShare ? words.sendIt : made && saved === made ? words.saved : words.save}
          </Button>
        </JobBar>
      }
      extras={
        <>
          {mayShare && <TextButton onClick={() => void save()}>{made && saved === made ? words.saved : words.save}</TextButton>}
          <TextButton onClick={onBack}>{words.back}</TextButton>
          <output className="sr-only">{made && saved === made && words.saved}</output>
        </>
      }
      paper={
        <Sheet className="video-sheet" name={words.title}>
          <h1 className="text-title font-semibold text-balance">{words.title}</h1>
          <SendWords now={now} player={player} language={language} onChange={outgoing.change} onWords={outgoing.withWords} onAgain={outgoing.again} />
        </Sheet>
      }
    />
  )
}
