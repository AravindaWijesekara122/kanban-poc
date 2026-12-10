import { CloudOff } from 'lucide-react'
import { useEffect, useEffectEvent } from 'react'
import { networkConfig } from '../../../shared/api/networkConfig'
import { useAnnouncer, useToast } from '../../../shared/hooks/useFeedback'
import { plural } from '../../../shared/lib/utils'
import { realtimeStore } from '../realtimeStore'
import { useRealtime } from '../useRealtime'

export function OfflineBanner() {
  const { online, browserOnline, simulatedOffline, pendingCount } = useRealtime()
  const { toast } = useToast()
  const announce = useAnnouncer()

  // Effect Event: the toast/announcer can change identity freely without re-subscribing.
  const onReconnect = useEffectEvent((flushed: number) => {
    const description = flushed > 0 ? `Synced ${plural(flushed, 'queued change')} with other tabs.` : 'You are up to date.'
    toast({ tone: 'success', title: 'Back online', description })
    announce(`Back online. ${description}`)
  })

  useEffect(() => realtimeStore.onReconnect((flushed) => onReconnect(flushed)), [])

  if (online) return null

  return (
    <div role="status" className="flex items-center gap-2 border-b border-warning/30 bg-warning-soft px-4 py-1.5 text-xs text-warning">
      <CloudOff className="size-3.5 shrink-0" aria-hidden />
      <span className="flex-1">
        <strong className="font-semibold">You’re offline{!browserOnline ? '' : ' (simulated)'}.</strong> Changes are saved locally
        {pendingCount > 0 ? ` — ${plural(pendingCount, 'change')} queued` : ''} and will sync automatically when you reconnect.
      </span>
      {simulatedOffline && (
        <button type="button" className="btn btn-sm" onClick={() => networkConfig.set({ offline: false })}>
          Go back online
        </button>
      )}
    </div>
  )
}
