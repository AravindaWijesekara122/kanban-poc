import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext, type ThemeValue } from '../context/contexts'
import { STORAGE_KEYS } from '../lib/storage'
import type { Theme } from '../types'

function initialTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEYS.theme)
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme)

  // Layout effect: the class flips before the browser paints, so switching never flashes.
  // (The inline script in index.html covers the very first paint before React loads.)
  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    localStorage.setItem(STORAGE_KEYS.theme, theme)
  }, [theme])

  const value = useMemo<ThemeValue>(
    () => ({ theme, setTheme, toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) }),
    [theme],
  )
  return <ThemeContext value={value}>{children}</ThemeContext>
}
