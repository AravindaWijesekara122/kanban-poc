import { useSyncExternalStore } from 'react'
import { realtimeStore, type RealtimeSnapshot, type SelfIdentity } from './realtimeStore'

export function useRealtime(): RealtimeSnapshot {
  return useSyncExternalStore(realtimeStore.subscribe, realtimeStore.getSnapshot, realtimeStore.getSnapshot)
}

/** Subscribe to a slice. The selector must return a primitive or a reference stored in the snapshot. */
export function useRealtimeSelector<T>(selector: (snapshot: RealtimeSnapshot) => T): T {
  return useSyncExternalStore(
    realtimeStore.subscribe,
    () => selector(realtimeStore.getSnapshot()),
    () => selector(realtimeStore.getSnapshot()),
  )
}

export const useSelf = (): SelfIdentity => useRealtimeSelector((s) => s.self)
