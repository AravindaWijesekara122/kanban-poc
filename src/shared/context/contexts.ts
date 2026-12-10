import { createContext } from 'react'
import type { Theme } from '../types'

export interface ThemeValue {
  theme: Theme
  setTheme(theme: Theme): void
  toggleTheme(): void
}
export const ThemeContext = createContext<ThemeValue | null>(null)

export type ToastTone = 'info' | 'success' | 'warning' | 'error'
export interface ToastOptions {
  tone?: ToastTone
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  /** ms; 0 keeps it until dismissed. */
  duration?: number
}
export interface ToastApi {
  toast(options: ToastOptions): string
  dismiss(id: string): void
}
export const ToastContext = createContext<ToastApi | null>(null)

export type Politeness = 'polite' | 'assertive'
export type Announce = (message: string, politeness?: Politeness) => void
export const AnnouncerContext = createContext<Announce | null>(null)

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  tone?: 'danger' | 'default'
}
export type Confirm = (options: ConfirmOptions) => Promise<boolean>
export const ConfirmContext = createContext<Confirm | null>(null)
