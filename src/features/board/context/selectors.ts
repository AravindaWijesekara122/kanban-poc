import type { Board, BoardData, Column, Issue, Sprint } from '../../../shared/types'

export function sortedBoards(data: BoardData): Board[] {
  return Object.values(data.boards).sort((a, b) => a.order - b.order)
}

export function boardColumns(data: BoardData, boardId: string): Column[] {
  return Object.values(data.columns)
    .filter((c) => c.boardId === boardId)
    .sort((a, b) => a.order - b.order)
}

export function boardSprints(data: BoardData, boardId: string): Sprint[] {
  return Object.values(data.sprints)
    .filter((s) => s.boardId === boardId)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name))
}

export function activeSprintFor(data: BoardData, boardId: string): Sprint | null {
  return Object.values(data.sprints).find((s) => s.boardId === boardId && s.status === 'active') ?? null
}

export function doneColumnIds(columns: readonly Column[]): Set<string> {
  return new Set(columns.filter((c) => c.category === 'done').map((c) => c.id))
}

export function isIssueDone(issue: Issue, columns: Record<string, Column>): boolean {
  return columns[issue.status]?.category === 'done'
}

export function sortByOrder(a: Issue, b: Issue): number {
  return a.order - b.order || a.id.localeCompare(b.id, undefined, { numeric: true })
}

/** An order value that places a new/moved issue at the top or bottom of a column. */
export function edgeOrder(issues: Record<string, Issue>, status: string, edge: 'top' | 'bottom', excludeId?: string): number {
  let min = Infinity
  let max = -Infinity
  for (const issue of Object.values(issues)) {
    if (issue.status !== status || issue.id === excludeId) continue
    if (issue.order < min) min = issue.order
    if (issue.order > max) max = issue.order
  }
  if (max === -Infinity) return 1000
  return edge === 'top' ? min - 1000 : max + 1000
}

export function groupByStatus(issues: readonly Issue[], columns: readonly Column[]): Record<string, Issue[]> {
  const groups: Record<string, Issue[]> = {}
  for (const c of columns) groups[c.id] = []
  for (const issue of issues) groups[issue.status]?.push(issue)
  for (const id in groups) groups[id].sort(sortByOrder)
  return groups
}
