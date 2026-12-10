import { Plus } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useToast } from '../../../shared/hooks/useFeedback'
import { uid } from '../../../shared/lib/utils'
import { columnNameSchema } from '../../../shared/types/schemas'
import { useActiveBoard, useBoardDispatch } from '../context/hooks'

export function AddColumnForm() {
  const { board, columns } = useActiveBoard()
  const dispatch = useBoardDispatch()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = useId()

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const parsed = columnNameSchema.safeParse(new FormData(e.currentTarget).get('name'))
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    const order = Math.max(0, ...columns.map((c) => c.order)) + 1000
    dispatch({
      type: 'CREATE_COLUMN',
      column: { id: uid('col-'), boardId: board.id, name: parsed.data, category: 'todo', wipLimit: null, order },
    })
    toast({ tone: 'success', title: `Added column “${parsed.data}”`, action: { label: 'Undo', onClick: () => dispatch({ type: 'UNDO' }) } })
    setOpen(false)
    setError(null)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 w-[200px] shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-line-strong px-3 text-xs text-fg-subtle transition-colors hover:border-accent/50 hover:text-fg"
      >
        <Plus className="size-3.5" aria-hidden />
        Add column
      </button>
    )
  }

  return (
    <form onSubmit={submit} className="h-fit w-[240px] shrink-0 rounded-lg border border-line bg-surface p-2.5">
      <label htmlFor={inputId} className="field-label">
        Column name
      </label>
      <input
        id={inputId}
        name="name"
        autoFocus
        autoComplete="off"
        placeholder="e.g. QA"
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setOpen(false)
          }
        }}
      />
      {error && (
        <p id={errorId} role="alert" className="field-error">
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-1.5">
        <button type="submit" className="btn btn-primary btn-sm">
          Add column
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  )
}
