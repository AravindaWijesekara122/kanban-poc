import { use } from 'react'
import { AnnouncerContext, ConfirmContext, ThemeContext, ToastContext } from '../context/contexts'

function required<T>(value: T | null, name: string): T {
  if (value === null) throw new Error(`${name} must be used inside its provider`)
  return value
}

export const useTheme = () => required(use(ThemeContext), 'useTheme')
export const useToast = () => required(use(ToastContext), 'useToast')
export const useAnnouncer = () => required(use(AnnouncerContext), 'useAnnouncer')
export const useConfirm = () => required(use(ConfirmContext), 'useConfirm')
