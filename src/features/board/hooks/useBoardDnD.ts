import {
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type ScreenReaderInstructions,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useMemo, useState } from 'react'
import { orderBetween } from '../../../shared/lib/utils'
import type { Column, Issue } from '../../../shared/types'

type Items = Record<string, string[]>

interface Options {
  columns: readonly Column[]
  /** Visible (filtered) issues per column, sorted by order. */
  grouped: Record<string, Issue[]>
  issuesById: Record<string, Issue>
  onMove: (issue: Issue, toStatus: string, toOrder: number) => void
}

const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    'To pick up an issue, press Space. While dragging, use the arrow keys to move it within or between columns. ' +
    'Press Space again to drop it, or Escape to cancel. Press Enter to open the issue.',
}

export function useBoardDnD({ columns, grouped, issuesById, onMove }: Options) {
  const [preview, setPreview] = useState<Items | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const base = useMemo<Items>(() => {
    const out: Items = {}
    for (const c of columns) out[c.id] = (grouped[c.id] ?? []).map((i) => i.id)
    return out
  }, [columns, grouped])

  const columnIds = useMemo(() => new Set(columns.map((c) => c.id)), [columns])
  const columnName = (id: string) => columns.find((c) => c.id === id)?.name ?? 'column'
  const items = preview ?? base

  const findContainer = (id: UniqueIdentifier, from: Items): string | undefined => {
    const key = String(id)
    if (columnIds.has(key)) return key
    return Object.keys(from).find((col) => from[col].includes(key))
  }

  const describePosition = (id: UniqueIdentifier): string => {
    const col = findContainer(id, items)
    if (!col) return 'no column'
    if (columnIds.has(String(id))) return `the ${columnName(col)} column`
    return `position ${items[col].indexOf(String(id)) + 1} of ${items[col].length} in ${columnName(col)}`
  }

  const label = (id: UniqueIdentifier) => {
    const issue = issuesById[String(id)]
    return issue ? `${issue.id}, ${issue.title}` : String(id)
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${label(active.id)}. Currently at ${describePosition(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${issuesById[String(active.id)]?.id ?? 'Issue'} moved to ${describePosition(active.id)}.` : 'Not over a column.',
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${label(active.id)} at ${describePosition(active.id)}.` : `Dropped ${label(active.id)}.`,
    onDragCancel: ({ active }) => `Cancelled. ${label(active.id)} returned to its original position.`,
  }

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id))
    setPreview(base)
  }

  // Cross-column moves are previewed while dragging so the target column opens a gap.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return
    setPreview((prev) => {
      const current = prev ?? base
      const from = findContainer(active.id, current)
      const to = findContainer(over.id, current)
      if (!from || !to || from === to) return prev
      const activeKey = String(active.id)
      const overKey = String(over.id)
      const toItems = current[to].filter((id) => id !== activeKey)
      let index = toItems.length
      if (!columnIds.has(overKey)) {
        const overIndex = toItems.indexOf(overKey)
        const translated = active.rect.current.translated
        const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false
        if (overIndex >= 0) index = overIndex + (below ? 1 : 0)
      }
      toItems.splice(index, 0, activeKey)
      return { ...current, [from]: current[from].filter((id) => id !== activeKey), [to]: toItems }
    })
  }

  const reset = () => {
    setPreview(null)
    setActiveId(null)
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = preview ?? base
    reset()
    const issue = issuesById[String(active.id)]
    if (!over || !issue) return
    const container = findContainer(active.id, current)
    if (!container) return
    let list = current[container]
    const overKey = String(over.id)
    if (!columnIds.has(overKey)) {
      const oldIndex = list.indexOf(issue.id)
      const newIndex = list.indexOf(overKey)
      if (oldIndex >= 0 && newIndex >= 0 && oldIndex !== newIndex) list = arrayMove(list, oldIndex, newIndex)
    } else if (!list.includes(issue.id)) {
      list = [...list, issue.id]
    }
    const original = base[container] ?? []
    if (container === issue.status && original.length === list.length && original.every((id, i) => id === list[i])) return
    const position = list.indexOf(issue.id)
    const prev = issuesById[list[position - 1]]?.order
    const next = issuesById[list[position + 1]]?.order
    onMove(issue, container, orderBetween(prev, next))
  }

  return {
    sensors,
    collisionDetection: closestCorners,
    items,
    activeIssue: activeId ? (issuesById[activeId] ?? null) : null,
    isDragging: activeId !== null,
    handlers: { onDragStart, onDragOver, onDragEnd, onDragCancel: reset },
    accessibility: { announcements, screenReaderInstructions },
  }
}
