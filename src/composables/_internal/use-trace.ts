import type { TraceSpan } from '../../components/trace/types'
import type { ComponentValue } from '../../types/shared/props'
import type { MaybeElementRef } from '../../types/shared/utils'
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, shallowRef, toValue, watch } from 'vue'
import { createTypeahead, isTypeaheadKey } from '../../utils/_internal/typeahead.js'
import { clampValue } from '../../utils/format.js'
import { createTreeIndex, type TreeIndex, type TreeNodeMeta } from './use-tree.js'

/** One row that shows: a span, with what the treegrid roles need to describe it. */
export interface TraceFlatRow {
  key: ComponentValue
  span: TraceSpan
  /** Its depth, 1 at the top level. */
  level: number
  /** Its place among the rows that show, from 0. */
  index: number
  parentKey?: ComponentValue
  hasChildren: boolean
  expanded: boolean
  /** Its place among its siblings, from 1. */
  posinset: number
  /** How many siblings it has. */
  setsize: number
}

export interface UseTraceOptions {
  data: MaybeRefOrGetter<readonly TraceSpan[]>
  /** The keys whose children show. */
  expanded: MaybeRefOrGetter<readonly ComponentValue[]>
  /** How many cells follow the row's own cell, so Right knows where they end. */
  columns?: MaybeRefOrGetter<number>
  /** The scrolling element, for the page size. */
  container?: MaybeElementRef<HTMLElement>
  /** Opens or closes a span. */
  onExpand?: (key: ComponentValue, next: boolean) => void
  /** Selects a span. */
  onSelect?: (key: ComponentValue) => void
  /** Brings a row into view as the active row moves. */
  scrollToIndex?: (index: number) => void
}

export interface UseTraceReturn {
  /** Every span whose ancestors are all expanded, in reading order. */
  rows: ComputedRef<TraceFlatRow[]>
  rowByKey: ComputedRef<Map<ComponentValue, TraceFlatRow>>
  /** The active row, or undefined before anything focuses. */
  active: ComputedRef<TraceFlatRow | undefined>
  /** 0 while the row itself is active, 1..n for its cells, in order. */
  activeColumn: Readonly<Ref<number>>
  /** Moves the active row, keeping the column where it can. */
  setActive: (key: ComponentValue, column?: number) => void
  /** Expands every ancestor of a span and makes its row active. */
  reveal: (key: ComponentValue) => void
  onKeydown: (event: KeyboardEvent) => void
  /** Every span by value, from the same pass the rows were built in. */
  spanOf: (key: ComponentValue) => TraceSpan | undefined
}

const EMPTY_EXPANDED: readonly ComponentValue[] = []
const DEFAULT_PAGE = 10

/**
 * The flat rows of a trace and the keyboard that walks them: Down and Up move between rows,
 * Right opens a span or enters its cells, Left backs out of them and closes or climbs to the
 * parent, and typing jumps to the next label that starts with the text.
 */
export function useTrace(options: UseTraceOptions): UseTraceReturn {
  // A span's `value`, `label` and `children` are a tree's own field names, so the tree's index
  // serves as it is: parent, depth and where a subtree ends, in one pass.
  const index = computed(() => createTreeIndex(toValue(options.data) ?? []))
  const order = computed(() => traceOrder(index.value))
  const activeKey = shallowRef<ComponentValue>()
  const column = shallowRef(0)
  const typeahead = createTypeahead()
  // The rows on the previous render, so a hidden row can be told from one never shown.
  let shown: readonly TraceFlatRow[] = []

  const rows = computed<TraceFlatRow[]>(() => {
    const { list } = index.value
    const { place, sizeOf } = order.value
    const expanded = new Set(toValue(options.expanded) ?? EMPTY_EXPANDED)
    const result: TraceFlatRow[] = []

    let cursor = 0

    while (cursor < list.length) {
      const meta = list[cursor]
      const open = expanded.has(meta.node.value)

      result.push({
        key: meta.node.value,
        span: meta.node,
        level: meta.depth + 1,
        index: result.length,
        parentKey: meta.parentValue,
        hasChildren: meta.children.length > 0,
        expanded: open,
        posinset: (place.get(meta) ?? 0) + 1,
        setsize: sizeOf(meta),
      })

      cursor++

      if (meta.children.length > 0 && !open) {
        cursor = meta.end
      }
    }

    return result
  })

  const rowByKey = computed(() => new Map(rows.value.map((row) => [row.key, row] as const)))

  // The labels typeahead matches, built once per row set and not on every key press.
  let labelsFor: readonly TraceFlatRow[] | undefined
  let labelsOf: string[] = []
  function labels() {
    if (labelsFor !== rows.value) {
      labelsFor = rows.value
      labelsOf = rows.value.map((row) => String(row.span.label ?? row.key))
    }

    return { labels: labelsOf }
  }

  const active = computed(() =>
    activeKey.value === undefined ? undefined : rowByKey.value.get(activeKey.value),
  )

  /** The active row, or the first, which is where a keyboard lands before anything focuses. */
  const landing = () => active.value ?? rows.value[0]

  function setActive(key: ComponentValue, to = column.value): void {
    const row = rowByKey.value.get(key)

    if (!row) {
      return
    }

    activeKey.value = key
    column.value = Math.min(to, toValue(options.columns) ?? 0)
    options.scrollToIndex?.(row.index)
  }

  function setIndex(at: number, to = column.value): void {
    const row = rows.value[clampValue(at, 0, rows.value.length - 1)]

    if (row) {
      setActive(row.key, to)
    }
  }

  function reveal(key: ComponentValue): void {
    if (!index.value.byValue.has(key)) {
      return
    }

    // A row inside a closed span shows a render later, once the ancestors open. It never showed,
    // so the watch below leaves it to arrive rather than treating it as a row a collapse took.
    column.value = 0
    activeKey.value = key

    for (const ancestor of ancestorsOf(index.value.byValue, key)) {
      options.onExpand?.(ancestor, true)
    }
  }

  /** Moves the active row by a number of rows, clamped: a trace does not wrap around. */
  function step(delta: number): void {
    // A keyboard that has not landed yet enters on the first row rather than stepping off it.
    if (active.value === undefined) {
      setIndex(0, column.value)

      return
    }

    setIndex(active.value.index + delta)
  }

  /** How many rows Page Up and Page Down move: as many as the scroller shows, less one. */
  function pageSize(): number {
    const el = toValue(options.container)
    const row = el?.querySelector<HTMLElement>('[data-trace-row]')
    const height = row?.offsetHeight ?? 0
    const view = el?.clientHeight ?? 0

    return height > 0 && view > height ? Math.floor(view / height) - 1 : DEFAULT_PAGE
  }

  function onKeydown(event: KeyboardEvent): void {
    // A key inside a row's own control, like a link, stays that control's.
    if (event.defaultPrevented || event.altKey || event.target !== toValue(options.container)) {
      return
    }

    const current = landing()
    const cells = toValue(options.columns) ?? 0
    const mod = event.ctrlKey || event.metaKey
    // Space is both a character and the key that activates: it only types while a query runs.
    const typing = isTypeaheadKey(event) && (event.key !== ' ' || typeahead.active())
    let handled = true

    if (typing) {
      // A label per row, on the key that searches only: an arrow key must not pay for a list
      // it never reads.
      const at = typeahead.search(event.key, labels().labels, current?.index ?? 0)

      if (at === -1) {
        return
      }

      setIndex(at, 0)
    } else if (event.key === 'ArrowDown' && !mod) {
      step(1)
    } else if (event.key === 'ArrowUp' && !mod) {
      step(-1)
    } else if (event.key === 'PageDown') {
      step(pageSize())
    } else if (event.key === 'PageUp') {
      step(-pageSize())
    } else if (event.key === 'Home') {
      setIndex(0, mod ? column.value : 0)
    } else if (event.key === 'End') {
      setIndex(rows.value.length - 1, mod ? column.value : 0)
    } else if (event.key === 'ArrowRight' && !mod) {
      // Right opens a closed span, then walks into its cells; past the last it stays.
      if (current?.hasChildren && !current.expanded) {
        options.onExpand?.(current.key, true)
      } else if (column.value < cells) {
        column.value += 1
      }
    } else if (event.key === 'ArrowLeft' && !mod) {
      // Left backs out of the cells, then closes an open span, then climbs to its parent.
      if (column.value > 0) {
        column.value -= 1
      } else if (current?.hasChildren && current.expanded) {
        options.onExpand?.(current.key, false)
      } else if (current?.parentKey !== undefined) {
        setActive(current.parentKey, 0)
      }
    } else if ((event.key === 'Enter' || event.key === ' ') && !mod) {
      if (!current) {
        handled = false
      } else {
        options.onSelect?.(current.key)
      }
    } else {
      handled = false
    }

    if (handled) {
      event.preventDefault()
    }
  }

  // A row a collapse hides gives the active row back to the span that closed it. A row a reveal
  // is still bringing in has never shown, so it is left to arrive.
  watch(rows, (next) => {
    const key = activeKey.value
    const before = shown

    shown = next

    if (key === undefined) {
      return
    }

    if (next.some((row) => row.key === key)) {
      return
    }

    if (!before.some((row) => row.key === key)) {
      return
    }

    column.value = 0
    activeKey.value = ancestorsOf(index.value.byValue, key)[0]
  })

  return {
    rows,
    rowByKey,
    active,
    activeColumn: column,
    setActive,
    reveal,
    onKeydown,
    spanOf: (key) => index.value.byValue.get(key)?.node,
  }
}

/**
 * A span's place on the axis, and its place among its siblings, worked out once per index so a
 * long trace never pays a scan per row.
 */
function traceOrder(index: TreeIndex<TraceSpan>) {
  const roots = index.list.filter((meta) => meta.parentValue === undefined)
  const place = new Map<TreeNodeMeta<TraceSpan>, number>()

  const assign = (metas: readonly TreeNodeMeta<TraceSpan>[]) => {
    metas.forEach((meta, at) => place.set(meta, at))
  }

  assign(roots)

  for (const meta of index.list) {
    if (meta.children.length > 0) {
      assign(meta.children)
    }
  }

  return {
    place,
    sizeOf: (meta: TreeNodeMeta<TraceSpan>) =>
      meta.parentValue === undefined
        ? roots.length
        : (index.byValue.get(meta.parentValue)?.children.length ?? 1),
  }
}

/** Every ancestor of `key`, outermost first. */
function ancestorsOf(byValue: ReadonlyMap<ComponentValue, TreeNodeMeta>, key: ComponentValue) {
  const result: ComponentValue[] = []
  let current = byValue.get(key)?.parentValue

  while (current !== undefined) {
    result.unshift(current)
    current = byValue.get(current)?.parentValue
  }

  return result
}
