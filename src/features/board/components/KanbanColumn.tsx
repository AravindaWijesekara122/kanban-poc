import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ChevronsRight } from 'lucide-react'
import { useId } from 'react'
import { IconButton } from '../../../shared/components/IconButton'
import { cn } from '../../../shared/lib/utils'
import type { Column, Issue } from '../../../shared/types'
import { ColumnHeader } from './ColumnHeader'
import type { CardRenderContext } from './IssueCard'
import { QuickAddForm } from './QuickAddForm'
import { SortableIssueCard, type CardMenuAnchor } from './SortableIssueCard'
import { VirtualCardList } from './VirtualCardList'

export const VIRTUALIZE_THRESHOLD = 40

interface KanbanColumnProps {
  column: Column
  itemIds: string[]
  /** All issues in this column within the board scope (ignores filters) — used for WIP. */
  totalCount: number
  issuesById: Record<string, Issue>
  ctx: CardRenderContext
  boardId: string
  sprintId: string | null
  isFirst: boolean
  isLast: boolean
  filtered: boolean
  onOpen: (issueId: string) => void
  onContextMenu: (issue: Issue, at: CardMenuAnchor) => void
  onCollapse: () => void
}

export function KanbanColumn(props: KanbanColumnProps) {
  const { column, itemIds, totalCount, issuesById, ctx, onOpen, onContextMenu } = props
  const { setNodeRef, isOver } = useDroppable({ id: column.id, data: { type: 'column' } })
  const headingId = useId()
  const virtualized = itemIds.length > VIRTUALIZE_THRESHOLD

  const renderCard = (id: string) => {
    const issue = issuesById[id]
    return issue ? <SortableIssueCard issue={issue} ctx={ctx} onOpen={onOpen} onContextMenu={onContextMenu} /> : null
  }

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex h-full w-[288px] shrink-0 flex-col rounded-lg border border-line bg-surface-2/70 transition-colors',
        isOver && 'border-accent/50 bg-accent-soft/40',
      )}
    >
      <ColumnHeader
        column={column}
        count={totalCount}
        headingId={headingId}
        virtualized={virtualized}
        isFirst={props.isFirst}
        isLast={props.isLast}
        onCollapse={props.onCollapse}
      />
      <SortableContext id={column.id} items={itemIds} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="min-h-0 flex-1">
          {itemIds.length === 0 ? (
            <div className="p-2">
              <div className="flex h-20 items-center justify-center rounded-md border border-dashed border-line-strong text-xs text-fg-subtle">
                {props.filtered ? 'No matching issues' : 'Drop issues here'}
              </div>
            </div>
          ) : virtualized ? (
            <VirtualCardList itemIds={itemIds} renderItem={renderCard} label={`${column.name} issues`} />
          ) : (
            <div role="list" aria-label={`${column.name} issues`} className="flex h-full flex-col gap-2 overflow-y-auto p-2">
              {itemIds.map((id) => (
                <div key={id} role="listitem">
                  {renderCard(id)}
                </div>
              ))}
            </div>
          )}
        </div>
      </SortableContext>
      <QuickAddForm boardId={props.boardId} columnId={column.id} columnName={column.name} sprintId={props.sprintId} />
    </section>
  )
}

export function CollapsedColumn({ column, count, onExpand }: { column: Column; count: number; onExpand: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id, data: { type: 'column' } })
  const over = column.wipLimit !== null && count > column.wipLimit
  return (
    <section
      ref={setNodeRef}
      aria-label={`${column.name}, collapsed, ${count} issues`}
      className={cn(
        'flex h-full w-11 shrink-0 flex-col items-center gap-2 rounded-lg border border-line bg-surface-2/70 py-2 transition-colors',
        isOver && 'border-accent/50 bg-accent-soft/40',
      )}
    >
      <IconButton icon={ChevronsRight} size="sm" label={`Expand ${column.name}`} onClick={onExpand} />
      <span className={cn('text-[11px] font-medium tabular-nums', over ? 'text-danger' : 'text-fg-subtle')}>{count}</span>
      <span className="text-[13px] font-semibold text-fg-muted [writing-mode:vertical-rl]">{column.name}</span>
    </section>
  )
}
