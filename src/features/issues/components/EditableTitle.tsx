import { useId, useState } from 'react'
import { issueSchema } from '../../../shared/types/schemas'

interface EditableTitleProps {
  title: string
  onSave: (title: string) => void
}

/** Click-to-edit title; saves on blur or Enter, Escape cancels. */
export function EditableTitle({ title, onSave }: EditableTitleProps) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = useId()

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="-mx-1.5 w-[calc(100%+0.75rem)] rounded-md px-1.5 py-0.5 text-left text-lg leading-snug font-semibold text-fg hover:bg-surface-2"
        aria-label={`Title: ${title}. Activate to edit.`}
      >
        {title}
      </button>
    )
  }

  const commit = (value: string) => {
    const parsed = issueSchema.shape.title.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    if (parsed.data !== title) onSave(parsed.data)
    setError(null)
    setEditing(false)
  }

  return (
    <div>
      <label htmlFor={inputId} className="sr-only">
        Issue title
      </label>
      <textarea
        id={inputId}
        autoFocus
        rows={2}
        defaultValue={title}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => commit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          } else if (e.key === 'Escape') {
            e.stopPropagation()
            setError(null)
            setEditing(false)
          }
        }}
        className="input resize-none text-lg leading-snug font-semibold"
      />
      {error && (
        <p id={errorId} role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}
