import { APP_MARKS, type AppName } from '../marks/apps'

export function AppMark({ app, className = 'size-6' }: { app: AppName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={`shrink-0 ${className}`}>
      <path d={APP_MARKS[app].path} />
    </svg>
  )
}

export const appName = (app: AppName) => APP_MARKS[app].name
