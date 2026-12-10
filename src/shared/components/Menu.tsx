import { Check, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, type KeyboardEvent } from 'react'
import { useFloatingPosition, type Anchor, type Placement } from '../hooks/useFloatingPosition'
import { cn } from '../lib/utils'
import { Portal } from './Portal'

export type MenuEntry =
  | {
      type?: 'item'
      id: string
      label: string
      icon?: LucideIcon
      hint?: string
      danger?: boolean
      disabled?: boolean
      checked?: boolean
      onSelect: () => void
    }
  | { type: 'separator'; id: string }
  | { type: 'heading'; id: string; label: string }

interface MenuProps {
  anchor: Anchor
  entries: readonly MenuEntry[]
  onClose: () => void
  label: string
  placement?: Placement
}

const ITEM_SELECTOR = '[role^="menuitem"]:not([disabled])'

/** Accessible floating menu (context menus, column menus). Rendered in a portal. */
export function Menu({ anchor, entries, onClose, label, placement }: MenuProps) {
  const ref = useFloatingPosition<HTMLDivElement>(anchor, placement)

  // Remember who had focus and give it back when the menu goes away.
  useLayoutEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    ref.current?.querySelector<HTMLElement>(ITEM_SELECTOR)?.focus({ preventScroll: true })
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [ref])

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (ref.current?.contains(target)) return
      if (anchor.type === 'element' && anchor.ref.current?.contains(target)) return
      onClose()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [anchor, onClose, ref])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? [])]
    const index = items.indexOf(document.activeElement as HTMLElement)
    const focusAt = (i: number) => items[(i + items.length) % items.length]?.focus()
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        focusAt(index + 1)
        break
      case 'ArrowUp':
        e.preventDefault()
        focusAt(index - 1)
        break
      case 'Home':
        e.preventDefault()
        focusAt(0)
        break
      case 'End':
        e.preventDefault()
        focusAt(items.length - 1)
        break
      case 'Escape':
      case 'Tab':
        e.preventDefault()
        e.stopPropagation()
        onClose()
        break
    }
  }

  return (
    <Portal>
      <div
        ref={ref}
        role="menu"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => e.preventDefault()}
        style={{ top: 0, left: 0, visibility: 'hidden' }}
        className="panel fixed z-[60] max-h-[70vh] min-w-52 animate-scale-in overflow-y-auto p-1 outline-none"
      >
        {entries.map((entry) => {
          if (entry.type === 'separator') return <div key={entry.id} role="separator" className="my-1 h-px bg-line" />
          if (entry.type === 'heading')
            return (
              <div key={entry.id} role="presentation" className="px-2 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-fg-subtle uppercase">
                {entry.label}
              </div>
            )
          const Icon = entry.icon
          const checkable = entry.checked !== undefined
          return (
            <button
              key={entry.id}
              type="button"
              role={checkable ? 'menuitemradio' : 'menuitem'}
              aria-checked={checkable ? entry.checked : undefined}
              tabIndex={-1}
              disabled={entry.disabled}
              className={cn('menu-item', entry.danger && 'text-danger')}
              onClick={() => {
                entry.onSelect()
                onClose()
              }}
            >
              {Icon ? <Icon className="size-3.5 shrink-0 opacity-80" aria-hidden /> : checkable && <span className="w-3.5" />}
              <span className="flex-1 truncate">{entry.label}</span>
              {entry.hint && <span className="text-[11px] text-fg-subtle">{entry.hint}</span>}
              {entry.checked && <Check className="size-3.5 text-accent" aria-hidden />}
            </button>
          )
        })}
      </div>
    </Portal>
  )
}
