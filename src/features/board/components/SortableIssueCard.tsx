import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { MouseEvent } from 'react'
import { PRIORITY_META } from '../../../shared/lib/priority'
import type { Issue } from '../../../shared/types'
import { IssueCard, type CardRenderContext } from './IssueCard'

export type CardMenuAnchor = { x: number; y: number }

interface SortableIssueCardProps {
  issue: Issue
  ctx: CardRenderContext
  onOpen: (issueId: string) => void
  onContextMenu: (issue: Issue, at: CardMenuAnchor) => void
}

export function SortableIssueCard({ issue, ctx, onOpen, onContextMenu }: SortableIssueCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: issue.id,
    data: { type: 'issue', status: issue.status },
  })

  const assignee = issue.assignee ? ctx.users[issue.assignee]?.name : 'Unassigned'
  const openMenu = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    onContextMenu(issue, { x: e.clientX, y: e.clientY })
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-roledescription="draggable issue"
      aria-label={`${issue.id}: ${issue.title}. ${PRIORITY_META[issue.priority].label} priority, ${assignee}.`}
      onClick={() => onOpen(issue.id)}
      onContextMenu={openMenu}
      onKeyDownCapture={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          onOpen(issue.id)
        } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault()
          const rect = e.currentTarget.getBoundingClientRect()
          onContextMenu(issue, { x: rect.left + 16, y: rect.bottom - 8 })
        }
      }}
      className="cursor-pointer touch-manipulation rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-canvas"
    >
      <IssueCard issue={issue} ctx={ctx} placeholder={isDragging} />
    </div>
  )
}
