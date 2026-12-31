// The first minute shows where Kakite is on a Mac: the page points up there, and it's learned as soon as they've clicked it open.
import { newStore } from '@kakite/core/store'

export type Lesson = 'point' | 'learned' | undefined
export const newLesson = () => newStore<Lesson>(undefined)
