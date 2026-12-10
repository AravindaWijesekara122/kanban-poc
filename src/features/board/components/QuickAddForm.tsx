import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { SubmitButton } from '../../../shared/components/SubmitButton'
import { useQuickAddAction } from '../../issues/actions'

interface QuickAddFormProps {
  boardId: string
  columnId: string
  columnName: string
  sprintId: string | null
}

export function QuickAddForm({ boardId, columnId, columnName, sprintId }: QuickAddFormProps) {
  const [open, setOpen] = useState(false)
  const [state, formAction] = useQuickAddAction(boardId, columnId, sprintId)
  const inputId = useId()
  const errorId = useId()

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-1.5 rounded-b-lg border-t border-line px-3 py-2 text-xs text-fg-subtle transition-colors hover:bg-surface hover:text-fg"
      >
        <Plus className="size-3.5" aria-hidden />
        Add issue
      </button>
    )
  }

  return (
    <form action={formAction} className="border-t border-line p-2">
      <label htmlFor={inputId} className="sr-only">
        New issue title in {columnName}
      </label>
      <input
        key={state.version}
        id={inputId}
        name="title"
        defaultValue={state.draft}
        autoFocus
        autoComplete="off"
        placeholder="Issue title…"
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? errorId : undefined}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setOpen(false)
          }
        }}
        className="input"
      />
      {state.error && (
        <p id={errorId} className="field-error" role="alert">
          {state.error}
        </p>
      )}
      <div className="mt-2 flex items-center gap-1.5">
        <SubmitButton size="sm" pendingLabel="Adding…">
          Add
        </SubmitButton>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <span className="ml-auto text-[11px] text-fg-subtle">↵ to add</span>
      </div>
    </form>
  )
}
