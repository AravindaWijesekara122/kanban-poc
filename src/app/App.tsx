import { lazy, Suspense, useEffect, useEffectEvent } from 'react'
import { KanbanBoard } from '../features/board/components/KanbanBoard'
import { FilterSummary } from '../features/board/components/FilterSummary'
import { Header } from '../features/board/components/Header'
import { ListView } from '../features/board/components/ListView'
import { Sidebar } from '../features/board/components/Sidebar'
import { useBoardData, useScopedIssues, useUIActions, useUIState } from '../features/board/context/hooks'
import { useBoardCommands } from '../features/board/hooks/useBoardCommands'
import { countActiveFilters, useFilteredIssues } from '../features/board/hooks/useFilteredIssues'
import { CollaboratorBot } from '../features/collaboration/CollaboratorBot'
import { OfflineBanner } from '../features/collaboration/components/OfflineBanner'
import { CreateIssueModal } from '../features/issues/components/CreateIssueModal'
import { BacklogView } from '../features/sprints/components/BacklogView'
import { CompleteSprintModal } from '../features/sprints/components/CompleteSprintModal'
import { CreateSprintModal } from '../features/sprints/components/CreateSprintModal'
import { SprintAnalyticsModal } from '../features/sprints/components/SprintAnalyticsModal'
import { SprintHeader } from '../features/sprints/components/SprintHeader'
import { CrashProbe } from '../shared/components/CrashProbe'
import { DrawerShell } from '../shared/components/DrawerShell'
import { DefaultFallback, ErrorBoundary } from '../shared/components/ErrorBoundary'
import { Modal } from '../shared/components/Modal'
import { DrawerBodySkeleton, PaletteSkeleton } from '../shared/components/Skeletons'
import { useKeyboardShortcuts } from '../shared/hooks/useKeyboardShortcuts'
import { crashStore } from '../shared/lib/crash'
import { cn } from '../shared/lib/utils'
import { AppProviders } from './providers'

const IssueDetailDrawer = lazy(() => import('../features/issues/components/IssueDetailDrawer'))
const CommandPalette = lazy(() => import('../features/command-palette/components/CommandPalette'))

function SprintBoard() {
  const { scoped } = useScopedIssues()
  const { view, filters, query } = useUIState()
  const { issues, isStale } = useFilteredIssues(scoped)
  const filtered = countActiveFilters(filters) > 0 || query.trim() !== ''

  return (
    <>
      <SprintHeader scoped={scoped} />
      <FilterSummary shown={issues.length} total={scoped.length} />
      {/* While the deferred search catches up, the stale results dim instead of blocking input. */}
      <div className={cn('flex min-h-0 flex-1 flex-col transition-opacity duration-150', isStale && 'opacity-60')} aria-busy={isStale}>
        {view === 'kanban' ? <KanbanBoard issues={issues} filtered={filtered} /> : <ListView issues={issues} />}
      </div>
    </>
  )
}

function BoardArea() {
  const { mode } = useUIState()
  return (
    <main id="main" className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Board">
      <CrashProbe zone="board" />
      {mode === 'sprint' ? <SprintBoard /> : <BacklogView />}
    </main>
  )
}

function IssueDrawer() {
  const { selectedIssueId } = useUIState()
  const { closeIssue } = useUIActions()
  if (!selectedIssueId) return null
  return (
    <DrawerShell label={`Issue ${selectedIssueId}`} onClose={closeIssue}>
      <ErrorBoundary
        name="Issue details"
        resetKeys={[selectedIssueId]}
        onReset={() => crashStore.reset('drawer')}
        fallback={(props) => <DefaultFallback {...props} className="flex-1" />}
      >
        <Suspense fallback={<DrawerBodySkeleton />}>
          <IssueDetailDrawer key={selectedIssueId} issueId={selectedIssueId} onClose={closeIssue} />
        </Suspense>
      </ErrorBoundary>
    </DrawerShell>
  )
}

function Modals() {
  const { modal, paletteOpen } = useUIState()
  const { closeModal, setPaletteOpen } = useUIActions()
  const closePalette = () => setPaletteOpen(false)

  return (
    <>
      {modal?.type === 'create-issue' && (
        <CreateIssueModal defaultStatus={modal.defaultStatus} defaultSprintId={modal.defaultSprintId} onClose={closeModal} />
      )}
      {modal?.type === 'create-sprint' && <CreateSprintModal onClose={closeModal} />}
      {modal?.type === 'complete-sprint' && <CompleteSprintModal sprintId={modal.sprintId} onClose={closeModal} />}
      {modal?.type === 'analytics' && <SprintAnalyticsModal sprintId={modal.sprintId} onClose={closeModal} />}
      {paletteOpen && (
        <Modal title="Command palette" size="lg" bare onClose={closePalette}>
          <ErrorBoundary name="Command palette">
            <Suspense fallback={<PaletteSkeleton />}>
              <CommandPalette onClose={closePalette} />
            </Suspense>
          </ErrorBoundary>
        </Modal>
      )}
    </>
  )
}

function useGlobalShortcuts() {
  const { modal, paletteOpen, selectedIssueId, query } = useUIState()
  const ui = useUIActions()
  const commands = useBoardCommands()
  const overlayOpen = modal !== null || paletteOpen

  useKeyboardShortcuts([
    { key: 'k', mod: true, allowInInputs: true, handler: () => ui.setPaletteOpen(!paletteOpen) },
    { key: 'c', enabled: !overlayOpen, handler: () => ui.openModal({ type: 'create-issue' }) },
    { key: 'z', mod: true, shift: true, enabled: !overlayOpen, handler: commands.redo },
    { key: 'y', mod: true, enabled: !overlayOpen, handler: commands.redo },
    { key: 'z', mod: true, shift: false, enabled: !overlayOpen, handler: commands.undo },
    {
      key: 'Escape',
      allowInInputs: true,
      enabled: !overlayOpen && (selectedIssueId !== null || query !== ''),
      handler: () => (selectedIssueId ? ui.closeIssue() : ui.setQuery('')),
    },
  ])
}

/** Deep links: `#ENG-123` opens that issue on load, and the hash follows the open drawer. */
function useIssueHashSync() {
  const { selectedIssueId, activeBoardId } = useUIState()
  const { issues } = useBoardData()
  const ui = useUIActions()

  const openFromHash = useEffectEvent(() => {
    const key = decodeURIComponent(location.hash.slice(1))
    const issue = issues[key]
    if (!issue) return
    if (issue.boardId !== activeBoardId) ui.setBoard(issue.boardId)
    ui.openIssue(issue.id)
  })

  useEffect(() => {
    openFromHash()
    const onHashChange = () => openFromHash()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const next = selectedIssueId ? `#${selectedIssueId}` : ''
    if (location.hash !== next) history.replaceState(null, '', `${location.pathname}${location.search}${next}`)
  }, [selectedIssueId])
}

function Shell() {
  useGlobalShortcuts()
  useIssueHashSync()

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-fg">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-sm shadow focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to board
      </a>
      <ErrorBoundary name="Sidebar" onReset={() => crashStore.reset('sidebar')} className="w-56 border-r border-line">
        <CrashProbe zone="sidebar" />
        <Sidebar />
      </ErrorBoundary>
      <div className="flex min-w-0 flex-1 flex-col">
        <ErrorBoundary name="Header">
          <Header />
        </ErrorBoundary>
        <OfflineBanner />
        <ErrorBoundary name="Board" onReset={() => crashStore.reset('board')}>
          <BoardArea />
        </ErrorBoundary>
      </div>
      <IssueDrawer />
      <Modals />
      <CollaboratorBot />
    </div>
  )
}

export function App() {
  return (
    <AppProviders>
      <Shell />
    </AppProviders>
  )
}
