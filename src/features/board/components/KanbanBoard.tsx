import { DndContext, DragOverlay } from '@dnd-kit/core'
import { useMemo, useState } from 'react'
import { Portal } from '../../../shared/components/Portal'
import { useToday } from '../../../shared/hooks/useClock'
import { usePrefersReducedMotion } from '../../../shared/hooks/useMediaQuery'
import type { Issue, PresenceUser } from '../../../shared/types'
import { useRealtimeSelector } from '../../collaboration/useRealtime'
import { useIssueActions } from '../../issues/actions'
import { useActiveBoard, useBoardData, useOptimisticIssues, useScopedIssues, useUIActions, useUIState } from '../context/hooks'
import { doneColumnIds, groupByStatus } from '../context/selectors'
import { useBoardDnD } from '../hooks/useBoardDnD'
import { AddColumnForm } from './AddColumnForm'
import { IssueCard, type CardRenderContext } from './IssueCard'
import { IssueContextMenu } from './IssueContextMenu'
import { CollapsedColumn, KanbanColumn } from './KanbanColumn'
import type { CardMenuAnchor } from './SortableIssueCard'

interface KanbanBoardProps {
  /** Filtered, optimistic issues in the current scope. */
  issues: Issue[]
  filtered: boolean
}

export function KanbanBoard({ issues, filtered }: KanbanBoardProps) {
  const { board, columns, activeSprint } = useActiveBoard()
  const { users, labels } = useBoardData()
  const { issues: issuesById, pendingIds } = useOptimisticIssues()
  const { scoped } = useScopedIssues()
  const { collapsedColumns } = useUIState()
  const { openIssue, toggleColumnCollapsed } = useUIActions()
  const actions = useIssueActions()
  const peers = useRealtimeSelector((s) => s.peers)
  const today = useToday()
  const reducedMotion = usePrefersReducedMotion()
  const [menu, setMenu] = useState<{ issueId: string; at: CardMenuAnchor } | null>(null)

  const grouped = useMemo(() => groupByStatus(issues, columns), [issues, columns])
  const totals = useMemo(() => {
    const out: Record<string, number> = {}
    for (const issue of scoped) out[issue.status] = (out[issue.status] ?? 0) + 1
    return out
  }, [scoped])

  const viewers = useMemo(() => {
    const out: Record<string, PresenceUser[]> = {}
    for (const peer of peers) {
      if (peer.viewingIssueId) (out[peer.viewingIssueId] ??= []).push(peer)
    }
    return out
  }, [peers])

  const ctx = useMemo<CardRenderContext>(
    () => ({ users, labels, viewers, pendingIds, today, doneColumns: doneColumnIds(columns) }),
    [users, labels, viewers, pendingIds, today, columns],
  )

  const dnd = useBoardDnD({ columns, grouped, issuesById, onMove: actions.moveIssue })
  const openMenu = (issue: Issue, at: CardMenuAnchor) => setMenu({ issueId: issue.id, at })
  const menuIssue = menu ? issuesById[menu.issueId] : undefined

  return (
    <DndContext
      sensors={dnd.sensors}
      collisionDetection={dnd.collisionDetection}
      accessibility={dnd.accessibility}
      {...dnd.handlers}
    >
      <div role="region" aria-label={`${board.name} board`} className="flex h-full items-start gap-3 overflow-x-auto px-4 pt-3 pb-4">
        {columns.map((column, index) =>
          collapsedColumns.includes(column.id) ? (
            <CollapsedColumn
              key={column.id}
              column={column}
              count={totals[column.id] ?? 0}
              onExpand={() => toggleColumnCollapsed(column.id)}
            />
          ) : (
            <KanbanColumn
              key={column.id}
              column={column}
              itemIds={dnd.items[column.id] ?? []}
              totalCount={totals[column.id] ?? 0}
              issuesById={issuesById}
              ctx={ctx}
              boardId={board.id}
              sprintId={activeSprint?.id ?? null}
              isFirst={index === 0}
              isLast={index === columns.length - 1}
              filtered={filtered}
              onOpen={openIssue}
              onContextMenu={openMenu}
              onCollapse={() => toggleColumnCollapsed(column.id)}
            />
          ),
        )}
        <AddColumnForm />
      </div>

      <Portal>
        <DragOverlay dropAnimation={reducedMotion ? null : undefined}>
          {dnd.activeIssue && <IssueCard issue={dnd.activeIssue} ctx={ctx} overlay />}
        </DragOverlay>
      </Portal>

      {menu && menuIssue && <IssueContextMenu issue={menuIssue} at={menu.at} onClose={() => setMenu(null)} />}
    </DndContext>
  )
}
