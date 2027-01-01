import { IsRestoringProvider, QueryClientProvider } from '@tanstack/react-query'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { useWhatCameEarly } from './early.ts'
import { newEngine, type Engine } from '../engine/engine.ts'
import { forgetAll } from '../engine/leaving.ts'
import { sensesPage } from '../engine/senses/page.ts'
import { useStore } from './store.ts'

const Here = createContext<Engine | undefined>(undefined)

/** The engine for everything below. A page that has none yet makes it, and a window that was opened by a page with one gets that one. */
export function EngineProvider({ engine, children }: { engine?: Engine; children: ReactNode }) {
  return engine ? <Shows engine={engine}>{children}</Shows> : <Makes>{children}</Makes>
}
function Makes({ children }: { children: ReactNode }) {
  const [engine] = useState(newEngine)
  useEffect(() => {
    const ends = engine.begin(),
      noSenses = sensesPage(engine, document)
    return () => {
      noSenses()
      ends()
    }
  }, [engine])
  return <Shows engine={engine}>{children}</Shows>
}
function Shows({ engine, children }: { engine: Engine; children: ReactNode }) {
  const isReady = useStore(engine.isReady)
  useWhatCameEarly()
  useEffect(() => engine.me.whenLeft(forgetAll), [engine])
  return (
    <Here value={engine}>
      <QueryClientProvider client={engine.asks}>
        <IsRestoringProvider value={!isReady}>{children}</IsRestoringProvider>
      </QueryClientProvider>
    </Here>
  )
}
/** For what happens on a press. While drawing, read it through the hooks beside this file. */
export function useEngine() {
  const engine = use(Here)
  if (!engine) throw new Error('No EngineProvider above this')
  return engine
}
