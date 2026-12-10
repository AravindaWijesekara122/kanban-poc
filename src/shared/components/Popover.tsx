import { useEffect, useLayoutEffect, type ReactNode, type RefObject } from 'react'
import { useFloatingPosition, type Placement } from '../hooks/useFloatingPosition'
import { cn } from '../lib/utils'
import { Portal } from './Portal'

interface PopoverProps {
  anchorRef: RefObject<HTMLElement | null>
  onClose: () => void
  label: string
  children: ReactNode
  placement?: Placement
  className?: string
}

/** Non-modal floating panel anchored to a trigger. Closes on outside pointer or Escape. */
export function Popover({ anchorRef, onClose, label, children, placement = 'bottom-start', className }: PopoverProps) {
  const anchor = { type: 'element', ref: anchorRef } as const
  const ref = useFloatingPosition<HTMLDivElement>(anchor, placement)

  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-autofocus], input, button, select')?.focus({ preventScroll: true })
  }, [ref])

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (ref.current?.contains(target) || anchorRef.current?.contains(target)) return
      // Clicks inside other portalled layers (menus, toasts) should not dismiss the popover.
      if (target instanceof Element && target.closest('[role="menu"], [aria-label="Notifications"]')) return
      onClose()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [anchorRef, onClose, ref])

  return (
    <Portal>
      <div
        ref={ref}
        role="dialog"
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
            anchorRef.current?.focus()
          }
        }}
        style={{ top: 0, left: 0, visibility: 'hidden' }}
        className={cn('panel fixed z-[55] animate-scale-in', className)}
      >
        {children}
      </div>
    </Portal>
  )
}
