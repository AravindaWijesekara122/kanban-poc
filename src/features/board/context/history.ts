import type { BoardData, EntityPatch } from '../../../shared/types'

type Collections = Required<EntityPatch>
type CollectionKey = keyof Collections

const COLLECTIONS: CollectionKey[] = ['boards', 'columns', 'issues', 'sprints', 'presets']

function diffRecord<T>(before: Record<string, T>, after: Record<string, T>): Record<string, T | null> | undefined {
  if (before === after) return undefined
  const out: Record<string, T | null> = {}
  let changed = false
  for (const id in after) {
    if (before[id] !== after[id]) {
      out[id] = after[id]
      changed = true
    }
  }
  for (const id in before) {
    if (!(id in after)) {
      out[id] = null
      changed = true
    }
  }
  return changed ? out : undefined
}

function patchRecord<T>(record: Record<string, T>, patch: Record<string, T | null> | undefined): Record<string, T> {
  if (!patch) return record
  const next = { ...record }
  for (const [id, value] of Object.entries(patch)) {
    if (value === null) delete next[id]
    else next[id] = value
  }
  return next
}

/**
 * Entity-level patch that turns `before` into `after`. Because every reducer update is
 * immutable, reference comparison is enough and diffing hundreds of issues costs microseconds.
 */
export function diffData(before: BoardData, after: BoardData): EntityPatch {
  const patch: EntityPatch = {}
  const boards = diffRecord(before.boards, after.boards)
  const columns = diffRecord(before.columns, after.columns)
  const issues = diffRecord(before.issues, after.issues)
  const sprints = diffRecord(before.sprints, after.sprints)
  const presets = diffRecord(before.presets, after.presets)
  if (boards) patch.boards = boards
  if (columns) patch.columns = columns
  if (issues) patch.issues = issues
  if (sprints) patch.sprints = sprints
  if (presets) patch.presets = presets
  return patch
}

export function applyPatch(data: BoardData, patch: EntityPatch): BoardData {
  if (isEmptyPatch(patch)) return data
  return {
    ...data,
    boards: patchRecord(data.boards, patch.boards),
    columns: patchRecord(data.columns, patch.columns),
    issues: patchRecord(data.issues, patch.issues),
    sprints: patchRecord(data.sprints, patch.sprints),
    presets: patchRecord(data.presets, patch.presets),
  }
}

export function isEmptyPatch(patch: EntityPatch): boolean {
  return COLLECTIONS.every((key) => !patch[key] || Object.keys(patch[key]).length === 0)
}
