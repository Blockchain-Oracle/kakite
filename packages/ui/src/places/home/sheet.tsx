import { isWorking } from '@kakite/core/kept/job'
import { Hand, ArrowUp, FileImage, PictureInPicture2, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDesk, useDeskDraft } from '../../frame/desk.tsx'
import { canGiveWindow, PictureFile } from '../../frame/seen.tsx'
import { useInFront, useShape } from '../../frame/shape-context.ts'
import { usePicture } from '../../frame/showing.tsx'
import { useKeySays } from '../../use/key-says.ts'
import { useThings } from '../../use/things.ts'
import { useSignerRoom } from '../../use/signer-places.ts'
import { SignLabel, useContinueSigning } from './continue-signing.tsx'

export function Sheet() {
  const { value, take } = useDeskDraft()
  const { clear, paper, onPaper, continuingDraft } = useDesk()
  // What they asked for lies here, so they go on about it until they close it, also after a long pause. A letter says itself what can be said to it.
  const { jobOf } = useThings(),
    lies = onPaper?.id === undefined ? undefined : jobOf(onPaper.id)
  // While it's still at it, the next thing they say may be something else, so it gets a paper of its own and both go on.
  useInFront(lies && !isWorking(lies) ? { talks: true, said: () => undefined } : undefined)
  const { keep } = useShape()
  const { giveWindow, giveFile, isLooking } = usePicture()
  const file = useRef<HTMLInputElement>(null)
  const [show, open] = useState(false)
  const picker = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const writing = useContinueSigning(online && !show && !isLooking)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  useEffect(() => {
    if (!show) return
    const out = (event: Event) => {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) open(false)
    }
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      event.preventDefault()
      open(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', out)
    document.addEventListener('focusin', out)
    // Dismiss the attachment choices before Escape reaches the answer.
    document.addEventListener('keydown', close, true)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('focusin', out)
      document.removeEventListener('keydown', close, true)
    }
  }, [show])
  const submit = () => {
    const words = value.trim()
    if (!words || continuingDraft) return
    writing.stop()
    if (!onPaper) clear()
    const recover = take()
    void keep(words, { typed: true, recover }).catch(recover)
  }
  const canShare = canGiveWindow(),
    key = useKeySays()
  const attach = canShare ? 'Add a file or a tab' : 'Add a picture'
  const prompt = onPaper ? (onPaper.hint ?? 'Sign or type more') : 'Sign or type anything'
  // While somebody signs it to them, Stop stands in this place.
  const signer = useSignerRoom()
  const sign = online && (
    <button
      ref={writing.button}
      type="button"
      className="primary"
      disabled={continuingDraft}
      onPointerDown={(e) => {
        if (writing.hint) e.preventDefault()
      }}
      onClick={writing.begin}
      onBlur={writing.stop}
    >
      <Hand size={20} aria-hidden />
      <SignLabel hint={writing.hint} />
    </button>
  )
  return (
    <section className="writing-sheet" aria-label="Ask Kakite">
      <div ref={signer.stage} className="signer-stage" />
      <div ref={paper.answer} className="paper-answer" role="status" />
      <form
        className="sheet-compose"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {onPaper && <div ref={paper.starts} className="sheet-starts" />}
        {onPaper && <span ref={signer.acts} className="signer-acts" />}
        {onPaper && sign}
        <textarea
          className="sheet-input"
          aria-label={prompt}
          rows={onPaper ? 1 : 2}
          placeholder={online ? prompt : 'No internet. Type it, and I’ll keep it.'}
          ref={writing.input}
          value={value}
          readOnly={continuingDraft}
          onChange={writing.write}
          onCompositionStart={writing.stop}
          onBlur={(e) => {
            if (e.relatedTarget !== writing.button.current) writing.stop()
          }}
          onKeyDown={(e) => {
            if (!continuingDraft && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
        />
        <div className="sheet-actions">
          {!onPaper && <span ref={signer.acts} className="signer-acts" />}
          {!onPaper && sign}
          {!onPaper && (
            <div ref={picker} className="pick-source">
              <button
                ref={trigger}
                type="button"
                aria-expanded={show}
                aria-label={attach}
                title={attach}
                disabled={isLooking || continuingDraft}
                onClick={() => (canShare ? open(!show) : file.current?.click())}
              >
                <Plus size={21} aria-hidden />
                <span>{attach}</span>
              </button>
              {show && (
                <div className="source-list">
                  <button
                    type="button"
                    onClick={() => {
                      open(false)
                      file.current?.click()
                    }}
                  >
                    <FileImage size={19} aria-hidden />A picture
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      open(false)
                      void giveWindow()
                    }}
                  >
                    <PictureInPicture2 size={19} aria-hidden />A snapshot of a tab or window
                  </button>
                </div>
              )}
              <PictureFile file={file} giveFile={giveFile} />
            </div>
          )}
          {!onPaper && !value.trim() && key && <kbd>{key}, in any app</kbd>}
          {value.trim() && (
            <button className="primary sheet-send" aria-label="Ask Kakite" disabled={continuingDraft}>
              <ArrowUp size={20} aria-hidden />
            </button>
          )}
          {onPaper && <div ref={paper.ends} className="sheet-ends" />}
        </div>
      </form>
      {onPaper && <div ref={paper.rows} className="sheet-rows" />}
    </section>
  )
}
