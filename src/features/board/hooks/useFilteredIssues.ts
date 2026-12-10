import { useDeferredValue, useMemo } from 'react'
import { useToday } from '../../../shared/hooks/useClock'
import { dueState } from '../../../shared/lib/dates'
import { ME, type Column, type FilterState, type Issue } from '../../../shared/types'
import { useSelf } from '../../collaboration/useRealtime'
import { useBoardData, useUIState } from '../context/hooks'

export const UNASSIGNED = '__none__'

interface FilterContext {
  selfId: string
  today: string
  columns: Record<string, Column>
}

export function countActiveFilters(filters: FilterState): number {
  return filters.assignees.length + filters.priorities.length + filters.labels.length + (filters.due === 'any' ? 0 : 1)
}

export function filterIssues(issues: readonly Issue[], query: string, filters: FilterState, ctx: FilterContext): Issue[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const assignees = new Set(filters.assignees.map((a) => (a === ME ? ctx.selfId : a)))
  const priorities = new Set(filters.priorities)
  const labels = new Set(filters.labels)

  return issues.filter((issue) => {
    if (assignees.size > 0 && !assignees.has(issue.assignee ?? UNASSIGNED)) return false
    if (priorities.size > 0 && !priorities.has(issue.priority)) return false
    if (labels.size > 0 && !issue.labels.some((l) => labels.has(l))) return false
    if (filters.due !== 'any') {
      const state = dueState(issue.dueDate, ctx.today, ctx.columns[issue.status]?.category === 'done')
      if (filters.due === 'overdue' && state !== 'overdue') return false
      if (filters.due === 'due_soon' && state !== 'soon') return false
    }
    if (tokens.length > 0) {
      const haystack = `${issue.id} ${issue.title} ${issue.description}`.toLowerCase()
      if (!tokens.every((t) => haystack.includes(t))) return false
    }
    return true
  })
}

/**
 * Applies the global search + facet filters. The query is read through `useDeferredValue`:
 * the input re-renders urgently on every keystroke while the expensive filter + board render
 * happens at lower priority and is interrupted by further typing.
 */
export function useFilteredIssues(issues: readonly Issue[]) {
  const { query, filters } = useUIState()
  const deferredQuery = useDeferredValue(query)
  const { columns } = useBoardData()
  const self = useSelf()
  const today = useToday()

  const filtered = useMemo(
    () => filterIssues(issues, deferredQuery, filters, { selfId: self.userId, today, columns }),
    [issues, deferredQuery, filters, self.userId, today, columns],
  )

  return { issues: filtered, isStale: query !== deferredQuery, deferredQuery }
}
