import type { ReactNode } from 'react'
import type { AppName } from '../marks/apps'
import { AppMark, appName } from './app-mark'

type MessageCardProps = { app: AppName; children: ReactNode; action?: string; className?: string }

/** The card that holds what was signed, on its way into an app. */
export function MessageCard({ app, children, action, className = '' }: MessageCardProps) {
  return (
    <div className={`rounded-panel bg-cream p-4 text-black shadow-float ${className}`}>
      <p className="flex items-center gap-2 text-small font-semibold">
        <AppMark app={app} className="size-4" />
        {appName(app)}
      </p>
      <div className="mt-3 text-[1.0625rem] leading-snug font-medium">{children}</div>
      {action && (
        <p className="mt-4 flex justify-end">
          <span className="rounded-button border-2 border-black bg-primary px-3 py-1.5 text-small font-semibold">{action}</span>
        </p>
      )}
    </div>
  )
}
