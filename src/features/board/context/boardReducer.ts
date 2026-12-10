import { createSeedData } from '../../../shared/data/seedData'
import { readJSON, STORAGE_KEYS, writeJSON } from '../../../shared/lib/storage'
import type { BoardData, Column, EntityPatch, FilterPreset, Issue, IssueChanges, Sprint, Subtask } from '../../../shared/types'
import { boardDataSchema } from '../../../shared/types/schemas'
import { applyPatch, diffData, isEmptyPatch } from './history'

/* ------------------------------------------------------------------ */
/* Actions — every timestamp/id is created by the caller so the        */
/* reducer stays pure (StrictMode replays it; other tabs replay it).   */
/* ------------------------------------------------------------------ */

interface Stamp {
  updatedAt: string
  actorId: string
}

export type DataAction =
  | { type: 'CREATE_ISSUE'; issue: Issue }
  | { type: 'BULK_CREATE_ISSUES'; issues: Issue[] }
  | ({ type: 'UPDATE_ISSUE'; issueId: string; changes: IssueChanges } & Stamp)
  | ({ type: 'MOVE_ISSUE'; issueId: string; toStatus: string; toOrder: number } & Stamp)
  | ({ type: 'TOGGLE_SUBTASK'; issueId: string; subtaskId: string } & Stamp)
  | ({ type: 'ADD_SUBTASK'; issueId: string; subtask: Subtask } & Stamp)
  | ({ type: 'DELETE_SUBTASK'; issueId: string; subtaskId: string } & Stamp)
  | ({ type: 'SET_ARCHIVED'; issueId: string; archived: boolean } & Stamp)
  | { type: 'DELETE_ISSUE'; issueId: string }
  | ({ type: 'SET_ISSUES_SPRINT'; issueIds: string[]; sprintId: string | null } & Stamp)
  | { type: 'CREATE_COLUMN'; column: Column }
  | { type: 'UPDATE_COLUMN'; columnId: string; changes: Partial<Pick<Column, 'name' | 'wipLimit'>> }
  | { type: 'MOVE_COLUMN'; columnId: string; direction: -1 | 1 }
  | ({ type: 'DELETE_COLUMN'; columnId: string; fallbackColumnId: string } & Stamp)
  | { type: 'CREATE_SPRINT'; sprint: Sprint }
  | { type: 'START_SPRINT'; sprintId: string }
  | ({ type: 'COMPLETE_SPRINT'; sprintId: string; moveIncompleteTo: string | null; completedAt: string } & Stamp)
  | { type: 'SAVE_PRESET'; preset: FilterPreset }
  | { type: 'DELETE_PRESET'; presetId: string }
  | { type: 'REPLACE_DATA'; data: BoardData }

export type BoardAction =
  | DataAction
  | { type: 'UNDO' }
  | { type: 'REDO' }
  /** A patch that arrived from another tab: applied verbatim, never re-broadcast, never undoable. */
  | { type: 'APPLY_REMOTE_PATCH'; patch: EntityPatch }
  /** A change made by a non-human actor in this tab (the bot): broadcast, but kept out of history. */
  | { type: 'EXTERNAL'; action: DataAction; actorId: string }

export interface HistoryEntry {
  seq: number
  label: string
  undo: EntityPatch
  redo: EntityPatch
}

export interface OutboxEntry {
  seq: number
  patch: EntityPatch
  actorId: string | null
}

export interface BoardState {
  data: BoardData
  past: HistoryEntry[]
  future: HistoryEntry[]
  /** Local changes waiting to be broadcast by the provider's effect. */
  outbox: OutboxEntry[]
  seq: number
}

export const HISTORY_LIMIT = 20
const OUTBOX_LIMIT = 50

const NON_HISTORY: ReadonlySet<DataAction['type']> = new Set([
  'TOGGLE_SUBTASK',
  'SAVE_PRESET',
  'DELETE_PRESET',
  'REPLACE_DATA',
])

/* ------------------------------------------------------------------ */

const issueNumber = (key: string) => Number(key.slice(key.lastIndexOf('-') + 1))

function updateIssue(data: BoardData, issueId: string, fn: (issue: Issue) => Issue): BoardData {
  const issue = data.issues[issueId]
  if (!issue) return data
  return { ...data, issues: { ...data.issues, [issueId]: fn(issue) } }
}

function bumpIssueCounter(data: BoardData, issues: Issue[]): BoardData['boards'] {
  let boards = data.boards
  for (const issue of issues) {
    const board = boards[issue.boardId]
    const next = issueNumber(issue.id) + 1
    if (board && next > board.nextIssueNumber) boards = { ...boards, [board.id]: { ...board, nextIssueNumber: next } }
  }
  return boards
}

function stamp(issue: Issue, s: Stamp): Issue {
  return { ...issue, updatedAt: s.updatedAt, updatedBy: s.actorId }
}

export function dataReducer(data: BoardData, action: DataAction): BoardData {
  switch (action.type) {
    case 'CREATE_ISSUE':
      return {
        ...data,
        issues: { ...data.issues, [action.issue.id]: action.issue },
        boards: bumpIssueCounter(data, [action.issue]),
      }

    case 'BULK_CREATE_ISSUES': {
      if (action.issues.length === 0) return data
      const issues = { ...data.issues }
      for (const issue of action.issues) issues[issue.id] = issue
      return { ...data, issues, boards: bumpIssueCounter(data, action.issues) }
    }

    case 'UPDATE_ISSUE':
      return updateIssue(data, action.issueId, (i) => stamp({ ...i, ...action.changes }, action))

    case 'MOVE_ISSUE':
      return updateIssue(data, action.issueId, (i) =>
        i.status === action.toStatus && i.order === action.toOrder
          ? i
          : stamp({ ...i, status: action.toStatus, order: action.toOrder }, action),
      )

    case 'TOGGLE_SUBTASK':
      return updateIssue(data, action.issueId, (i) =>
        stamp({ ...i, subtasks: i.subtasks.map((s) => (s.id === action.subtaskId ? { ...s, done: !s.done } : s)) }, action),
      )

    case 'ADD_SUBTASK':
      return updateIssue(data, action.issueId, (i) => stamp({ ...i, subtasks: [...i.subtasks, action.subtask] }, action))

    case 'DELETE_SUBTASK':
      return updateIssue(data, action.issueId, (i) =>
        stamp({ ...i, subtasks: i.subtasks.filter((s) => s.id !== action.subtaskId) }, action),
      )

    case 'SET_ARCHIVED':
      return updateIssue(data, action.issueId, (i) => stamp({ ...i, archived: action.archived }, action))

    case 'DELETE_ISSUE': {
      if (!data.issues[action.issueId]) return data
      const issues = { ...data.issues }
      delete issues[action.issueId]
      return { ...data, issues }
    }

    case 'SET_ISSUES_SPRINT': {
      const issues = { ...data.issues }
      let changed = false
      for (const id of action.issueIds) {
        const issue = issues[id]
        if (issue && issue.sprintId !== action.sprintId) {
          issues[id] = stamp({ ...issue, sprintId: action.sprintId }, action)
          changed = true
        }
      }
      return changed ? { ...data, issues } : data
    }

    case 'CREATE_COLUMN':
      return { ...data, columns: { ...data.columns, [action.column.id]: action.column } }

    case 'UPDATE_COLUMN': {
      const column = data.columns[action.columnId]
      if (!column) return data
      return { ...data, columns: { ...data.columns, [column.id]: { ...column, ...action.changes } } }
    }

    case 'MOVE_COLUMN': {
      const column = data.columns[action.columnId]
      if (!column) return data
      const siblings = Object.values(data.columns)
        .filter((c) => c.boardId === column.boardId)
        .sort((a, b) => a.order - b.order)
      const index = siblings.findIndex((c) => c.id === column.id)
      const neighbour = siblings[index + action.direction]
      if (!neighbour) return data
      return {
        ...data,
        columns: {
          ...data.columns,
          [column.id]: { ...column, order: neighbour.order },
          [neighbour.id]: { ...neighbour, order: column.order },
        },
      }
    }

    case 'DELETE_COLUMN': {
      const column = data.columns[action.columnId]
      const fallback = data.columns[action.fallbackColumnId]
      if (!column || !fallback || column.id === fallback.id) return data
      const columns = { ...data.columns }
      delete columns[column.id]
      const issues = { ...data.issues }
      let maxOrder = Math.max(0, ...Object.values(issues).filter((i) => i.status === fallback.id).map((i) => i.order))
      for (const issue of Object.values(issues)) {
        if (issue.status === column.id) {
          maxOrder += 1000
          issues[issue.id] = stamp({ ...issue, status: fallback.id, order: maxOrder }, action)
        }
      }
      return { ...data, columns, issues }
    }

    case 'CREATE_SPRINT':
      return { ...data, sprints: { ...data.sprints, [action.sprint.id]: action.sprint } }

    case 'START_SPRINT': {
      const sprint = data.sprints[action.sprintId]
      if (!sprint || sprint.status !== 'planned') return data
      const hasActive = Object.values(data.sprints).some((s) => s.boardId === sprint.boardId && s.status === 'active')
      if (hasActive) return data
      return { ...data, sprints: { ...data.sprints, [sprint.id]: { ...sprint, status: 'active' } } }
    }

    case 'COMPLETE_SPRINT': {
      const sprint = data.sprints[action.sprintId]
      if (!sprint || sprint.status !== 'active') return data
      const doneColumns = new Set(
        Object.values(data.columns)
          .filter((c) => c.boardId === sprint.boardId && c.category === 'done')
          .map((c) => c.id),
      )
      const issues = { ...data.issues }
      for (const issue of Object.values(issues)) {
        if (issue.sprintId === sprint.id && !doneColumns.has(issue.status) && !issue.archived) {
          issues[issue.id] = stamp({ ...issue, sprintId: action.moveIncompleteTo }, action)
        }
      }
      return {
        ...data,
        issues,
        sprints: { ...data.sprints, [sprint.id]: { ...sprint, status: 'completed', completedAt: action.completedAt } },
      }
    }

    case 'SAVE_PRESET':
      return { ...data, presets: { ...data.presets, [action.preset.id]: action.preset } }

    case 'DELETE_PRESET': {
      if (!data.presets[action.presetId]) return data
      const presets = { ...data.presets }
      delete presets[action.presetId]
      return { ...data, presets }
    }

    case 'REPLACE_DATA':
      return action.data
  }
}

export function describeAction(action: DataAction, data: BoardData): string {
  switch (action.type) {
    case 'CREATE_ISSUE':
      return `Create ${action.issue.id}`
    case 'BULK_CREATE_ISSUES':
      return `Add ${action.issues.length} issues`
    case 'UPDATE_ISSUE':
      return `Edit ${action.issueId}`
    case 'MOVE_ISSUE': {
      const to = data.columns[action.toStatus]?.name
      return to ? `Move ${action.issueId} to ${to}` : `Reorder ${action.issueId}`
    }
    case 'TOGGLE_SUBTASK':
    case 'ADD_SUBTASK':
    case 'DELETE_SUBTASK':
      return `Edit subtasks of ${action.issueId}`
    case 'SET_ARCHIVED':
      return `${action.archived ? 'Archive' : 'Restore'} ${action.issueId}`
    case 'DELETE_ISSUE':
      return `Delete ${action.issueId}`
    case 'SET_ISSUES_SPRINT':
      return action.issueIds.length === 1 ? `Change sprint of ${action.issueIds[0]}` : `Move ${action.issueIds.length} issues`
    case 'CREATE_COLUMN':
      return `Add column “${action.column.name}”`
    case 'UPDATE_COLUMN':
      return `Edit column “${data.columns[action.columnId]?.name ?? ''}”`
    case 'MOVE_COLUMN':
      return `Reorder column “${data.columns[action.columnId]?.name ?? ''}”`
    case 'DELETE_COLUMN':
      return `Delete column “${data.columns[action.columnId]?.name ?? ''}”`
    case 'CREATE_SPRINT':
      return `Create ${action.sprint.name}`
    case 'START_SPRINT':
      return `Start ${data.sprints[action.sprintId]?.name ?? 'sprint'}`
    case 'COMPLETE_SPRINT':
      return `Complete ${data.sprints[action.sprintId]?.name ?? 'sprint'}`
    case 'SAVE_PRESET':
      return `Save preset “${action.preset.name}”`
    case 'DELETE_PRESET':
      return 'Delete preset'
    case 'REPLACE_DATA':
      return 'Reset data'
  }
}

function withOutbox(state: BoardState, patch: EntityPatch, actorId: string | null): BoardState {
  const seq = state.seq + 1
  return { ...state, seq, outbox: [...state.outbox, { seq, patch, actorId }].slice(-OUTBOX_LIMIT) }
}

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case 'UNDO': {
      const entry = state.past.at(-1)
      if (!entry) return state
      const data = applyPatch(state.data, entry.undo)
      return withOutbox({ ...state, data, past: state.past.slice(0, -1), future: [entry, ...state.future] }, entry.undo, null)
    }

    case 'REDO': {
      const [entry, ...future] = state.future
      if (!entry) return state
      const data = applyPatch(state.data, entry.redo)
      return withOutbox({ ...state, data, past: [...state.past, entry].slice(-HISTORY_LIMIT), future }, entry.redo, null)
    }

    case 'APPLY_REMOTE_PATCH': {
      const data = applyPatch(state.data, action.patch)
      return data === state.data ? state : { ...state, data }
    }

    case 'EXTERNAL': {
      const data = dataReducer(state.data, action.action)
      if (data === state.data) return state
      return withOutbox({ ...state, data }, diffData(state.data, data), action.actorId)
    }

    default: {
      const data = dataReducer(state.data, action)
      if (data === state.data) return state
      const redo = diffData(state.data, data)
      if (isEmptyPatch(redo)) return state
      let next: BoardState = { ...state, data }
      if (action.type === 'REPLACE_DATA') {
        next = { ...next, past: [], future: [] }
      } else if (!NON_HISTORY.has(action.type)) {
        const entry: HistoryEntry = {
          seq: state.seq + 1,
          label: describeAction(action, state.data),
          undo: diffData(data, state.data),
          redo,
        }
        next = { ...next, past: [...state.past, entry].slice(-HISTORY_LIMIT), future: [] }
      }
      return withOutbox(next, redo, null)
    }
  }
}

/* ------------------------------------------------------------------ */

export function loadBoardData(): BoardData {
  const parsed = boardDataSchema.safeParse(readJSON(STORAGE_KEYS.data))
  if (parsed.success) return parsed.data
  const seeded = createSeedData()
  writeJSON(STORAGE_KEYS.data, seeded)
  return seeded
}

export function createInitialBoardState(): BoardState {
  return { data: loadBoardData(), past: [], future: [], outbox: [], seq: 0 }
}
