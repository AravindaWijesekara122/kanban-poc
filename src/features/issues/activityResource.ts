import { activityDb } from '../../shared/api/activityDb'
import { api } from '../../shared/api/mockApi'
import type { ActivityItem, Issue } from '../../shared/types'
import { realtimeStore } from '../collaboration/realtimeStore'

type TrackedPromise<T> = Promise<T> & { status?: 'fulfilled'; value?: T }

/** A promise React's `use()` can read synchronously (no suspension) because it is pre-marked fulfilled. */
function fulfilled<T>(value: T): Promise<T> {
  const promise: TrackedPromise<T> = Promise.resolve(value)
  promise.status = 'fulfilled'
  promise.value = value
  return promise
}

const cache = new Map<string, Promise<ActivityItem[]>>()
const versions = new Map<string, number>()
const listeners = new Set<() => void>()

function bump(issueId: string) {
  versions.set(issueId, (versions.get(issueId) ?? 0) + 1)
  listeners.forEach((l) => l())
}

function primeFromDb(issueId: string) {
  if (!cache.has(issueId)) return
  const items = activityDb.readExisting(issueId)
  if (!items) return
  cache.set(issueId, fulfilled(structuredClone(items)))
  bump(issueId)
}

/**
 * Promise cache for issue activity, read with `use()` inside Suspense.
 * - First read creates (and caches) the fetch promise → Suspense shows the skeleton.
 * - Local writes and remote notifications swap in an already-fulfilled promise, so the
 *   feed updates in place without flashing the fallback again.
 */
export const activityResource = {
  /**
   * `_version` is unused at runtime but must be passed by components: it makes the call's inputs
   * change when the cache is swapped, so compiler memoization never hands back a stale promise.
   */
  read(issue: Issue, _version: number): Promise<ActivityItem[]> {
    let promise = cache.get(issue.id)
    if (!promise) {
      promise = api.fetchActivity(issue)
      cache.set(issue.id, promise)
    }
    return promise
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  version: (issueId: string) => versions.get(issueId) ?? 0,
  /** Drop a cached (possibly rejected) promise so the next read refetches — used by Retry. */
  invalidate(issueId: string) {
    cache.delete(issueId)
    bump(issueId)
  },
  refreshLocal: (issueId: string) => primeFromDb(issueId),
  refreshRemote(issueId: string) {
    activityDb.reload()
    primeFromDb(issueId)
  },
}

realtimeStore.onActivity((issueId) => activityResource.refreshRemote(issueId))
