import { Pencil, TriangleExclamationPoint } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { readJSON, removeKey, STORAGE_KEYS, writeJSON } from '../../../shared/lib/storage'
import type { Issue } from '../../../shared/types'
import { MarkdownView } from './MarkdownView'

const AUTOSAVE_MS = 1200

function readDraft(issueId: string): string | null {
  const value = readJSON(STORAGE_KEYS.draft(issueId))
  return typeof value === 'string' ? value : null
}

interface EditableDescriptionProps {
  issue: Issue
  onSave: (description: string) => void
}

/**
 * Click-to-edit Markdown description.
 * - Draft is auto-saved to localStorage on an interval while editing; the interval reads the
 *   latest draft through an Effect Event, so typing never restarts the timer.
 * - Saved on blur (leaving the editor) or the Save button; unsaved drafts survive reloads.
 * - If someone else changes the description while you edit, a conflict notice appears.
 */
export function EditableDescription({ issue, onSave }: EditableDescriptionProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [baseline, setBaseline] = useState('')
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null)
  const [restorable, setRestorable] = useState(() => {
    const stored = readDraft(issue.id)
    return stored !== null && stored !== issue.description ? stored : null
  })
  const editorRef = useRef<HTMLDivElement>(null)
  const textareaId = useId()
  const hintId = useId()

  const persistDraft = useEffectEvent(() => {
    if (draft === baseline) return
    writeJSON(STORAGE_KEYS.draft(issue.id), draft)
    setDraftSavedAt(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }))
  })

  useEffect(() => {
    if (!editing) return
    const timer = window.setInterval(() => persistDraft(), AUTOSAVE_MS)
    return () => window.clearInterval(timer)
  }, [editing])

  const start = (initial?: string) => {
    setDraft(initial ?? issue.description)
    setBaseline(issue.description)
    setDraftSavedAt(null)
    setEditing(true)
  }

  const finish = () => {
    if (draft !== issue.description) onSave(draft)
    removeKey(STORAGE_KEYS.draft(issue.id))
    setRestorable(null)
    setEditing(false)
  }

  const cancel = () => {
    removeKey(STORAGE_KEYS.draft(issue.id))
    setRestorable(null)
    setEditing(false)
  }

  const conflict = editing && issue.description !== baseline

  if (!editing) {
    return (
      <div className="space-y-2">
        {restorable !== null && (
          <div role="status" className="flex items-center gap-2 rounded-md bg-warning-soft px-3 py-2 text-xs text-warning">
            <span className="flex-1">You have an unsaved draft from a previous session.</span>
            <button type="button" className="btn btn-sm" onClick={() => start(restorable)}>
              Restore draft
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                removeKey(STORAGE_KEYS.draft(issue.id))
                setRestorable(null)
              }}
            >
              Discard
            </button>
          </div>
        )}
        <div
          className="group relative -mx-2 cursor-text rounded-md px-2 py-1.5 hover:bg-surface-2"
          onClick={(e) => {
            if (!(e.target instanceof HTMLAnchorElement)) start()
          }}
        >
          {issue.description.trim() ? (
            <MarkdownView source={issue.description} />
          ) : (
            <p className="text-[13px] text-fg-subtle">Add a description…</p>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              start()
            }}
            className="btn btn-sm absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            aria-label="Edit description"
          >
            <Pencil className="size-3" aria-hidden />
            Edit
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={editorRef}
      className="space-y-2"
      onBlur={(e) => {
        // Save when focus leaves the editor entirely (not when moving to its own buttons).
        if (!editorRef.current?.contains(e.relatedTarget as Node | null)) finish()
      }}
    >
      {conflict && (
        <div role="alert" className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-xs text-warning">
          <TriangleExclamationPoint className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="flex-1">The description was changed by someone else while you were editing.</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setDraft(issue.description)
              setBaseline(issue.description)
            }}
          >
            Use theirs
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBaseline(issue.description)}>
            Keep mine
          </button>
        </div>
      )}
      <label htmlFor={textareaId} className="sr-only">
        Description (Markdown)
      </label>
      <textarea
        id={textareaId}
        autoFocus
        rows={10}
        value={draft}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            cancel()
          } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault()
            finish()
          }
        }}
        aria-describedby={hintId}
        className="input resize-y font-mono text-xs leading-relaxed"
      />
      <div className="flex items-center gap-2">
        <span id={hintId} className="flex-1 text-[11px] text-fg-subtle">
          Markdown supported · saves on blur · Esc to cancel
          {draftSavedAt && ` · Draft autosaved ${draftSavedAt}`}
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={cancel}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={finish}>
          Save
        </button>
      </div>
    </div>
  )
}
