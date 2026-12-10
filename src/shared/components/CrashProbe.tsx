import { useSyncExternalStore } from 'react'
import { crashStore, type CrashZone } from '../lib/crash'

export function CrashProbe({ zone }: { zone: CrashZone }) {
  const crashed = useSyncExternalStore(crashStore.subscribe, crashStore.getSnapshot)
  if (crashed.has(zone)) throw new Error(`Simulated render crash in the ${zone} (triggered from the Chaos Simulator)`)
  return null
}
