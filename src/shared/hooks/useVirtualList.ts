import { useCallback, useMemo, useRef, useState } from 'react'

export interface VirtualItem {
  index: number
  key: string
  start: number
  size: number
}

interface Options {
  keys: readonly string[]
  estimateSize: number
  gap?: number
  overscan?: number
  /** Padding before the first item, inside the scroll container. */
  paddingStart?: number
  enabled?: boolean
}

interface Viewport {
  top: number
  height: number
}

/**
 * Windowed rendering with measured, variable item heights.
 * - `scrollRef` and `measureRef` are React 19 ref callbacks that return cleanups,
 *   so observers are attached/detached with the DOM node itself, not in an effect.
 * - Measurements are batched into one state update per animation frame.
 */
export function useVirtualList({ keys, estimateSize, gap = 0, overscan = 6, paddingStart = 0, enabled = true }: Options) {
  const [viewport, setViewport] = useState<Viewport>({ top: 0, height: 800 })
  const [sizes, setSizes] = useState<ReadonlyMap<string, number>>(() => new Map())
  const pending = useRef(new Map<string, number>())
  const frame = useRef(0)
  const observer = useRef<ResizeObserver | null>(null)
  const scrollEl = useRef<HTMLElement | null>(null)

  const flush = useCallback(() => {
    frame.current = 0
    const batch = pending.current
    if (batch.size === 0) return
    pending.current = new Map()
    setSizes((prev) => {
      let changed = false
      const next = new Map(prev)
      for (const [key, size] of batch) {
        if (prev.get(key) !== size) {
          next.set(key, size)
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [])

  const getObserver = useCallback(() => {
    observer.current ??= new ResizeObserver((entries) => {
      for (const entry of entries) {
        const key = (entry.target as HTMLElement).dataset.virtualKey
        if (key) pending.current.set(key, Math.round(entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height))
      }
      if (!frame.current) frame.current = requestAnimationFrame(flush)
    })
    return observer.current
  }, [flush])

  const scrollRef = useCallback((el: HTMLElement | null) => {
    if (!el) return undefined
    scrollEl.current = el
    let raf = 0
    const read = () => {
      raf = 0
      setViewport((v) => (v.top === el.scrollTop && v.height === el.clientHeight ? v : { top: el.scrollTop, height: el.clientHeight }))
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    read()
    el.addEventListener('scroll', schedule, { passive: true })
    const resize = new ResizeObserver(schedule)
    resize.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('scroll', schedule)
      resize.disconnect()
      scrollEl.current = null
    }
  }, [])

  const measureRef = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return undefined
      const ro = getObserver()
      ro.observe(el)
      return () => ro.unobserve(el)
    },
    [getObserver],
  )

  const layout = useMemo(() => {
    const starts = new Array<number>(keys.length)
    let offset = paddingStart
    for (let i = 0; i < keys.length; i++) {
      starts[i] = offset
      offset += (sizes.get(keys[i]) ?? estimateSize) + gap
    }
    return { starts, totalSize: Math.max(0, offset - gap) + paddingStart }
  }, [keys, sizes, estimateSize, gap, paddingStart])

  const items = useMemo<VirtualItem[]>(() => {
    const count = keys.length
    const sizeOf = (i: number) => sizes.get(keys[i]) ?? estimateSize
    if (!enabled) return keys.map((key, index) => ({ index, key, start: layout.starts[index], size: sizeOf(index) }))
    if (count === 0) return []
    const top = viewport.top
    const bottom = viewport.top + viewport.height
    let lo = 0
    let hi = count - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (layout.starts[mid] + sizeOf(mid) < top) lo = mid + 1
      else hi = mid
    }
    const first = Math.max(0, lo - overscan)
    let last = lo
    while (last < count - 1 && layout.starts[last] < bottom) last++
    last = Math.min(count - 1, last + overscan)
    const out: VirtualItem[] = []
    for (let i = first; i <= last; i++) out.push({ index: i, key: keys[i], start: layout.starts[i], size: sizeOf(i) })
    return out
  }, [enabled, keys, sizes, estimateSize, layout, viewport, overscan])

  const scrollToIndex = useCallback(
    (index: number) => {
      const el = scrollEl.current
      const start = layout.starts[index]
      if (!el || start === undefined) return
      el.scrollTo({ top: Math.max(0, start - el.clientHeight / 3) })
    },
    [layout],
  )

  return { scrollRef, measureRef, items, totalSize: layout.totalSize, scrollToIndex }
}
