export const STORAGE_KEYS = {
  data: 'kanban:data:v1',
  activity: 'kanban:activity:v1',
  ui: 'kanban:ui:v1',
  theme: 'kanban:theme',
  network: 'kanban:network:v1',
  draft: (issueId: string) => `kanban:draft:${issueId}`,
  identity: 'kanban:tab-identity',
} as const

export function readJSON(key: string, storage: Storage = localStorage): unknown {
  try {
    const raw = storage.getItem(key)
    return raw === null ? null : (JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

export function writeJSON(key: string, value: unknown, storage: Storage = localStorage): void {
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.warn(`[storage] failed to persist ${key}`, error)
  }
}

export function removeKey(key: string, storage: Storage = localStorage): void {
  try {
    storage.removeItem(key)
  } catch {
    /* storage unavailable */
  }
}
