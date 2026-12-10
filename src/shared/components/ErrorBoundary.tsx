import { RotateCcw, TriangleExclamationPoint } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { cn } from '../lib/utils'

export interface FallbackProps {
  name: string
  error: Error
  reset: () => void
}

interface Props {
  /** Human-readable zone name shown in the fallback ("Sidebar", "Board"…). */
  name: string
  children: ReactNode
  fallback?: (props: FallbackProps) => ReactNode
  onReset?: () => void
  /** When any key changes while in the error state, the boundary resets itself. */
  resetKeys?: readonly unknown[]
  className?: string
}

interface State {
  error: Error | null
}

const keysChanged = (a: readonly unknown[] = [], b: readonly unknown[] = []) =>
  a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]))

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary: ${this.props.name}]`, error, info.componentStack)
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.error && keysChanged(prevProps.resetKeys, this.props.resetKeys)) this.reset()
  }

  reset = () => {
    this.props.onReset?.()
    this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const props: FallbackProps = { name: this.props.name, error, reset: this.reset }
    return this.props.fallback ? this.props.fallback(props) : <DefaultFallback {...props} className={this.props.className} />
  }
}

export function DefaultFallback({ name, error, reset, className }: FallbackProps & { className?: string }) {
  return (
    <div role="alert" className={cn('flex h-full min-h-32 items-center justify-center p-4', className)}>
      <div className="flex max-w-sm flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong bg-surface p-5 text-center">
        <TriangleExclamationPoint className="size-5 text-danger" aria-hidden />
        <p className="text-sm font-semibold text-fg">{name} failed to render</p>
        <p className="text-xs break-words text-fg-muted">{error.message}</p>
        <button type="button" className="btn btn-sm mt-1" onClick={reset}>
          <RotateCcw className="size-3.5" aria-hidden />
          Retry
        </button>
      </div>
    </div>
  )
}
