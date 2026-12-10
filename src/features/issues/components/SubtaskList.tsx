import { Trash } from 'lucide-react'
import { useId } from 'react'
import { SubmitButton } from '../../../shared/components/SubmitButton'
import { cn } from '../../../shared/lib/utils'
import type { Issue } from '../../../shared/types'
import { useAddSubtaskAction, type IssueActions } from '../actions'

interface SubtaskListProps {
  issue: Issue
  actions: IssueActions
}

export function SubtaskList({ issue, actions }: SubtaskListProps) {
  const [state, formAction] = useAddSubtaskAction(issue)
  const baseId = useId()
  const headingId = useId()
  const inputId = useId()
  const errorId = useId()
  const done = issue.subtasks.filter((s) => s.done).length
  const total = issue.subtasks.length
  const pct = total ? Math.round((done / total) * 100) : 0

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex items-center gap-3">
        <h3 id={headingId} className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
          Subtasks
        </h3>
        <span className="text-xs text-fg-subtle tabular-nums">
          {done}/{total}
        </span>
        <div
          role="progressbar"
          aria-label="Subtask completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3"
        >
          <div className="h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ul className="space-y-0.5">
        {issue.subtasks.map((subtask) => {
          const checkboxId = `${baseId}-${subtask.id}`
          return (
            <li key={subtask.id} className="group flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-surface-2">
              <input
                id={checkboxId}
                type="checkbox"
                checked={subtask.done}
                onChange={() => actions.toggleSubtask(issue, subtask.id)}
                className="size-3.5 accent-[var(--accent-strong)]"
              />
              <label htmlFor={checkboxId} className={cn('flex-1 cursor-pointer text-[13px]', subtask.done && 'text-fg-subtle line-through')}>
                {subtask.title}
              </label>
              <button
                type="button"
                onClick={() => actions.deleteSubtask(issue, subtask.id)}
                className="rounded p-1 text-fg-subtle opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-surface-3 hover:text-danger"
                aria-label={`Delete subtask ${subtask.title}`}
              >
                <Trash className="size-3.5" aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>

      <form action={formAction} className="mt-2 flex gap-1.5">
        <label htmlFor={inputId} className="sr-only">
          New subtask
        </label>
        <input
          key={state.version}
          id={inputId}
          name="title"
          defaultValue={state.draft}
          autoFocus={state.version > 0}
          placeholder="Add a subtask…"
          autoComplete="off"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? errorId : undefined}
          className="input h-7"
        />
        <SubmitButton size="sm" variant="default" pendingLabel="Adding…">
          Add
        </SubmitButton>
      </form>
      {state.error && (
        <p id={errorId} role="alert" className="field-error">
          {state.error}
        </p>
      )}
    </section>
  )
}
