import {
  Bot,
  ChartColumn,
  Columns3,
  CornerDownLeft,
  LayoutList,
  Moon,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Sparkles,
  SquareKanban,
  Sun,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { useDeferredValue, useId, useLayoutEffect, useRef, useState } from 'react'
import { PriorityIcon } from '../../../shared/components/PriorityIcon'
import { useTheme } from '../../../shared/hooks/useFeedback'
import { cn } from '../../../shared/lib/utils'
import type { Issue } from '../../../shared/types'
import { useActiveBoard, useBoardData, useOptimisticIssues, useUIActions, useUIState } from '../../board/context/hooks'
import { sortedBoards } from '../../board/context/selectors'
import { useBoardCommands } from '../../board/hooks/useBoardCommands'
import { realtimeStore } from '../../collaboration/realtimeStore'
import { useRealtimeSelector } from '../../collaboration/useRealtime'

interface PaletteItem {
  id: string
  group: 'Actions' | 'Boards' | 'Issues'
  label: string
  hint?: string
  keywords?: string
  icon?: LucideIcon
  issue?: Issue
  run: () => void
}

const MAX_ISSUES = 8

function matches(item: PaletteItem, terms: string[]): boolean {
  const haystack = `${item.label} ${item.hint ?? ''} ${item.keywords ?? ''}`.toLowerCase()
  return terms.every((t) => haystack.includes(t))
}

/** Lazy-loaded Cmd/Ctrl+K palette content (the Modal shell is rendered by the parent). */
export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const data = useBoardData()
  const { issues } = useOptimisticIssues()
  const { board, activeSprint } = useActiveBoard()
  const ui = useUIState()
  const uiActions = useUIActions()
  const commands = useBoardCommands()
  const { theme, toggleTheme } = useTheme()
  const botEnabled = useRealtimeSelector((s) => s.botEnabled)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  // Keeps typing responsive while thousands of issues are scanned.
  const deferredQuery = useDeferredValue(query)
  const listRef = useRef<HTMLUListElement>(null)
  const listboxId = useId()
  const optionId = (i: number) => `${listboxId}-opt-${i}`

  const close = (then: () => void) => () => {
    onClose()
    then()
  }

  const actions: PaletteItem[] = [
    {
      id: 'new-issue',
      group: 'Actions',
      label: 'Create new issue',
      hint: 'C',
      icon: Plus,
      run: close(() => uiActions.openModal({ type: 'create-issue' })),
    },
    {
      id: 'theme',
      group: 'Actions',
      label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      keywords: 'theme dark light mode appearance',
      icon: theme === 'dark' ? Sun : Moon,
      run: close(toggleTheme),
    },
    {
      id: 'view',
      group: 'Actions',
      label: ui.view === 'kanban' ? 'Switch to list view' : 'Switch to kanban view',
      keywords: 'view layout table board',
      icon: ui.view === 'kanban' ? LayoutList : Columns3,
      run: close(() => uiActions.setView(ui.view === 'kanban' ? 'list' : 'kanban')),
    },
    {
      id: 'mode',
      group: 'Actions',
      label: ui.mode === 'sprint' ? 'Go to backlog planning' : 'Go to active sprint',
      keywords: 'backlog sprint planning mode',
      icon: SquareKanban,
      run: close(() => uiActions.setMode(ui.mode === 'sprint' ? 'backlog' : 'sprint')),
    },
    ...(activeSprint
      ? [
          {
            id: 'analytics',
            group: 'Actions' as const,
            label: `Open analytics for ${activeSprint.name}`,
            keywords: 'burndown velocity report chart',
            icon: ChartColumn,
            run: close(() => uiActions.openModal({ type: 'analytics', sprintId: activeSprint.id })),
          },
        ]
      : []),
    {
      id: 'stress',
      group: 'Actions',
      label: 'Generate 500 cards',
      keywords: 'seed stress performance virtualization chaos',
      icon: Sparkles,
      run: close(() => commands.generateStressCards(500)),
    },
    ...(commands.canUndo
      ? [{ id: 'undo', group: 'Actions' as const, label: `Undo ${commands.undoLabel ?? ''}`, icon: Undo2, run: close(commands.undo) }]
      : []),
    ...(commands.canRedo
      ? [{ id: 'redo', group: 'Actions' as const, label: `Redo ${commands.redoLabel ?? ''}`, icon: Redo2, run: close(commands.redo) }]
      : []),
    {
      id: 'bot',
      group: 'Actions',
      label: botEnabled ? 'Stop collaborator bot' : 'Start collaborator bot',
      keywords: 'ava bot simulate collaboration realtime',
      icon: Bot,
      run: close(() => realtimeStore.setBotEnabled(!botEnabled)),
    },
    {
      id: 'reset',
      group: 'Actions',
      label: 'Reset demo data',
      keywords: 'seed restore clear',
      icon: RotateCcw,
      run: close(() => void commands.resetDemoData()),
    },
  ]

  const boards: PaletteItem[] = sortedBoards(data).map((b) => ({
    id: `board-${b.id}`,
    group: 'Boards',
    label: b.name,
    hint: b.id === board.id ? 'Current' : b.key,
    keywords: 'board switch',
    icon: SquareKanban,
    run: close(() => uiActions.setBoard(b.id)),
  }))

  const terms = deferredQuery.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const issueItems: PaletteItem[] = []
  if (terms.length > 0) {
    for (const issue of Object.values(issues)) {
      if (issueItems.length >= MAX_ISSUES) break
      if (issue.archived) continue
      const haystack = `${issue.id} ${issue.title}`.toLowerCase()
      if (!terms.every((t) => haystack.includes(t))) continue
      issueItems.push({
        id: `issue-${issue.id}`,
        group: 'Issues',
        label: issue.title,
        hint: issue.id,
        issue,
        run: close(() => {
          if (issue.boardId !== ui.activeBoardId) uiActions.setBoard(issue.boardId)
          uiActions.openIssue(issue.id)
        }),
      })
    }
  }

  const items = [...actions, ...boards].filter((i) => matches(i, terms)).concat(issueItems)
  const clampedIndex = Math.min(activeIndex, Math.max(0, items.length - 1))
  const active = items[clampedIndex]

  // Keep the highlighted option visible before paint (no flicker when arrowing through long lists).
  useLayoutEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${clampedIndex}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [clampedIndex])

  const groups: Array<{ name: PaletteItem['group']; entries: Array<{ item: PaletteItem; index: number }> }> = []
  items.forEach((item, index) => {
    const last = groups.at(-1)
    if (last?.name === item.group) last.entries.push({ item, index })
    else groups.push({ name: item.group, entries: [{ item, index }] })
  })

  return (
    <div className="flex max-h-[min(560px,70vh)] flex-col">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-4">
        <Search className="size-4 shrink-0 text-fg-subtle" aria-hidden />
        <input
          autoFocus
          data-autofocus
          value={query}
          onChange={(e) => {
            setQuery(e.currentTarget.value)
            setActiveIndex(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActiveIndex((clampedIndex + 1) % Math.max(1, items.length))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActiveIndex((clampedIndex - 1 + items.length) % Math.max(1, items.length))
            } else if (e.key === 'Home') {
              e.preventDefault()
              setActiveIndex(0)
            } else if (e.key === 'End') {
              e.preventDefault()
              setActiveIndex(Math.max(0, items.length - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              active?.run()
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls={listboxId}
          aria-activedescendant={active ? optionId(clampedIndex) : undefined}
          aria-autocomplete="list"
          aria-label="Search commands, boards and issues"
          placeholder="Type a command or search issues…"
          className="h-full flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
        />
        <kbd className="kbd">Esc</kbd>
      </div>

      <ul ref={listRef} id={listboxId} role="listbox" aria-label="Results" className="flex-1 overflow-y-auto p-2">
        {items.length === 0 && (
          <li role="presentation" className="px-3 py-8 text-center text-sm text-fg-muted">
            No results for “{query}”
          </li>
        )}
        {groups.map((group) => (
          <li key={group.name} role="presentation">
            <p className="px-2 pt-2 pb-1 text-[11px] font-medium tracking-wide text-fg-subtle uppercase" aria-hidden>
              {group.name}
            </p>
            <ul role="group" aria-label={group.name}>
              {group.entries.map(({ item, index }) => {
                const Icon = item.icon
                const selected = index === clampedIndex
                return (
                  <li
                    key={item.id}
                    id={optionId(index)}
                    data-index={index}
                    role="option"
                    aria-selected={selected}
                    onMouseMove={() => {
                      if (!selected) setActiveIndex(index)
                    }}
                    onClick={item.run}
                    className={cn(
                      'flex h-9 cursor-pointer items-center gap-3 rounded-md px-2 text-[13px]',
                      selected ? 'bg-accent-soft text-fg' : 'text-fg-muted',
                    )}
                  >
                    {item.issue ? (
                      <PriorityIcon priority={item.issue.priority} className="size-4" />
                    ) : Icon ? (
                      <Icon className="size-4 shrink-0" aria-hidden />
                    ) : null}
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.hint && <span className="shrink-0 font-mono text-[11px] text-fg-subtle">{item.hint}</span>}
                    {selected && <CornerDownLeft className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 items-center gap-3 border-t border-line px-4 py-2 text-[11px] text-fg-subtle">
        <span>
          <kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> navigate
        </span>
        <span>
          <kbd className="kbd">↵</kbd> select
        </span>
        <span className="ml-auto">
          {deferredQuery !== query ? 'Searching…' : `${items.length} result${items.length === 1 ? '' : 's'}`}
        </span>
      </div>
    </div>
  )
}
