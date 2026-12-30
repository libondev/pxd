import type { MaybeElementRef } from '../types/shared/utils'
import type { VirtualItem } from '@tanstack/virtual-core'
import type { ComponentPublicInstance, MaybeRefOrGetter, ShallowRef } from 'vue'
import {
  elementScroll,
  observeElementOffset,
  observeElementRect,
  Virtualizer,
} from '@tanstack/virtual-core'
import { nextTick, onMounted, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { getElement } from '../utils/dom.js'
import { isNil } from '../utils/is.js'

export interface VirtualListItem extends VirtualItem {
  key: string | number
}

const DEFAULTS = {
  status: '',
  itemSize: 50,
  overScan: 2,
  columnGap: 0,
  columnCount: 1,
} as const

const EMPTY_ITEMS: VirtualListItem[] = []

export interface VirtualListOptions {
  enabled?: MaybeRefOrGetter<boolean>
  status?: 'loading' | 'finished' | 'error' | ''
  dataKey?: string
  items?: readonly any[]
  itemSize?: number | ((index: number) => number)
  overScan?: number
  columnGap?: number
  columnCount?: number
  scrollPaddingStart?: number
  scrollPaddingEnd?: number
  scrollElement?: MaybeRefOrGetter<HTMLElement | null | undefined>
  onBottom?: () => void | Promise<void>
  bottomThreshold?: number
  growSizer?: (height: number) => void
  onGeometryChange?: () => void
}

export interface VirtualListScrollToOptions {
  behavior?: ScrollBehavior
}

export interface VirtualListScrollSource {
  getOffsetForIndex: (index: number) => number | undefined
  getScrollOffset: () => number | null
  getMaxScrollOffset: () => number
  scrollToIndex: (index: number, options?: VirtualListScrollToOptions) => void
}

export function useVirtualList<Options extends VirtualListOptions>(
  containerRef: MaybeElementRef<HTMLElement>,
  options: Options,
) {
  let cleanup: (() => void) | undefined
  let reachBottomFired = false
  let reportedTotal = -1
  let geometryNotifyQueued = false
  let measureQueued = false
  let flushingMeasure = false
  let measureChanged = false
  let disposed = false

  const pendingMeasure = new Set<HTMLElement>()
  const triggerVersion = shallowRef(0)
  const virtualItems = shallowRef<VirtualListItem[]>(EMPTY_ITEMS)
  const totalSize = shallowRef(0)

  const getEnabled = () => toValue(options.enabled) !== false

  function getItemSize(index: number) {
    const size = options.itemSize
    return typeof size === 'function' ? size(index) : (size ?? DEFAULTS.itemSize)
  }

  function getItemKey(index: number): string | number {
    if (options.dataKey) {
      const key = options.items?.[index]?.[options.dataKey]
      if (!isNil(key)) {
        return key
      }
    }

    return index
  }

  function bumpGeometry(enabled = getEnabled()) {
    const items = enabled ? (virtualizer.getVirtualItems() as VirtualListItem[]) : EMPTY_ITEMS
    const total = enabled ? virtualizer.getTotalSize() : 0

    if (virtualItems.value !== items || totalSize.value !== total) {
      virtualItems.value = items
      totalSize.value = total
      triggerVersion.value++
    }

    if (!options.onGeometryChange || total === reportedTotal) {
      return
    }

    reportedTotal = total
    if (!geometryNotifyQueued) {
      geometryNotifyQueued = true
      void nextTick(() => {
        geometryNotifyQueued = false
        if (!disposed) {
          options.onGeometryChange?.()
        }
      })
    }
  }

  function checkReachBottom() {
    const {
      status = DEFAULTS.status,
      items,
      onBottom,
      itemSize = DEFAULTS.itemSize,
      bottomThreshold,
    } = options

    if (status || items?.length === 0 || !onBottom) {
      return
    }

    const { scrollOffset, scrollRect } = virtualizer
    if (scrollOffset === null || scrollRect === null) {
      return
    }

    const threshold =
      bottomThreshold ?? (typeof itemSize === 'number' ? itemSize : DEFAULTS.itemSize)

    if (scrollOffset + scrollRect.height >= totalSize.value - threshold) {
      if (!reachBottomFired) {
        reachBottomFired = true
        void onBottom()
      }
    } else {
      reachBottomFired = false
    }
  }

  function handleChange() {
    if (!getEnabled()) {
      return
    }

    bumpGeometry(true)
    checkReachBottom()
  }

  const virtualizer = new Virtualizer<HTMLElement, HTMLElement>({
    count: 0,
    getScrollElement: () =>
      getEnabled() ? (toValue(options.scrollElement) ?? toValue(containerRef) ?? null) : null,
    estimateSize: getItemSize,
    getItemKey,
    overscan: options.overScan ?? DEFAULTS.overScan,
    lanes: options.columnCount ?? DEFAULTS.columnCount,
    gap: options.columnGap ?? DEFAULTS.columnGap,
    scrollPaddingStart: options.scrollPaddingStart,
    scrollPaddingEnd: options.scrollPaddingEnd,
    laneAssignmentMode: 'measured',
    // Defer ResizeObserver writes to rAF to avoid "ResizeObserver loop completed" warnings.
    useAnimationFrameWithResizeObserver: true,
    useScrollendEvent: true,
    observeElementRect,
    observeElementOffset,
    scrollToFn: elementScroll,
    onChange: () => {
      if (flushingMeasure) {
        measureChanged = true
        return
      }

      handleChange()
    },
  })

  // Reads the version ref so a caller inside a computed re-runs when rows are measured, and
  // fetches the virtual items eagerly so the first read includes elements measured since then.
  function trackGeometry() {
    void toValue(triggerVersion)
    virtualizer.getVirtualItems()
  }

  const scrollSource: VirtualListScrollSource = {
    getOffsetForIndex(index) {
      trackGeometry()
      return virtualizer.getOffsetForIndex(index, 'start')?.[0]
    },
    getScrollOffset() {
      trackGeometry()
      return virtualizer.scrollOffset
    },
    getMaxScrollOffset() {
      trackGeometry()
      return Math.max(virtualizer.getTotalSize() - (virtualizer.scrollRect?.height ?? 0), 0)
    },
    scrollToIndex(index, scrollOptions) {
      virtualizer.getVirtualItems()
      virtualizer.scrollToIndex(index, { align: 'start', behavior: scrollOptions?.behavior })
    },
  }

  function flushMeasure() {
    if (disposed || pendingMeasure.size === 0) {
      return
    }

    const sizes: Array<[number, number]> = []

    pendingMeasure.forEach((el) => {
      const size = el.offsetHeight
      if (size) {
        sizes.push([virtualizer.indexFromElement(el), size])
      }
    })

    pendingMeasure.clear()

    if (sizes.length === 0) {
      return
    }

    // Grow the sizer before resizeItem so scrollTop corrections are not clamped to the old max.
    if (options.growSizer) {
      let growth = 0

      for (const [index, size] of sizes) {
        growth += size - (virtualizer.itemSizeCache.get(getItemKey(index)) ?? getItemSize(index))
      }

      if (growth > 0) {
        options.growSizer(virtualizer.getTotalSize() + growth)
      }
    }

    flushingMeasure = true
    measureChanged = false

    try {
      for (const [index, size] of sizes) {
        virtualizer.resizeItem(index, size)
      }
    } finally {
      flushingMeasure = false
    }

    if (measureChanged) {
      measureChanged = false
      handleChange()
    }
  }

  function scheduleMeasure() {
    if (measureQueued) {
      return
    }

    measureQueued = true
    void nextTick(() => {
      measureQueued = false
      flushMeasure()
    })
  }

  function measureElement(el: Element | ComponentPublicInstance | null) {
    if (!el) {
      virtualizer.measureElement(null)
      return
    }

    if (!getEnabled()) {
      return
    }

    const htmlEl = getElement(el)
    if (!htmlEl) {
      virtualizer.measureElement(null)
      return
    }

    virtualizer.measureElement(htmlEl)

    // Virtualizer skips ref-time reads while scrolling; batch-measure before paint when pinned.
    if (options.onGeometryChange) {
      pendingMeasure.add(htmlEl)
      scheduleMeasure()
    }
  }

  function teardown() {
    cleanup?.()
    cleanup = undefined
    pendingMeasure.clear()
  }

  function sync() {
    const enabled = getEnabled()

    virtualizer.setOptions({
      ...virtualizer.options,
      count: enabled ? (options.items?.length ?? 0) : 0,
      overscan: options.overScan ?? DEFAULTS.overScan,
      lanes: options.columnCount ?? DEFAULTS.columnCount,
      gap: options.columnGap ?? DEFAULTS.columnGap,
    })

    if (!enabled) {
      teardown()
      bumpGeometry(false)
      return
    }

    virtualizer._willUpdate()

    if (!cleanup) {
      cleanup = virtualizer._didMount()
    }

    bumpGeometry(true)
  }

  const scrollToIndex: typeof virtualizer.scrollToIndex = (...args) => {
    if (getEnabled()) {
      virtualizer.scrollToIndex(...args)
    }
  }

  const scrollToOffset: typeof virtualizer.scrollToOffset = (...args) => {
    if (getEnabled()) {
      virtualizer.scrollToOffset(...args)
    }
  }

  const scrollBy: typeof virtualizer.scrollBy = (...args) => {
    if (getEnabled()) {
      virtualizer.scrollBy(...args)
    }
  }

  watch(
    [
      () => getEnabled(),
      () => (typeof options.itemSize === 'function' ? 'fn' : options.itemSize),
      () => options.dataKey,
      () => options.columnCount,
      () => options.columnGap,
      () => options.overScan,
      () => toValue(options.scrollElement),
      () => options.items,
      () => options.items?.length,
    ],
    sync,
  )

  onMounted(sync)

  onScopeDispose(() => {
    disposed = true
    teardown()
    triggerVersion.value++
  })

  return {
    virtualItems: virtualItems as Readonly<ShallowRef<VirtualListItem[]>>,
    totalSize: totalSize as Readonly<ShallowRef<number>>,
    measureElement,
    scrollToIndex,
    scrollToOffset,
    scrollBy,
    scrollSource,
    getVirtualizer: () => virtualizer,
  }
}
