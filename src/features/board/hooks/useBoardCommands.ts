import { startTransition } from 'react'
import { activityDb } from '../../../shared/api/activityDb'
import { createSeedData, generateStressIssues } from '../../../shared/data/seedData'
import { useAnnouncer, useConfirm, useToast } from '../../../shared/hooks/useFeedback'
import { useSelf } from '../../collaboration/useRealtime'
import { useActiveBoard, useBoardDispatch, useBoardState } from '../context/hooks'

export function useBoardCommands() {
  const { data, undoLabel, redoLabel, canUndo, canRedo } = useBoardState()
  const dispatch = useBoardDispatch()
  const { board, columns, activeSprint } = useActiveBoard()
  const { toast } = useToast()
  const announce = useAnnouncer()
  const confirm = useConfirm()
  const self = useSelf()

  return {
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,

    undo() {
      if (!canUndo) return
      dispatch({ type: 'UNDO' })
      announce(`Undid: ${undoLabel}`)
      toast({ title: `Undid “${undoLabel}”`, action: { label: 'Redo', onClick: () => dispatch({ type: 'REDO' }) }, duration: 3000 })
    },

    redo() {
      if (!canRedo) return
      dispatch({ type: 'REDO' })
      announce(`Redid: ${redoLabel}`)
      toast({ title: `Redid “${redoLabel}”`, action: { label: 'Undo', onClick: () => dispatch({ type: 'UNDO' }) }, duration: 3000 })
    },

    generateStressCards(count = 500) {
      const maxOrderByColumn: Record<string, number> = {}
      for (const issue of Object.values(data.issues)) {
        if (issue.boardId === board.id) maxOrderByColumn[issue.status] = Math.max(maxOrderByColumn[issue.status] ?? 0, issue.order)
      }
      const issues = generateStressIssues({
        board,
        columns,
        sprintId: activeSprint?.id ?? null,
        count,
        maxOrderByColumn,
        actorId: self.userId,
      })
      startTransition(() => dispatch({ type: 'BULK_CREATE_ISSUES', issues }))
      toast({
        tone: 'success',
        title: `Generated ${count} cards on ${board.name}`,
        description: 'Columns over 40 cards are now virtualized.',
        action: { label: 'Undo', onClick: () => dispatch({ type: 'UNDO' }) },
      })
    },

    async resetDemoData() {
      const ok = await confirm({
        title: 'Reset demo data?',
        message: 'All boards, issues, comments and presets are replaced with fresh seed data in every open tab. Undo history is cleared.',
        confirmLabel: 'Reset data',
        tone: 'danger',
      })
      if (!ok) return
      activityDb.clear()
      dispatch({ type: 'REPLACE_DATA', data: createSeedData() })
      toast({ tone: 'success', title: 'Demo data reset' })
    },
  }
}
