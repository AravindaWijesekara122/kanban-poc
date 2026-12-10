import { useSyncExternalStore } from 'react'
import { toISODate } from '../lib/dates'

/**
 * A tiny ticking external store. Reading time through a store (instead of calling
 * `Date.now()` during render) keeps components pure and re-renders them on a schedule.
 */
let now = Date.now()
let today = toISODate(new Date(now))
const listeners = new Set<() => void>()
let timer: number | undefined

function subscribe(listener: () => void) {
  listeners.add(listener)
  timer ??= window.setInterval(() => {
    now = Date.now()
    today = toISODate(new Date(now))
    listeners.forEach((l) => l())
  }, 30_000)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.clearInterval(timer)
      timer = undefined
    }
  }
}

export const useNow = () => useSyncExternalStore(subscribe, () => now)
export const useToday = () => useSyncExternalStore(subscribe, () => today)
export const getToday = () => toISODate(new Date())
