import { createContext, type Dispatch } from 'react'
import type { BoardData, FilterPreset, FilterState, Issue, Mode, View } from '../../../shared/types'
import type { BoardAction } from './boardReducer'
import type { OptimisticUpdate } from './optimistic'

/* ---------------- Board data (split state / dispatch) ---------------- */

export interface BoardStateValue {
  data: BoardData
  canUndo: boolean
  canRedo: boolean
  undoLabel: string | null
  redoLabel: string | null
}

export const BoardStateContext = createContext<BoardStateValue | null>(null)
/** Dispatch is referentially stable, so components that only write never re-render on data changes. */
export const BoardDispatchContext = createContext<Dispatch<BoardAction> | null>(null)

/* ---------------- Per-tab UI state ---------------- */

export type ModalState =
  | { type: 'create-issue'; defaultStatus?: string; defaultSprintId?: string | null }
  | { type: 'create-sprint' }
  | { type: 'complete-sprint'; sprintId: string }
  | { type: 'analytics'; sprintId: string }
  | null

export interface UIState {
  activeBoardId: string
  view: View
  mode: Mode
  query: string
  filters: FilterState
  activePresetId: string | null
  selectedIssueId: string | null
  modal: ModalState
  paletteOpen: boolean
  sidebarCollapsed: boolean
  collapsedColumns: string[]
  showArchived: boolean
}

export interface UIActions {
  setBoard(boardId: string): void
  setView(view: View): void
  setMode(mode: Mode): void
  setQuery(query: string): void
  setFilters(filters: FilterState): void
  applyPreset(preset: FilterPreset): void
  clearFilters(): void
  openIssue(issueId: string): void
  closeIssue(): void
  openModal(modal: Exclude<ModalState, null>): void
  closeModal(): void
  setPaletteOpen(open: boolean): void
  toggleSidebar(): void
  toggleColumnCollapsed(columnId: string): void
  setShowArchived(value: boolean): void
}

export const UIStateContext = createContext<UIState | null>(null)
export const UIActionsContext = createContext<UIActions | null>(null)

/* ---------------- Optimistic issue overlay ---------------- */

export interface OptimisticValue {
  issues: Record<string, Issue>
  pendingIds: ReadonlySet<string>
  /** Must be called inside a transition / action. */
  addOptimistic(update: OptimisticUpdate): void
}

export const OptimisticContext = createContext<OptimisticValue | null>(null)
