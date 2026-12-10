import { Bookmark, Command, Inbox, Moon, PanelLeftClose, PanelLeftOpen, SquareKanban, Sun, X } from 'lucide-react'
import { useTransition } from 'react'
import { useTheme } from '../../../shared/hooks/useFeedback'
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery'
import { cn, modKeyLabel } from '../../../shared/lib/utils'
import type { Mode } from '../../../shared/types'
import { useBoardData, useBoardDispatch, useUIActions, useUIState } from '../context/hooks'
import { sortedBoards } from '../context/selectors'

export function Sidebar() {
  const data = useBoardData()
  const dispatch = useBoardDispatch()
  const { activeBoardId, mode, sidebarCollapsed, activePresetId } = useUIState()
  const ui = useUIActions()
  const { theme, toggleTheme } = useTheme()
  const isNarrow = useMediaQuery('(max-width: 960px)')
  const collapsed = sidebarCollapsed || isNarrow
  const [isPending, startTransition] = useTransition()

  const boards = sortedBoards(data)
  const issueCounts: Record<string, number> = {}
  for (const issue of Object.values(data.issues)) {
    if (!issue.archived) issueCounts[issue.boardId] = (issueCounts[issue.boardId] ?? 0) + 1
  }
  const presets = Object.values(data.presets).filter((p) => p.boardId === null || p.boardId === activeBoardId)

  const switchBoard = (boardId: string) => startTransition(() => ui.setBoard(boardId))
  const switchMode = (next: Mode) => startTransition(() => ui.setMode(next))

  const item = (active: boolean) =>
    cn(
      'flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors',
      active ? 'bg-surface-3 font-medium text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
      collapsed && 'justify-center px-0',
    )

  return (
    <nav
      aria-label="Workspace"
      className={cn(
        'flex h-full shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200',
        collapsed ? 'w-14' : 'w-60',
      )}
    >
      <div className={cn('flex h-12 items-center gap-2 border-b border-line px-3', collapsed && 'justify-center px-0')}>
        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-md bg-accent-strong text-[11px] font-bold text-on-accent">
          S
        </span>
        {!collapsed && <span className="flex-1 truncate text-sm font-semibold">Sprintboard</span>}
        {!isNarrow && (
          <button
            type="button"
            onClick={ui.toggleSidebar}
            className={cn('btn btn-ghost btn-icon btn-sm', collapsed && 'hidden')}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="size-4" aria-hidden />
          </button>
        )}
      </div>

      <div className={cn('flex-1 space-y-5 overflow-y-auto p-2 transition-opacity', isPending && 'opacity-60')}>
        <section aria-labelledby="sidebar-boards">
          <h2 id="sidebar-boards" className={cn('mb-1 px-2 text-[11px] font-medium tracking-wide text-fg-subtle uppercase', collapsed && 'sr-only')}>
            Boards
          </h2>
          <ul className="space-y-0.5">
            {boards.map((board) => (
              <li key={board.id}>
                <button
                  type="button"
                  onClick={() => switchBoard(board.id)}
                  aria-current={board.id === activeBoardId ? 'page' : undefined}
                  title={collapsed ? board.name : undefined}
                  className={item(board.id === activeBoardId)}
                >
                  <span
                    aria-hidden
                    className="grid size-5 shrink-0 place-items-center rounded text-[9px] font-bold text-white"
                    style={{ backgroundColor: board.color }}
                  >
                    {board.key.slice(0, 2)}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate text-left">{board.name}</span>
                      <span className="text-[11px] text-fg-subtle tabular-nums">{issueCounts[board.id] ?? 0}</span>
                    </>
                  )}
                  {collapsed && <span className="sr-only">{board.name}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sidebar-views">
          <h2 id="sidebar-views" className={cn('mb-1 px-2 text-[11px] font-medium tracking-wide text-fg-subtle uppercase', collapsed && 'sr-only')}>
            Planning
          </h2>
          <ul className="space-y-0.5">
            {(
              [
                { mode: 'sprint', label: 'Active sprint', icon: SquareKanban },
                { mode: 'backlog', label: 'Backlog & sprints', icon: Inbox },
              ] as const
            ).map(({ mode: m, label, icon: Icon }) => (
              <li key={m}>
                <button
                  type="button"
                  onClick={() => switchMode(m)}
                  aria-current={mode === m ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                  className={item(mode === m)}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className={cn('flex-1 truncate text-left', collapsed && 'sr-only')}>{label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sidebar-presets">
          <h2 id="sidebar-presets" className={cn('mb-1 px-2 text-[11px] font-medium tracking-wide text-fg-subtle uppercase', collapsed && 'sr-only')}>
            Saved filters
          </h2>
          {presets.length === 0 && !collapsed && <p className="px-2 text-xs text-fg-subtle">No presets yet.</p>}
          <ul className="space-y-0.5">
            {presets.map((preset) => (
              <li key={preset.id} className="group relative">
                <button
                  type="button"
                  onClick={() => startTransition(() => ui.applyPreset(preset))}
                  aria-pressed={activePresetId === preset.id}
                  title={collapsed ? preset.name : undefined}
                  className={item(activePresetId === preset.id)}
                >
                  <Bookmark className="size-4 shrink-0" aria-hidden />
                  <span className={cn('flex-1 truncate pr-5 text-left', collapsed && 'sr-only')}>{preset.name}</span>
                </button>
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'DELETE_PRESET', presetId: preset.id })}
                    className="absolute top-1.5 right-1.5 hidden rounded p-0.5 text-fg-subtle group-focus-within:block group-hover:block hover:bg-surface-3 hover:text-fg"
                    aria-label={`Delete preset ${preset.name}`}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className={cn('flex items-center gap-1 border-t border-line p-2', collapsed && 'flex-col')}>
        <button
          type="button"
          className="btn btn-ghost btn-icon btn-sm"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
        </button>
        <button
          type="button"
          className={cn('btn btn-ghost btn-sm flex-1 justify-start', collapsed && 'btn-icon flex-none justify-center')}
          onClick={() => ui.setPaletteOpen(true)}
          aria-label="Open command palette"
        >
          <Command className="size-3.5" aria-hidden />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Commands</span>
              <kbd className="kbd">{modKeyLabel}K</kbd>
            </>
          )}
        </button>
        {collapsed && !isNarrow && (
          <button type="button" onClick={ui.toggleSidebar} className="btn btn-ghost btn-icon btn-sm" aria-label="Expand sidebar" title="Expand sidebar">
            <PanelLeftOpen className="size-4" aria-hidden />
          </button>
        )}
      </div>
    </nav>
  )
}
