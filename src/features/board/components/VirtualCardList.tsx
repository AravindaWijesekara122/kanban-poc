import type { ReactNode } from 'react'
import { useVirtualList } from '../../../shared/hooks/useVirtualList'

interface VirtualCardListProps {
  itemIds: readonly string[]
  renderItem: (id: string) => ReactNode
  label: string
}

/** Only the cards in (and slightly around) the viewport are mounted; heights are measured live. */
export function VirtualCardList({ itemIds, renderItem, label }: VirtualCardListProps) {
  const { scrollRef, measureRef, items, totalSize } = useVirtualList({
    keys: itemIds,
    estimateSize: 96,
    gap: 8,
    overscan: 6,
    paddingStart: 8,
  })

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto px-2" role="list" aria-label={label}>
      <div className="relative" style={{ height: totalSize + 8 }}>
        {items.map((item) => (
          <div
            key={item.key}
            ref={measureRef}
            data-virtual-key={item.key}
            role="listitem"
            aria-posinset={item.index + 1}
            aria-setsize={itemIds.length}
            className="absolute inset-x-0"
            style={{ top: item.start }}
          >
            {renderItem(item.key)}
          </div>
        ))}
      </div>
    </div>
  )
}
