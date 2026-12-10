import { z } from 'zod'
import { seedActivity } from '../data/seedData'
import { readJSON, removeKey, STORAGE_KEYS, writeJSON } from '../lib/storage'
import type { ActivityItem, Issue } from '../types'
import { activityItemSchema } from '../types/schemas'

type ActivityTable = Record<string, ActivityItem[]>

const tableSchema = z.record(z.string(), z.array(activityItemSchema))

let table: ActivityTable | null = null

function load(): ActivityTable {
  if (table) return table
  const parsed = tableSchema.safeParse(readJSON(STORAGE_KEYS.activity))
  table = parsed.success ? parsed.data : {}
  return table
}

function persist() {
  if (table) writeJSON(STORAGE_KEYS.activity, table)
}

/** "Server-side" comment & activity storage. Seeded lazily per issue on first read. */
export const activityDb = {
  read(issue: Issue): ActivityItem[] {
    const t = load()
    if (!t[issue.id]) {
      t[issue.id] = seedActivity(issue)
      persist()
    }
    return t[issue.id]
  },
  readExisting(issueId: string): ActivityItem[] | null {
    return load()[issueId] ?? null
  },
  append(issue: Issue, items: ActivityItem[]) {
    const t = load()
    const existing = t[issue.id] ?? (items[0]?.kind === 'created' ? [] : seedActivity(issue))
    t[issue.id] = [...existing, ...items]
    persist()
  },
  /** Another tab wrote to storage — drop the in-memory copy so the next read is fresh. */
  reload() {
    table = null
  },
  clear() {
    table = {}
    removeKey(STORAGE_KEYS.activity)
  },
}
