import { use, useMemo } from 'react'
import type { Board, Column, Issue, Sprint } from '../../../shared/types'
import {
  BoardDispatchContext,
  BoardStateContext,
  OptimisticContext,
  UIActionsContext,
  UIStateContext,
} from './contexts'
import { activeSprintFor, boardColumns, boardSprints } from './selectors'

function required<T>(value: T | null, name: string): T {
  if (value === null) throw new Error(`${name} must be used inside its provider`)
  return value
}

export const useBoardState = () => required(use(BoardStateContext), 'useBoardState')
export const useBoardDispatch = () => required(use(BoardDispatchContext), 'useBoardDispatch')
export const useBoardData = () => useBoardState().data
export const useUIState = () => required(use(UIStateContext), 'useUIState')
export const useUIActions = () => required(use(UIActionsContext), 'useUIActions')
export const useOptimisticIssues = () => required(use(OptimisticContext), 'useOptimisticIssues')

export interface ActiveBoard {
  board: Board
  columns: Column[]
  sprints: Sprint[]
  activeSprint: Sprint | null
}

export function useActiveBoard(): ActiveBoard {
  const data = useBoardData()
  const { activeBoardId } = useUIState()
  return useMemo(
    () => ({
      board: data.boards[activeBoardId],
      columns: boardColumns(data, activeBoardId),
      sprints: boardSprints(data, activeBoardId),
      activeSprint: activeSprintFor(data, activeBoardId),
    }),
    [data, activeBoardId],
  )
}

/**
 * Issues visible in the current board scope (optimistic): the active sprint in sprint mode,
 * or every issue on the board when no sprint is running. Filters are applied on top of this.
 */
export function useScopedIssues(): { scoped: Issue[]; activeSprint: Sprint | null } {
  const { issues } = useOptimisticIssues()
  const { activeBoardId, showArchived, view } = useUIState()
  const { activeSprint } = useActiveBoard()
  const includeArchived = showArchived && view === 'list'
  const scoped = useMemo(
    () =>
      Object.values(issues).filter(
        (i) =>
          i.boardId === activeBoardId &&
          (includeArchived || !i.archived) &&
          (!activeSprint || i.sprintId === activeSprint.id),
      ),
    [issues, activeBoardId, activeSprint, includeArchived],
  )
  return { scoped, activeSprint }
}
