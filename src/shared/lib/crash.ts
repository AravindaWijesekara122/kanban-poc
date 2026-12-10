export type CrashZone = 'sidebar' | 'board' | 'drawer'

let crashed: ReadonlySet<CrashZone> = new Set()
const listeners = new Set<() => void>()

/** Chaos-testing switchboard: flagged zones throw during render to exercise Error Boundaries. */
export const crashStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot: () => crashed,
  crash(zone: CrashZone) {
    crashed = new Set(crashed).add(zone)
    listeners.forEach((l) => l())
  },
  reset(zone: CrashZone) {
    if (!crashed.has(zone)) return
    const next = new Set(crashed)
    next.delete(zone)
    crashed = next
    listeners.forEach((l) => l())
  },
}
