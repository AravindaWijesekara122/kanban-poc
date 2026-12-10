import { LoaderCircle, Search, X } from 'lucide-react'
import { useId, type Ref } from 'react'

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  /** True while the deferred (filtered) render is catching up with the typed value. */
  isStale: boolean
  /** React 19: plain `ref` prop, forwarded to the <input>. */
  ref?: Ref<HTMLInputElement>
}

export function SearchInput({ value, onChange, isStale, ref }: SearchInputProps) {
  const id = useId()
  const hintId = useId()
  return (
    <div className="relative w-full max-w-xs min-w-40">
      <label htmlFor={id} className="sr-only">
        Search issues
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden />
      <input
        ref={ref}
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            if (value) onChange('')
            else e.currentTarget.blur()
          }
        }}
        placeholder="Search title, key, description…"
        aria-describedby={hintId}
        autoComplete="off"
        className="input pr-14 pl-8 [&::-webkit-search-cancel-button]:hidden"
      />
      <span id={hintId} className="sr-only">
        Press slash to focus. Results update as you type.
      </span>
      <span className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
        {isStale && <LoaderCircle className="size-3.5 animate-spin text-fg-subtle" aria-label="Filtering" />}
        {value ? (
          <button type="button" onClick={() => onChange('')} className="rounded p-0.5 text-fg-subtle hover:text-fg" aria-label="Clear search">
            <X className="size-3.5" aria-hidden />
          </button>
        ) : (
          <kbd className="kbd">/</kbd>
        )}
      </span>
    </div>
  )
}
