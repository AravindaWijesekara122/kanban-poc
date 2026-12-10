import { Bookmark, BookmarkPlus, X } from 'lucide-react'
import { startTransition, useId, useRef, useState, type FormEvent } from 'react'
import { Popover } from '../../../shared/components/Popover'
import { useToast } from '../../../shared/hooks/useFeedback'
import { cn, uid } from '../../../shared/lib/utils'
import { presetNameSchema } from '../../../shared/types/schemas'
import { useBoardData, useBoardDispatch, useUIActions, useUIState } from '../context/hooks'
import { countActiveFilters } from '../hooks/useFilteredIssues'

export function PresetMenu() {
  const { presets } = useBoardData()
  const dispatch = useBoardDispatch()
  const { filters, query, activeBoardId, activePresetId } = useUIState()
  const { applyPreset } = useUIActions()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const nameId = useId()
  const errorId = useId()
  const scopeId = useId()

  const visible = Object.values(presets).filter((p) => p.boardId === null || p.boardId === activeBoardId)
  const canSave = countActiveFilters(filters) > 0 || query.trim() !== ''

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const parsed = presetNameSchema.safeParse(form.get('name'))
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    const preset = {
      id: uid('preset-'),
      name: parsed.data,
      boardId: form.get('scope') === 'board' ? activeBoardId : null,
      query,
      filters,
    }
    dispatch({ type: 'SAVE_PRESET', preset })
    applyPreset(preset)
    setError(null)
    e.currentTarget.reset()
    toast({ tone: 'success', title: `Saved preset “${preset.name}”` })
  }

  const active = activePresetId ? presets[activePresetId] : undefined

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={cn('btn', active && 'border-accent/40 text-accent')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Bookmark className="size-3.5" aria-hidden />
        <span className="max-w-28 truncate">{active ? active.name : 'Presets'}</span>
      </button>
      {open && (
        <Popover anchorRef={trigger} onClose={() => setOpen(false)} label="Filter presets" className="w-[300px] p-2">
          <ul className="max-h-60 space-y-0.5 overflow-y-auto">
            {visible.length === 0 && <li className="px-2 py-1.5 text-xs text-fg-subtle">No presets for this board yet.</li>}
            {visible.map((p) => (
              <li key={p.id} className="flex items-center gap-1">
                <button
                  type="button"
                  className="menu-item flex-1"
                  aria-pressed={p.id === activePresetId}
                  onClick={() => {
                    startTransition(() => applyPreset(p))
                    setOpen(false)
                  }}
                >
                  <Bookmark className={cn('size-3.5', p.id === activePresetId ? 'text-accent' : 'text-fg-subtle')} aria-hidden />
                  <span className="flex-1 truncate">{p.name}</span>
                  <span className="text-[11px] text-fg-subtle">{p.boardId ? 'Board' : 'All'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm"
                  aria-label={`Delete preset ${p.name}`}
                  onClick={() => dispatch({ type: 'DELETE_PRESET', presetId: p.id })}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={save} className="mt-2 border-t border-line px-1 pt-2">
            <label htmlFor={nameId} className="field-label">
              Save current filters as…
            </label>
            <div className="flex gap-1.5">
              <input
                id={nameId}
                name="name"
                placeholder={canSave ? 'e.g. My urgent issues' : 'Set a filter or search first'}
                disabled={!canSave}
                autoComplete="off"
                className="input h-7"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={!canSave}>
                <BookmarkPlus className="size-3.5" aria-hidden />
                Save
              </button>
            </div>
            <label htmlFor={scopeId} className="mt-1.5 flex items-center gap-1.5 text-xs text-fg-muted">
              <input id={scopeId} type="checkbox" name="scope" value="board" disabled={!canSave} className="accent-[var(--accent-strong)]" />
              Only show on this board
            </label>
            {error && (
              <p id={errorId} role="alert" className="field-error">
                {error}
              </p>
            )}
          </form>
        </Popover>
      )}
    </>
  )
}
