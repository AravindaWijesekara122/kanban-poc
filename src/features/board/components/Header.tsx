import { Command, Inbox, LayoutGrid, LoaderCircle, Plus, Redo2, Rows3, SquareKanban, Undo2 } from 'lucide-react'
import { useDeferredValue, useRef, useTransition } from 'react'
import { IconButton } from '../../../shared/components/IconButton'
import { useKeyboardShortcuts } from '../../../shared/hooks/useKeyboardShortcuts'
import { cn, modKeyLabel } from '../../../shared/lib/utils'
import type { Mode, View } from '../../../shared/types'
import { ChaosSimulatorPanel } from '../../collaboration/components/ChaosSimulatorPanel'
import { PresenceAvatars } from '../../collaboration/components/PresenceAvatars'
import { useActiveBoard, useUIActions, useUIState } from '../context/hooks'
import { useBoardCommands } from '../hooks/useBoardCommands'
import { FilterMenu } from './FilterMenu'
import { PresetMenu } from './PresetMenu'
import { SearchInput } from './SearchInput'

function SegmentedNav<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string; icon: typeof LayoutGrid }>
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-8 rounded-md border border-line bg-surface-2 p-0.5">
      {options.map(({ value: v, label: optionLabel, icon: Icon }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors',
            value === v ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
          )}
        >
          <Icon className="size-3.5" aria-hidden />
          <span className="hidden md:inline">{optionLabel}</span>
        </button>
      ))}
    </div>
  )
}

export function Header() {
  const { board } = useActiveBoard()
  const { query, view, mode } = useUIState()
  const ui = useUIActions()
  const commands = useBoardCommands()
  const searchRef = useRef<HTMLInputElement>(null)
  const [isPending, startTransition] = useTransition()
  const deferredQuery = useDeferredValue(query)

  useKeyboardShortcuts([{ key: '/', handler: () => searchRef.current?.focus() }])

  // View and mode switches re-render the whole board area: keep them interruptible.
  const switchView = (next: View) => startTransition(() => ui.setView(next))
  const switchMode = (next: Mode) => startTransition(() => ui.setMode(next))

  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-2">
      <div className="mr-1 flex min-w-0 items-center gap-2">
        <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: board.color }} />
        <h1 className="truncate text-sm font-semibold">{board.name}</h1>
        {isPending && <LoaderCircle className="size-3.5 animate-spin text-fg-subtle" aria-label="Switching view" />}
      </div>

      <SegmentedNav
        label="Planning mode"
        value={mode}
        onChange={switchMode}
        options={[
          { value: 'sprint', label: 'Sprint', icon: SquareKanban },
          { value: 'backlog', label: 'Backlog', icon: Inbox },
        ]}
      />
      {mode === 'sprint' && (
        <SegmentedNav
          label="Layout"
          value={view}
          onChange={switchView}
          options={[
            { value: 'kanban', label: 'Board', icon: LayoutGrid },
            { value: 'list', label: 'List', icon: Rows3 },
          ]}
        />
      )}

      <SearchInput ref={searchRef} value={query} onChange={ui.setQuery} isStale={query !== deferredQuery} />
      <FilterMenu />
      <PresetMenu />

      <div className="ml-auto flex items-center gap-1.5">
        <IconButton
          icon={Undo2}
          label={commands.undoLabel ? `Undo ${commands.undoLabel} (${modKeyLabel}+Z)` : 'Nothing to undo'}
          disabled={!commands.canUndo}
          onClick={commands.undo}
        />
        <IconButton
          icon={Redo2}
          label={commands.redoLabel ? `Redo ${commands.redoLabel} (${modKeyLabel}+Shift+Z)` : 'Nothing to redo'}
          disabled={!commands.canRedo}
          onClick={commands.redo}
        />
        <div className="mx-1 h-5 w-px bg-line" aria-hidden />
        <PresenceAvatars boardId={board.id} />
        <ChaosSimulatorPanel />
        <button type="button" className="btn hidden sm:inline-flex" onClick={() => ui.setPaletteOpen(true)} aria-label="Open command palette">
          <Command className="size-3.5" aria-hidden />
          <kbd className="kbd">{modKeyLabel}K</kbd>
        </button>
        <button type="button" className="btn btn-primary" onClick={() => ui.openModal({ type: 'create-issue' })}>
          <Plus className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">New issue</span>
          <kbd className="kbd hidden border-white/20 bg-white/10 text-on-accent lg:inline-flex">C</kbd>
        </button>
      </div>
    </header>
  )
}
