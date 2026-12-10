import { z } from 'zod'
import { readJSON, STORAGE_KEYS, writeJSON } from '../lib/storage'

export const LATENCY_OPTIONS = [0, 600, 2500] as const
export const FAILURE_OPTIONS = [0, 0.25, 0.8, 1] as const

export type Latency = (typeof LATENCY_OPTIONS)[number]
export type FailureRate = (typeof FAILURE_OPTIONS)[number]

export interface NetworkConfig {
  latency: Latency
  failureRate: FailureRate
  /** Simulated offline mode (independent of the real `navigator.onLine`). */
  offline: boolean
}

const persistedSchema = z.object({
  latency: z.union([z.literal(0), z.literal(600), z.literal(2500)]),
  failureRate: z.union([z.literal(0), z.literal(0.25), z.literal(0.8), z.literal(1)]),
})

function load(): NetworkConfig {
  const parsed = persistedSchema.safeParse(readJSON(STORAGE_KEYS.network, sessionStorage))
  return parsed.success ? { ...parsed.data, offline: false } : { latency: 600, failureRate: 0, offline: false }
}

let config: NetworkConfig = load()
const listeners = new Set<() => void>()

/** Per-tab chaos settings. Shaped as an external store so it works with `useSyncExternalStore`. */
export const networkConfig = {
  get: (): NetworkConfig => config,
  set(partial: Partial<NetworkConfig>) {
    config = { ...config, ...partial }
    writeJSON(STORAGE_KEYS.network, { latency: config.latency, failureRate: config.failureRate }, sessionStorage)
    listeners.forEach((l) => l())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export function isOnline(): boolean {
  return !config.offline && (typeof navigator === 'undefined' || navigator.onLine)
}
