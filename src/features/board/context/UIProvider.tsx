import { useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { z } from 'zod'
import { readJSON, STORAGE_KEYS, writeJSON } from '../../../shared/lib/storage'
import { EMPTY_FILTERS, type BoardData, type FilterPreset, type FilterState, type Mode, type View } from '../../../shared/types'
import { realtimeStore } from '../../collaboration/realtimeStore'
import { UIActionsContext, UIStateContext, type ModalState, type UIActions, type UIState } from './contexts'
import { useBoardData } from './hooks'
import { sortedBoards } from './selectors'

type UIAction =
  | { type: 'SET_BOARD'; boardId: string }
  | { type: 'SET_VIEW'; view: View }
  | { type: 'SET_MODE'; mode: Mode }
  | { type: 'SET_QUERY'; query: string }
  | { type: 'SET_FILTERS'; filters: FilterState }
  | { type: 'APPLY_PRESET'; preset: FilterPreset }
  | { type: 'CLEAR_FILTERS' }
  | { type: 'OPEN_ISSUE'; issueId: string }
  | { type: 'CLOSE_ISSUE' }
  | { type: 'OPEN_MODAL'; modal: Exclude<ModalState, null> }
  | { type: 'CLOSE_MODAL' }
  | { type: 'SET_PALETTE'; open: boolean }
  | { type: 'TOGGLE_SIDEBAR' }
  | { type: 'TOGGLE_COLUMN'; columnId: string }
  | { type: 'SET_SHOW_ARCHIVED'; value: boolean }

function uiReducer(state: UIState, action: UIAction): UIState {
  switch (action.type) {
    case 'SET_BOARD':
      return state.activeBoardId === action.boardId
        ? state
        : { ...state, activeBoardId: action.boardId, selectedIssueId: null, activePresetId: null }
    case 'SET_VIEW':
      return { ...state, view: action.view }
    case 'SET_MODE':
      return { ...state, mode: action.mode }
    case 'SET_QUERY':
      return { ...state, query: action.query, activePresetId: null }
    case 'SET_FILTERS':
      return { ...state, filters: action.filters, activePresetId: null }
    case 'APPLY_PRESET':
      return { ...state, filters: action.preset.filters, query: action.preset.query, activePresetId: action.preset.id }
    case 'CLEAR_FILTERS':
      return { ...state, filters: EMPTY_FILTERS, query: '', activePresetId: null }
    case 'OPEN_ISSUE':
      return { ...state, selectedIssueId: action.issueId, paletteOpen: false }
    case 'CLOSE_ISSUE':
      return { ...state, selectedIssueId: null }
    case 'OPEN_MODAL':
      return { ...state, modal: action.modal, paletteOpen: false }
    case 'CLOSE_MODAL':
      return { ...state, modal: null }
    case 'SET_PALETTE':
      return { ...state, paletteOpen: action.open }
    case 'TOGGLE_SIDEBAR':
      return { ...state, sidebarCollapsed: !state.sidebarCollapsed }
    case 'TOGGLE_COLUMN':
      return {
        ...state,
        collapsedColumns: state.collapsedColumns.includes(action.columnId)
          ? state.collapsedColumns.filter((id) => id !== action.columnId)
          : [...state.collapsedColumns, action.columnId],
      }
    case 'SET_SHOW_ARCHIVED':
      return { ...state, showArchived: action.value }
  }
}

const persistedSchema = z.object({
  activeBoardId: z.string(),
  view: z.enum(['kanban', 'list']),
  mode: z.enum(['sprint', 'backlog']),
  sidebarCollapsed: z.boolean(),
  collapsedColumns: z.array(z.string()),
})

function initUIState(data: BoardData): UIState {
  const persisted = persistedSchema.safeParse(readJSON(STORAGE_KEYS.ui))
  const base = {
    activeBoardId: sortedBoards(data)[0]?.id ?? '',
    view: 'kanban' as View,
    mode: 'sprint' as Mode,
    sidebarCollapsed: false,
    collapsedColumns: [],
  }
  return {
    ...base,
    ...(persisted.success ? persisted.data : {}),
    query: '',
    filters: EMPTY_FILTERS,
    activePresetId: null,
    selectedIssueId: null,
    modal: null,
    paletteOpen: false,
    showArchived: false,
  }
}

export function UIProvider({ children }: { children: ReactNode }) {
  const data = useBoardData()
  const [state, dispatch] = useReducer(uiReducer, data, initUIState)

  // A board can disappear (e.g. data reset in another tab); fall back to the first one.
  const fallbackBoardId = sortedBoards(data)[0]?.id ?? ''
  const activeBoardId = data.boards[state.activeBoardId] ? state.activeBoardId : fallbackBoardId
  const value = useMemo(() => ({ ...state, activeBoardId }), [state, activeBoardId])

  const { view, mode, sidebarCollapsed, collapsedColumns } = state
  useEffect(() => {
    writeJSON(STORAGE_KEYS.ui, { activeBoardId, view, mode, sidebarCollapsed, collapsedColumns })
  }, [activeBoardId, view, mode, sidebarCollapsed, collapsedColumns])

  useEffect(() => {
    realtimeStore.setPresence({ boardId: activeBoardId })
  }, [activeBoardId])

  const actions = useMemo<UIActions>(
    () => ({
      setBoard: (boardId) => dispatch({ type: 'SET_BOARD', boardId }),
      setView: (v) => dispatch({ type: 'SET_VIEW', view: v }),
      setMode: (m) => dispatch({ type: 'SET_MODE', mode: m }),
      setQuery: (query) => dispatch({ type: 'SET_QUERY', query }),
      setFilters: (filters) => dispatch({ type: 'SET_FILTERS', filters }),
      applyPreset: (preset) => dispatch({ type: 'APPLY_PRESET', preset }),
      clearFilters: () => dispatch({ type: 'CLEAR_FILTERS' }),
      openIssue: (issueId) => dispatch({ type: 'OPEN_ISSUE', issueId }),
      closeIssue: () => dispatch({ type: 'CLOSE_ISSUE' }),
      openModal: (modal) => dispatch({ type: 'OPEN_MODAL', modal }),
      closeModal: () => dispatch({ type: 'CLOSE_MODAL' }),
      setPaletteOpen: (open) => dispatch({ type: 'SET_PALETTE', open }),
      toggleSidebar: () => dispatch({ type: 'TOGGLE_SIDEBAR' }),
      toggleColumnCollapsed: (columnId) => dispatch({ type: 'TOGGLE_COLUMN', columnId }),
      setShowArchived: (v) => dispatch({ type: 'SET_SHOW_ARCHIVED', value: v }),
    }),
    [],
  )

  return (
    <UIActionsContext value={actions}>
      <UIStateContext value={value}>{children}</UIStateContext>
    </UIActionsContext>
  )
}
