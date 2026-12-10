import { useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import { STORAGE_KEYS, writeJSON } from '../../../shared/lib/storage'
import { realtimeStore } from '../../collaboration/realtimeStore'
import { boardReducer, createInitialBoardState } from './boardReducer'
import { BoardDispatchContext, BoardStateContext, type BoardStateValue } from './contexts'

export function BoardProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(boardReducer, undefined, createInitialBoardState)
  const broadcastSeq = useRef(state.seq)
  const latestData = useRef(state.data)

  useEffect(() => realtimeStore.connect(), [])

  useEffect(
    () => realtimeStore.onPatch((patch) => dispatch({ type: 'APPLY_REMOTE_PATCH', patch })),
    [],
  )

  // Broadcast local changes (including undo/redo) to other tabs.
  useEffect(() => {
    const { self } = realtimeStore.getSnapshot()
    for (const entry of state.outbox) {
      if (entry.seq <= broadcastSeq.current) continue
      const actor = entry.actorId ? state.data.users[entry.actorId] : undefined
      realtimeStore.publishPatch(entry.patch, {
        actorId: actor?.id ?? self.userId,
        actorName: actor?.name ?? self.name,
      })
    }
    broadcastSeq.current = state.seq
  }, [state.outbox, state.seq, state.data.users])

  // Persist the normalized store (debounced), and flush synchronously when the tab is hidden.
  useEffect(() => {
    latestData.current = state.data
    const timer = window.setTimeout(() => writeJSON(STORAGE_KEYS.data, state.data), 300)
    return () => window.clearTimeout(timer)
  }, [state.data])

  useEffect(() => {
    const flush = () => writeJSON(STORAGE_KEYS.data, latestData.current)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  const value = useMemo<BoardStateValue>(
    () => ({
      data: state.data,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
      undoLabel: state.past.at(-1)?.label ?? null,
      redoLabel: state.future[0]?.label ?? null,
    }),
    [state.data, state.past, state.future],
  )

  return (
    <BoardDispatchContext value={dispatch}>
      <BoardStateContext value={value}>{children}</BoardStateContext>
    </BoardDispatchContext>
  )
}
