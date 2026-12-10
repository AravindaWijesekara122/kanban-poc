import { ArrowLeft, ArrowRight, ChevronsLeft, Ellipsis, Gauge, Pencil, Plus, Trash, Zap } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { IconButton } from '../../../shared/components/IconButton'
import { Menu, type MenuEntry } from '../../../shared/components/Menu'
import { useConfirm, useToast } from '../../../shared/hooks/useFeedback'
import { cn, plural } from '../../../shared/lib/utils'
import type { Column } from '../../../shared/types'
import { columnNameSchema } from '../../../shared/types/schemas'
import { useSelf } from '../../collaboration/useRealtime'
import { useActiveBoard, useBoardDispatch, useUIActions } from '../context/hooks'

interface ColumnHeaderProps {
  column: Column
  count: number
  headingId: string
  virtualized: boolean
  isFirst: boolean
  isLast: boolean
  onCollapse: () => void
}

export function ColumnHeader({ column, count, headingId, virtualized, isFirst, isLast, onCollapse }: ColumnHeaderProps) {
  const dispatch = useBoardDispatch()
  const { openModal } = useUIActions()
  const { columns } = useActiveBoard()
  const confirm = useConfirm()
  const { toast } = useToast()
  const self = useSelf()
  const [editing, setEditing] = useState<'name' | 'wip' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const nameInputId = useId()
  const wipInputId = useId()
  const errorId = useId()

  const over = column.wipLimit !== null && count > column.wipLimit
  const atLimit = column.wipLimit !== null && count === column.wipLimit
  const undo = { label: 'Undo', onClick: () => dispatch({ type: 'UNDO' }) }

  const stopEditing = () => {
    setEditing(null)
    setError(null)
  }

  const saveName = (value: string) => {
    const parsed = columnNameSchema.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    if (parsed.data !== column.name) dispatch({ type: 'UPDATE_COLUMN', columnId: column.id, changes: { name: parsed.data } })
    stopEditing()
  }

  const saveWip = (value: string) => {
    const trimmed = value.trim()
    const limit = trimmed === '' ? null : Number(trimmed)
    if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 999)) {
      setError('Use a whole number between 1 and 999, or leave empty for no limit')
      return
    }
    if (limit !== column.wipLimit) dispatch({ type: 'UPDATE_COLUMN', columnId: column.id, changes: { wipLimit: limit } })
    stopEditing()
  }

  const remove = async () => {
    const fallback = columns.find((c) => c.id !== column.id)
    if (!fallback) return
    const ok = await confirm({
      title: `Delete “${column.name}”?`,
      message: `${plural(count, 'issue')} in this sprint view (and any others in this column) will move to “${fallback.name}”. You can undo this.`,
      confirmLabel: 'Delete column',
      tone: 'danger',
    })
    if (!ok) return
    const now = new Date().toISOString()
    dispatch({ type: 'DELETE_COLUMN', columnId: column.id, fallbackColumnId: fallback.id, updatedAt: now, actorId: self.userId })
    toast({ tone: 'success', title: `Deleted column “${column.name}”`, action: undo })
  }

  const entries: MenuEntry[] = [
    { id: 'rename', label: 'Rename', icon: Pencil, onSelect: () => setEditing('name') },
    { id: 'wip', label: 'Set WIP limit…', icon: Gauge, hint: column.wipLimit ? String(column.wipLimit) : 'None', onSelect: () => setEditing('wip') },
    { type: 'separator', id: 's1' },
    { id: 'left', label: 'Move left', icon: ArrowLeft, disabled: isFirst, onSelect: () => dispatch({ type: 'MOVE_COLUMN', columnId: column.id, direction: -1 }) },
    { id: 'right', label: 'Move right', icon: ArrowRight, disabled: isLast, onSelect: () => dispatch({ type: 'MOVE_COLUMN', columnId: column.id, direction: 1 }) },
    { id: 'collapse', label: 'Collapse', icon: ChevronsLeft, onSelect: onCollapse },
    { type: 'separator', id: 's2' },
    { id: 'delete', label: 'Delete column…', icon: Trash, danger: true, disabled: columns.length <= 1, onSelect: () => void remove() },
  ]

  return (
    <div className="border-b border-line">
      <div className="flex h-10 items-center gap-1.5 pr-1.5 pl-3">
        {editing === 'name' ? (
          <>
            <label htmlFor={nameInputId} className="sr-only">
              Column name
            </label>
            <input
              id={nameInputId}
              autoFocus
              defaultValue={column.name}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="input h-7 flex-1 text-[13px] font-semibold"
              onBlur={(e) => saveName(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  stopEditing()
                }
              }}
            />
          </>
        ) : (
          <h2 id={headingId} className="truncate text-[13px] font-semibold text-fg" onDoubleClick={() => setEditing('name')}>
            {column.name}
          </h2>
        )}
        {editing !== 'name' && (
          <span
            className={cn(
              'inline-flex h-5 items-center rounded px-1.5 text-[11px] font-medium tabular-nums',
              over ? 'bg-danger-soft text-danger' : atLimit ? 'bg-warning-soft text-warning' : 'text-fg-subtle',
            )}
            title={column.wipLimit ? `WIP limit ${column.wipLimit}` : undefined}
          >
            {count}
            {column.wipLimit !== null && <span className="opacity-70">&nbsp;/ {column.wipLimit}</span>}
            <span className="sr-only">
              {column.wipLimit !== null
                ? over
                  ? `, over the work-in-progress limit of ${column.wipLimit}`
                  : atLimit
                    ? `, at the work-in-progress limit`
                    : `, limit ${column.wipLimit}`
                : ' issues'}
            </span>
          </span>
        )}
        {virtualized && editing !== 'name' && (
          <span title="Virtualized list (over 40 cards)" className="text-accent">
            <Zap className="size-3" aria-hidden />
            <span className="sr-only">Virtualized</span>
          </span>
        )}
        <span className="flex-1" />
        <IconButton icon={Plus} size="sm" label={`Create issue in ${column.name}`} onClick={() => openModal({ type: 'create-issue', defaultStatus: column.id })} />
        <IconButton
          ref={menuButton}
          icon={Ellipsis}
          size="sm"
          label={`${column.name} column options`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        />
      </div>

      {editing === 'wip' && (
        <div className="px-3 pb-2.5">
          <label htmlFor={wipInputId} className="field-label">
            WIP limit (empty = none)
          </label>
          <div className="flex gap-1.5">
            <input
              id={wipInputId}
              type="number"
              min={1}
              max={999}
              autoFocus
              defaultValue={column.wipLimit ?? ''}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="input h-7"
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveWip(e.currentTarget.value)
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  stopEditing()
                }
              }}
              onBlur={(e) => saveWip(e.currentTarget.value)}
            />
          </div>
        </div>
      )}
      {error && (
        <p id={errorId} role="alert" className="field-error px-3 pb-2">
          {error}
        </p>
      )}

      {menuOpen && (
        <Menu
          anchor={{ type: 'element', ref: menuButton }}
          placement="bottom-end"
          label={`${column.name} column options`}
          entries={entries}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </div>
  )
}
