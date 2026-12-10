import type { ReactNode } from 'react'
import { BoardProvider } from '../features/board/context/BoardProvider'
import { OptimisticIssuesProvider } from '../features/board/context/OptimisticIssuesProvider'
import { UIProvider } from '../features/board/context/UIProvider'
import { ConfirmProvider } from '../shared/components/ConfirmProvider'
import { LiveAnnouncerProvider } from '../shared/components/LiveAnnouncer'
import { ThemeProvider } from '../shared/components/ThemeProvider'
import { ToastProvider } from '../shared/components/ToastProvider'

/**
 * Order matters: feedback providers (toasts, announcer, confirm) wrap the data layer so board
 * logic can surface errors; UI state depends on board data; the optimistic overlay needs both.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <LiveAnnouncerProvider>
          <ConfirmProvider>
            <BoardProvider>
              <UIProvider>
                <OptimisticIssuesProvider>{children}</OptimisticIssuesProvider>
              </UIProvider>
            </BoardProvider>
          </ConfirmProvider>
        </LiveAnnouncerProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
