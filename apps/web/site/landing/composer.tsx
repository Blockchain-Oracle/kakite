import { ArrowUp, Mic, Paperclip, Plus, Reply, SendHorizontal, Smile } from 'lucide-react'
import type { ReactNode } from 'react'
import { APPS, type AppId, appIcon } from './films'
import type { LandingWords } from './words'

type ComposerProps = { app: AppId; words: LandingWords['hero']; children: ReactNode }

const Face = ({ letter, tint, square = false }: { letter: string; tint: string; square?: boolean }) => (
  <span aria-hidden style={{ backgroundColor: tint }} className={`grid size-9 shrink-0 place-items-center font-semibold text-white ${square ? 'rounded-lg' : 'rounded-full'}`}>
    {letter}
  </span>
)

const Title = ({ app, children }: { app: AppId; children: ReactNode }) => (
  <div className="flex h-12 items-center gap-2.5 px-5 text-small">
    <img src={appIcon(app)} alt="" width={22} height={22} className="size-5.5 object-contain" />
    <strong className="font-bold">{APPS[app].name}</strong>
    <span className="truncate border-l border-line pl-2.5 text-ink-quiet">{children}</span>
  </div>
)

function Gmail({ words, children }: Omit<ComposerProps, 'app'>) {
  return (
    <>
      <Title app="gmail">Workshop tomorrow</Title>
      <div className="flex gap-3 px-5 pt-1">
        <Face letter="S" tint="#8b3a62" />
        <p className="text-small leading-snug" lang="en">
          <strong className="block font-semibold">Sam Rivera</strong>
          Are you free tomorrow to go over the plan?
        </p>
      </div>
      <div className="mx-4 mt-auto mb-4 rounded-card border border-line px-4 pt-2.5 pb-3">
        <p className="flex items-center gap-1.5 text-small text-ink-quiet">
          <Reply aria-hidden className="size-4" /> {words.reply} Sam
        </p>
        {children}
      </div>
    </>
  )
}

function WhatsApp({ children }: Omit<ComposerProps, 'app'>) {
  return (
    <>
      <Title app="whatsapp">Family</Title>
      <div className="flex min-h-0 flex-1 flex-col rounded-b-3xl bg-[#efe7dd] px-4 pt-4 pb-4">
        <p lang="en" className="w-fit max-w-4/5 rounded-2xl rounded-tl-sm bg-white px-3.5 py-2 text-small leading-snug shadow-[0_1px_1px_rgb(0_0_0/0.08)]">
          <strong className="block font-semibold text-[#0b7a5c]">Mom</strong>
          Are you all coming over this weekend?
        </p>
        <div className="mt-auto flex items-end gap-2">
          <div className="flex min-w-0 flex-1 items-start gap-2.5 rounded-3xl bg-white px-4 py-3">
            <Smile aria-hidden className="mt-1 size-5 shrink-0 text-ink-quiet" />
            <div className="min-w-0 flex-1">{children}</div>
          </div>
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-[#12a463] text-white">
            <SendHorizontal className="size-5" />
          </span>
        </div>
      </div>
    </>
  )
}

function Slack({ children }: Omit<ComposerProps, 'app'>) {
  return (
    <>
      <Title app="slack"># design</Title>
      <div className="flex gap-3 px-5 pt-1">
        <Face letter="P" tint="#5b3a8c" square />
        <p className="text-small leading-snug" lang="en">
          <strong className="font-semibold">Priya</strong> <span className="text-ink-quiet">9:58</span>
          <span className="block">Starting the review in two minutes.</span>
        </p>
      </div>
      <div className="mx-4 mt-auto mb-4 rounded-xl border border-field/60 px-4 pt-3 pb-2.5">
        {children}
        <div aria-hidden className="mt-1.5 flex items-center gap-3 text-ink-quiet">
          <Plus className="size-4.5" />
          <Smile className="size-4.5" />
          <span className="ml-auto grid h-7 w-9 place-items-center rounded-md bg-[#007a5a] text-white">
            <SendHorizontal className="size-3.5" />
          </span>
        </div>
      </div>
    </>
  )
}

function ChatGPT({ words, children }: Omit<ComposerProps, 'app'>) {
  return (
    <>
      <Title app="chatgpt">{words.ask}</Title>
      <div className="mx-4 my-auto rounded-3xl border border-line px-5 pt-4 pb-3 shadow-[0_6px_18px_rgb(40_20_30/0.06)]">
        {children}
        <div aria-hidden className="mt-3 flex items-center gap-3 text-ink-quiet">
          <Paperclip className="size-4.5" />
          <Mic className="ml-auto size-4.5" />
          <span className="grid size-8 place-items-center rounded-full bg-ink text-white">
            <ArrowUp className="size-4.5" />
          </span>
        </div>
      </div>
    </>
  )
}

const SKINS = { gmail: Gmail, whatsapp: WhatsApp, slack: Slack, chatgpt: ChatGPT }

/** The reply box of the app you're in. Its send button is the app's own, and Kakite never presses it. */
export function Composer({ app, ...rest }: ComposerProps) {
  const Skin = SKINS[app]
  return <Skin {...rest} />
}
