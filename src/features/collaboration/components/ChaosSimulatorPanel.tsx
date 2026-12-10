import { Bot, FlaskConical, Layers, RotateCcw, Skull, Sparkles, WifiOff } from 'lucide-react'
import { useId, useRef, useState, useSyncExternalStore } from 'react'
import { FAILURE_OPTIONS, LATENCY_OPTIONS, networkConfig } from '../../../shared/api/networkConfig'
import { Popover } from '../../../shared/components/Popover'
import { crashStore, type CrashZone } from '../../../shared/lib/crash'
import { cn } from '../../../shared/lib/utils'
import { useBoardCommands } from '../../board/hooks/useBoardCommands'
import { realtimeStore } from '../realtimeStore'
import { useRealtime } from '../useRealtime'

function Segmented<T extends number>({
  label,
  options,
  value,
  format,
  onChange,
}: {
  label: string
  options: readonly T[]
  value: T
  format: (v: T) => string
  onChange: (v: T) => void
}) {
  const labelId = useId()
  return (
    <div>
      <p id={labelId} className="field-label">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-flow-col gap-1 rounded-md border border-line bg-surface-2 p-0.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === value}
            onClick={() => onChange(option)}
            className={cn(
              'h-7 rounded text-xs font-medium tabular-nums transition-colors',
              option === value ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
            )}
          >
            {format(option)}
          </button>
        ))}
      </div>
    </div>
  )
}

function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  const descId = useId()
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <label htmlFor={id} className="text-[13px] font-medium text-fg">
          {label}
        </label>
        <p id={descId} className="text-xs text-fg-subtle">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={descId}
        onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-accent-strong' : 'bg-surface-3')}
      >
        <span className={cn('absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform', checked && 'translate-x-4')} />
      </button>
    </div>
  )
}

const CRASH_ZONES: Array<{ zone: CrashZone; label: string }> = [
  { zone: 'sidebar', label: 'Sidebar' },
  { zone: 'board', label: 'Board' },
  { zone: 'drawer', label: 'Drawer' },
]

export function ChaosSimulatorPanel() {
  const config = useSyncExternalStore(networkConfig.subscribe, networkConfig.get)
  const { botEnabled } = useRealtime()
  const commands = useBoardCommands()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const degraded = config.latency > 600 || config.failureRate > 0 || config.offline

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={cn('btn', degraded && 'border-warning/40 text-warning')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title="Dev / Chaos simulator"
      >
        <FlaskConical className="size-3.5" aria-hidden />
        <span className="hidden lg:inline">Chaos</span>
        {degraded && <span className="size-1.5 animate-pulse-soft rounded-full bg-warning" aria-label="Network degraded" />}
      </button>
      {open && (
        <Popover anchorRef={trigger} onClose={() => setOpen(false)} label="Dev and chaos simulator" placement="bottom-end" className="w-[340px]">
          <div className="border-b border-line px-4 py-3">
            <p className="text-[13px] font-semibold">Dev / Chaos Simulator</p>
            <p className="text-xs text-fg-subtle">Per-tab network conditions to exercise optimistic rollbacks, Suspense and error boundaries.</p>
          </div>
          <div className="space-y-4 px-4 py-3">
            <Segmented
              label="Network latency"
              options={LATENCY_OPTIONS}
              value={config.latency}
              format={(v) => `${v}ms`}
              onChange={(latency) => networkConfig.set({ latency })}
            />
            <Segmented
              label="API failure rate"
              options={FAILURE_OPTIONS}
              value={config.failureRate}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(failureRate) => networkConfig.set({ failureRate })}
            />
            <Toggle
              label="Offline mode"
              description="Queue changes locally and sync on reconnect."
              checked={config.offline}
              onChange={(offline) => networkConfig.set({ offline })}
            />
            <Toggle
              label="Collaborator bot"
              description="“Ava” edits random issues every few seconds."
              checked={botEnabled}
              onChange={(v) => realtimeStore.setBotEnabled(v)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-line px-4 py-3">
            <button type="button" className="btn btn-sm" onClick={() => realtimeStore.requestBotEdit()}>
              <Bot className="size-3.5" aria-hidden />
              Collaborator edit
            </button>
            <button type="button" className="btn btn-sm" onClick={() => commands.generateStressCards(500)}>
              <Layers className="size-3.5" aria-hidden />
              Generate 500
            </button>
          </div>
          <div className="border-t border-line px-4 py-3">
            <p className="field-label flex items-center gap-1">
              <Skull className="size-3" aria-hidden /> Crash a zone (tests Error Boundaries)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {CRASH_ZONES.map(({ zone, label }) => (
                <button key={zone} type="button" className="btn btn-danger btn-sm" onClick={() => crashStore.crash(zone)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
            <span className="flex items-center gap-1 text-[11px] text-fg-subtle">
              {config.offline ? <WifiOff className="size-3" aria-hidden /> : <Sparkles className="size-3" aria-hidden />}
              Open a second tab to see live sync
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void commands.resetDemoData()}>
              <RotateCcw className="size-3.5" aria-hidden />
              Reset data
            </button>
          </div>
        </Popover>
      )}
    </>
  )
}
