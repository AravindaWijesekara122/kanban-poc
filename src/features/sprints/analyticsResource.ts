import type { AnalyticsInput, SprintAnalytics } from '../../shared/api/analytics'
import { api } from '../../shared/api/mockApi'
import { hashString } from '../../shared/lib/rng'

const cache = new Map<string, Promise<SprintAnalytics>>()

function keyFor({ sprint, issues, today }: AnalyticsInput): string {
  const signature = issues.map((i) => `${i.id}:${i.status}:${i.storyPoints}:${i.updatedAt}`).join('|')
  return `${sprint.id}|${today}|${hashString(signature)}`
}

/** Cached promises for `use()`: the same inputs always return the same promise instance. */
export const analyticsResource = {
  read(input: AnalyticsInput): Promise<SprintAnalytics> {
    const key = keyFor(input)
    let promise = cache.get(key)
    if (!promise) {
      promise = api.fetchSprintAnalytics(input)
      cache.set(key, promise)
    }
    return promise
  },
  invalidate(sprintId: string) {
    for (const key of cache.keys()) if (key.startsWith(`${sprintId}|`)) cache.delete(key)
  },
}
