import { ArrowDown, ArrowUp, ArrowUpDown, Archive } from 'lucide-react'
import { startTransition, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Avatar } from '../../../shared/components/Avatar'
import { PriorityIcon } from '../../../shared/components/PriorityIcon'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { useToday } from '../../../shared/hooks/useClock'
import { useVirtualList } from '../../../shared/hooks/useVirtualList'
import { dueState, formatShortDate } from '../../../shared/lib/dates'
import { cn } from '../../../shared/lib/utils'
import type { Issue } from '../../../shared/types'
import { useActiveBoard, useBoardData, useOptimisticIssues, useUIActions, useUIState } from '../context/hooks'
import { IssueContextMenu } from './IssueContextMenu'

type SortKey = 'key' | 'title' | 'status' | 'priority' | 'assignee' | 'points' | 'due' | 'updated'
interface SortState {
  key: SortKey
  dir: 'asc' | 'desc'
}

const COLUMNS: Array<{ key: SortKey; label: string; className?: string }> = [
  { key: 'key', label: 'Key' },
  { key: 'title', label: 'Title' },
  { key: 'status', label: 'Status', className: 'hidden md:flex' },
  { key: 'priority', label: 'Priority', className: 'hidden sm:flex' },
  { key: 'assignee', label: 'Assignee', className: 'hidden lg:flex' },
  { key: 'points', label: 'Pts', className: 'hidden sm:flex justify-end' },
  { key: 'due', label: 'Due', className: 'hidden md:flex' },
  { key: 'updated', label: 'Updated', className: 'hidden xl:flex' },
]

const GRID =
  'grid grid-cols-[88px_minmax(0,1fr)] sm:grid-cols-[88px_minmax(0,1fr)_96px_48px] md:grid-cols-[88px_minmax(0,1fr)_120px_96px_48px_84px] lg:grid-cols-[88px_minmax(0,1fr)_120px_96px_150px_48px_84px] xl:grid-cols-[88px_minmax(0,1fr)_120px_96px_150px_48px_84px_96px] items-center gap-x-3'

const ROW_HEIGHT = 40

export function ListView({ issues }: { issues: Issue[] }) {
  const { columns, users } = useBoardData()
  const { columns: boardColumns } = useActiveBoard()
  const { pendingIds, issues: issuesById } = useOptimisticIssues()
  const { showArchived } = useUIState()
  const { openIssue, setShowArchived } = useUIActions()
  const today = useToday()
  const [sort, setSort] = useState<SortState>({ key: 'status', dir: 'asc' })
  const [menu, setMenu] = useState<{ issueId: string; x: number; y: number } | null>(null)

  const columnRank = useMemo(() => new Map(boardColumns.map((c, i) => [c.id, i])), [boardColumns])

  const sorted = useMemo(() => {
    const value = (i: Issue): string | number => {
      switch (sort.key) {
        case 'key':
          return Number(i.id.split('-')[1])
        case 'title':
          return i.title.toLowerCase()
        case 'status':
          return (columnRank.get(i.status) ?? 99) * 1e9 + i.order
        case 'priority':
          return PRIORITY_META[i.priority].rank
        case 'assignee':
          return i.assignee ? (users[i.assignee]?.name ?? '') : '~'
        case 'points':
          return i.storyPoints ?? -1
        case 'due':
          return i.dueDate ?? '9999'
        case 'updated':
          return i.updatedAt
      }
    }
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...issues].sort((a, b) => {
      const va = value(a)
      const vb = value(b)
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir
    })
  }, [issues, sort, columnRank, users])

  const keys = useMemo(() => sorted.map((i) => i.id), [sorted])
  const { scrollRef, items, totalSize } = useVirtualList({ keys, estimateSize: ROW_HEIGHT, overscan: 10 })

  const toggleSort = (key: SortKey) =>
    startTransition(() => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' })))

  const onRowKeyDown = (e: KeyboardEvent<HTMLDivElement>, issue: Issue) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openIssue(issue.id)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const sibling = e.key === 'ArrowDown' ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling
      if (sibling instanceof HTMLElement) sibling.focus()
    } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault()
      const rect = e.currentTarget.getBoundingClientRect()
      setMenu({ issueId: issue.id, x: rect.left + 24, y: rect.bottom })
    }
  }

  const onRowContextMenu = (e: MouseEvent<HTMLDivElement>, issue: Issue) => {
    e.preventDefault()
    setMenu({ issueId: issue.id, x: e.clientX, y: e.clientY })
  }

  const menuIssue = menu ? issuesById[menu.issueId] : undefined

  return (
    <div className="flex h-full flex-col px-4 pt-3 pb-4">
      <div className="mb-2 flex items-center justify-between text-xs text-fg-subtle">
        <span>
          {sorted.length} issues · {sorted.length > 40 ? 'virtualized rows' : 'all rows rendered'}
        </span>
        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => {
              const value = e.currentTarget.checked
              startTransition(() => setShowArchived(value))
            }}
            className="accent-[var(--accent-strong)]"
          />
          Show archived
        </label>
      </div>
      <div role="table" aria-label="Issues" aria-rowcount={sorted.length + 1} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-line bg-surface">
        <div role="rowgroup" className="border-b border-line bg-surface-2/60">
          <div role="row" aria-rowindex={1} className={cn(GRID, 'h-9 px-3 text-[11px] font-medium tracking-wide text-fg-subtle uppercase')}>
            {COLUMNS.map((col) => {
              const active = sort.key === col.key
              const Icon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
              return (
                <div
                  key={col.key}
                  role="columnheader"
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className={cn('flex', col.className)}
                >
                  <button type="button" onClick={() => toggleSort(col.key)} className="inline-flex items-center gap-1 uppercase hover:text-fg">
                    {col.label}
                    <Icon className={cn('size-3', !active && 'opacity-40')} aria-hidden />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
        <div ref={scrollRef} role="rowgroup" className="min-h-0 flex-1 overflow-y-auto">
          {sorted.length === 0 ? (
            <p className="p-8 text-center text-sm text-fg-subtle">No issues match the current search and filters.</p>
          ) : (
            <div className="relative" style={{ height: totalSize }}>
              {items.map((item) => {
                const issue = sorted[item.index]
                const done = columns[issue.status]?.category === 'done'
                const due = dueState(issue.dueDate, today, done)
                const assignee = issue.assignee ? users[issue.assignee] : undefined
                return (
                  <div
                    key={issue.id}
                    role="row"
                    aria-rowindex={item.index + 2}
                    tabIndex={0}
                    onClick={() => openIssue(issue.id)}
                    onKeyDown={(e) => onRowKeyDown(e, issue)}
                    onContextMenu={(e) => onRowContextMenu(e, issue)}
                    style={{ top: item.start, height: ROW_HEIGHT }}
                    className={cn(
                      GRID,
                      'absolute inset-x-0 cursor-pointer border-b border-line px-3 text-[13px] outline-none hover:bg-surface-2 focus-visible:bg-accent-soft',
                      pendingIds.has(issue.id) && 'opacity-60',
                      issue.archived && 'text-fg-subtle',
                    )}
                  >
                    <div role="cell" className="font-mono text-xs text-fg-subtle">
                      {issue.id}
                    </div>
                    <div role="cell" className="flex min-w-0 items-center gap-2">
                      {issue.archived && <Archive className="size-3.5 shrink-0" aria-label="Archived" />}
                      <span className={cn('truncate', done && 'text-fg-muted')}>{issue.title}</span>
                    </div>
                    <div role="cell" className="hidden truncate text-xs text-fg-muted md:block">
                      {columns[issue.status]?.name ?? '—'}
                    </div>
                    <div role="cell" className="hidden items-center gap-1.5 text-xs text-fg-muted sm:flex">
                      <PriorityIcon priority={issue.priority} />
                      {PRIORITY_META[issue.priority].label}
                    </div>
                    <div role="cell" className="hidden min-w-0 items-center gap-1.5 text-xs text-fg-muted lg:flex">
                      <Avatar person={assignee} size="sm" decorative />
                      <span className="truncate">{assignee?.name ?? 'Unassigned'}</span>
                    </div>
                    <div role="cell" className="hidden text-right text-xs text-fg-muted tabular-nums sm:block">
                      {issue.storyPoints ?? '—'}
                    </div>
                    <div
                      role="cell"
                      className={cn(
                        'hidden text-xs md:block',
                        due === 'overdue' ? 'text-danger' : due === 'soon' ? 'text-warning' : 'text-fg-muted',
                      )}
                    >
                      {issue.dueDate ? formatShortDate(issue.dueDate) : '—'}
                    </div>
                    <div role="cell" className="hidden text-xs text-fg-subtle xl:block">
                      {formatShortDate(issue.updatedAt.slice(0, 10))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
      {menu && menuIssue && <IssueContextMenu issue={menuIssue} at={menu} onClose={() => setMenu(null)} />}
    </div>
  )
}
