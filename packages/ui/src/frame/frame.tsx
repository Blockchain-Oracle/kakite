'use client'

import { type ComponentType, createContext, type ReactNode, use } from 'react'
import type { Job } from '@app/core/constants/jobs'

export type Place = { id: Job; name: string; short: string; href: string }
type LinkProps = { href: string; className?: string; children: ReactNode; 'aria-label'?: string; inert?: boolean }

type FrameNow = {
  /** The jobs that work, in the order they're always shown. */
  places: Place[]
  /** How this app moves between its pages. */
  LinkTo: ComponentType<LinkProps>
}

const Frame = createContext<FrameNow>({ places: [], LinkTo: ({ children, ...rest }) => <a {...rest}>{children}</a> })

export const FrameProvider = ({ children, ...now }: FrameNow & { children: ReactNode }) => <Frame value={now}>{children}</Frame>
export const useFrame = () => use(Frame)
