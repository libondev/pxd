<script lang="ts" setup>
import type { ComponentValue } from '../../types/shared/props'
import type {
  TraceBarLabelDetails,
  TraceChangeReason,
  TraceEmits,
  TraceProps,
  TraceSpan,
  TraceTick,
} from './types'
import { computed, shallowRef, useSlots, watch } from 'vue'
import { ITEM_LIMIT, treeItems } from '../../agent/items.js'
import {
  barLabelText,
  formatDuration,
  spanPlacement,
  spanRange,
  traceTicks,
} from '../../composables/_internal/trace-time.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { cancelableChangeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useTrace, type TraceFlatRow } from '../../composables/_internal/use-trace.js'
import { useVirtualList } from '../../composables/use-virtual-list.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getUniqueId } from '../../utils/helper.js'
import { isNumber } from '../../utils/is.js'
import PTraceRow from '../_internal/trace-row.vue'

/** A row with everything the template reads precomputed, so a key press costs two rows. */
interface RenderRow extends TraceFlatRow {
  id: string
  start: number
  selected: boolean
  barStart: string
  barSize: string
  barLabel: string
}

defineOptions({
  name: 'PTrace',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<TraceProps>(), {
  data: () => [],
  columns: () => [],
  defaultValue: null,
  defaultExpandedKeys: () => [],
  maxTicks: 6,
  virtual: false,
  itemSize: 32,
  overScan: 4,
  nameLabel: '',
  height: undefined,
  loading: false,
  emptyText: '',
})
const emits = defineEmits<TraceEmits>()

const INDENT = 16

const uid = getUniqueId()

const containerRef = shallowRef<HTMLElement>()
const focused = shallowRef(false)
const internalValue = shallowRef<ComponentValue | null>(props.defaultValue)
const internalExpandedKeys = shallowRef<ComponentValue[]>([...props.defaultExpandedKeys])
const value = computed(() =>
  props.modelValue === undefined ? internalValue.value : props.modelValue,
)
const expandedKeys = computed(() => props.expandedKeys ?? internalExpandedKeys.value)
const range = computed(() => props.range ?? spanRange(props.data))
const cellCount = computed(() => props.columns.length + 1)
/**
 * One set of tracks for the header and every row, written once on the root rather than into
 * each row's inline style.
 */
const containerStyle = computed(() => {
  const height = props.height
  const tracks = [
    'minmax(0, 1fr)',
    ...props.columns.map((column) => column.width ?? 'minmax(0, auto)'),
    'minmax(0, 2fr)',
  ].join(' ')

  return {
    '--trace-columns': tracks,
    ...(height == null ? {} : { height: isNumber(height) ? `${height}px` : height }),
  }
})

const slots = useSlots()

// Without a measurable viewport the virtualizer keeps no row, so the trace would render
// nothing at all rather than the rows in view.
if (props.virtual && props.height == null) {
  console.warn('[pxd] PTrace virtual needs a height: without one no row is rendered.')
}

const configProvider = useConfigProvider()

const formats = computed(() => configProvider.locale.trace)
const ticks = computed<TraceTick[]>(() =>
  traceTicks(range.value, props.maxTicks, formats.value, props.timeFormat),
)

const { rows, active, activeColumn, setActive, reveal, onKeydown, spanOf } = useTrace({
  data: () => props.data,
  expanded: expandedKeys,
  columns: cellCount,
  container: containerRef,
  onExpand: (key, next) => setExpanded(key, next),
  onSelect: (key) => selectRow(key),
  scrollToIndex: (index) => scrollRowIntoView(index),
})

const activeDescendant = computed(() => {
  const row = active.value

  if (!row || !focused.value) {
    return undefined
  }

  // The columns may have shrunk under a cell the keyboard was on.
  const at = Math.min(activeColumn.value, cellCount.value)

  return at === 0 ? rowId(row) : `${rowId(row)}-cell-${at - 1}`
})

const { totalSize, virtualItems, measureElement, scrollToIndex } = useVirtualList(containerRef, {
  dataKey: 'key',
  get enabled() {
    return props.virtual
  },
  get items() {
    return rows.value
  },
  get itemSize() {
    return props.itemSize
  },
  get overScan() {
    return props.overScan
  },
})

const contentStyle = computed(() =>
  props.virtual ? { height: `${totalSize.value}px` } : undefined,
)
const renderRows = computed<RenderRow[]>(() => {
  const shown: (TraceFlatRow & { start: number })[] = props.virtual
    ? virtualItems.value.flatMap((item) => {
        const row = rows.value[item.index]

        return row ? [{ ...row, start: item.start }] : []
      })
    : rows.value.map((row) => ({ ...row, start: 0 }))

  const selected = value.value

  return shown.map((row) => {
    const placement = spanPlacement(row.span, range.value)

    return {
      ...row,
      id: rowId(row),
      selected: selected === row.key,
      barStart: `${placement.start}%`,
      barSize: `${placement.size}%`,
      barLabel: barLabelOf(row.span),
    }
  })
})

useAgentNode({
  name: 'trace',
  items: () =>
    treeItems(props.data, { selected: value.value, expanded: expandedKeys.value }).slice(
      0,
      ITEM_LIMIT,
    ),
  count: () => countSpans(props.data),
  el: () => containerRef.value,
  state: () => ({ value: value.value, expanded: expandedKeys.value.length }),
  actions: {
    setValue: (key) => selectRow(key as ComponentValue),
    expandKey: (key) => setExpanded(key as ComponentValue, true),
    collapseKey: (key) => setExpanded(key as ComponentValue, false),
    expandAll,
    collapseAll,
    reveal: (key) => reveal(key as ComponentValue),
    focus: (key) =>
      key === undefined ? containerRef.value?.focus() : reveal(key as ComponentValue),
  },
})

/**
 * The active row's highlight is a mark on the element, not a prop: a key press must move two
 * rows without rebuilding the rest, which re-rendering every row would.
 */
function rowElement(key: ComponentValue): HTMLElement | null {
  return (
    containerRef.value?.querySelector<HTMLElement>(`[data-trace-row][data-key="${key}"]`) ?? null
  )
}

function syncActiveRow(
  next: ComponentValue | undefined,
  previous: ComponentValue | undefined,
): void {
  if (previous !== undefined) {
    rowElement(previous)?.removeAttribute('data-active')
  }

  if (next !== undefined) {
    rowElement(next)?.setAttribute('data-active', 'true')
  }
}

function refreshActiveRow(): void {
  const container = containerRef.value

  if (!container) {
    return
  }

  container
    .querySelectorAll<HTMLElement>('[data-trace-row][data-active]')
    .forEach((el) => el.removeAttribute('data-active'))

  if (active.value) {
    rowElement(active.value.key)?.setAttribute('data-active', 'true')
  }
}
/**
 * A row's id follows its span, not its place on screen: opening a span inserts rows below it,
 * and an id built from the index would rewrite every row after it.
 */
/** How many spans a trace holds, at every level, for a snapshot's `itemCount`. */
function countSpans(spans: readonly TraceSpan[]): number {
  let count = 0

  const walk = (list: readonly TraceSpan[]) => {
    for (const span of list) {
      count++

      if (span.children?.length) {
        walk(span.children)
      }
    }
  }

  walk(spans)

  return count
}

function rowId(row: TraceFlatRow): string {
  return `${uid}-row-${String(row.key).replace(/[^\w-]/g, '_')}`
}

function barLabelOf(span: TraceSpan): string {
  // Each time reads as its own length, so a 3ms span stays 3ms inside a 10s trace.
  const details: TraceBarLabelDetails = {
    start: formatDuration(span.start, formats.value, range.value),
    duration: formatDuration(span.duration, formats.value, range.value),
  }

  return props.barLabel
    ? props.barLabel(span, details)
    : barLabelText(formats.value, details.start, details.duration)
}

function commitExpanded(next: ComponentValue[]): void {
  internalExpandedKeys.value = next
  emits('update:expanded-keys', next)
}

function setExpanded(key: ComponentValue, next: boolean): void {
  if (expandedKeys.value.includes(key) === next) {
    return
  }

  const span = spanOf(key)

  if (!span) {
    return
  }

  commitExpanded(
    next ? [...expandedKeys.value, key] : expandedKeys.value.filter((other) => other !== key),
  )

  if (next) {
    emits('expand', span)
  } else {
    emits('collapse', span)
  }
}

function selectRow(key: ComponentValue, event?: MouseEvent): void {
  const span = spanOf(key)

  if (!span) {
    return
  }

  if (value.value !== key) {
    // Cancelable: the caller may refuse the write, the way a form validates one.
    const details = cancelableChangeDetailsFor<TraceChangeReason>({ reason: 'item-press' })

    emits('change', key, details)

    if (details.canceled) {
      return
    }

    internalValue.value = key
    emits('update:model-value', key)
  }

  if (event) {
    emits('row-click', span, event)
  }
}

function scrollRowIntoView(index: number): void {
  if (props.virtual) {
    scrollToIndex(index, { align: 'auto', behavior: 'instant' })

    return
  }

  const key = rows.value[index]?.key

  if (key !== undefined) {
    rowElement(key)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }
}

function expandableKeys(): ComponentValue[] {
  const result: ComponentValue[] = []

  const visit = (spans: readonly TraceSpan[]) => {
    for (const span of spans) {
      if (span.children?.length) {
        result.push(span.value)
        visit(span.children)
      }
    }
  }

  visit(props.data)

  return result
}

function expandAll(): void {
  commitExpanded(expandableKeys())
}

function collapseAll(): void {
  commitExpanded([])
}

function onFocus(): void {
  focused.value = true

  if (active.value === undefined && rows.value.length > 0) {
    setActive(rows.value[0].key)
  }
}
/** A press both moves the keyboard there and selects the span, as a row press does. */
/** The props a row takes, so the two branches above differ only in whether they carry slots. */
function rowProps(row: RenderRow) {
  return {
    id: row.id,
    index: row.index,
    span: row.span,
    level: row.level,
    posinset: row.posinset,
    setsize: row.setsize,
    hasChildren: row.hasChildren,
    expanded: row.expanded,
    selected: row.selected,
    barStart: row.barStart,
    barSize: row.barSize,
    barLabel: row.barLabel,
    columns: props.columns,
    indent: INDENT,
    rowClass: props.rowClass,
    cellClass: props.cellClass,
    // The caller's own functions: the same reference on every render, so a row whose props
    // did not change is skipped rather than patched.
    rowSlot: slots.row,
    labelSlot: slots.label,
    cellSlot: slots.cell,
  }
}

function onRowPress(row: TraceFlatRow, event: MouseEvent): void {
  setActive(row.key)
  selectRow(row.key, event)
}

function onIndicatorClick(key: ComponentValue, event: MouseEvent): void {
  event.stopPropagation()
  setExpanded(key, !expandedKeys.value.includes(key))
}

watch(() => active.value?.key, syncActiveRow, { flush: 'post' })
watch(renderRows, refreshActiveRow, { flush: 'post' })

defineExpose({
  focus: () => containerRef.value?.focus(),
  setValue: (key: ComponentValue | null) => {
    if (key !== null) {
      selectRow(key)
    }
  },
  setExpandedKeys: (next: ComponentValue[]) => commitExpanded(next),
  isExpanded: (key: ComponentValue) => expandedKeys.value.includes(key),
  expand: (key: ComponentValue) => setExpanded(key, true),
  collapse: (key: ComponentValue) => setExpanded(key, false),
  toggle: (key: ComponentValue) => setExpanded(key, !expandedKeys.value.includes(key)),
  expandAll,
  collapseAll,
  reveal: (key: ComponentValue) => reveal(key),
  scrollToIndex: (index: number) => scrollRowIntoView(index),
  getVisibleKeys: () => rows.value.map((row) => row.key),
})
</script>

<template>
  <div data-trace class="pxd-trace-root w-full max-w-full">
    <div
      ref="containerRef"
      role="treegrid"
      tabindex="0"
      class="pxd-trace m-0 relative w-full max-w-full overflow-auto rounded-inherit outline-none"
      :class="{ 'min-h-22': loading }"
      :style="containerStyle"
      :aria-busy="loading || undefined"
      :aria-rowcount="rows.length"
      :aria-activedescendant="activeDescendant"
      v-bind="$attrs"
      @keydown="onKeydown"
      @focus="onFocus"
      @blur="focused = false"
    >
      <div
        class="pxd-trace--head top-0 px-2 gap-x-2 text-xs sticky z-1 grid items-center bg-background-100 text-foreground-secondary"
        aria-hidden="true"
      >
        <div class="pxd-trace--head-cell py-1 truncate">
          <slot name="name-header">{{ nameLabel }}</slot>
        </div>

        <div v-for="column in columns" :key="column.key" class="pxd-trace--head-cell py-1 truncate">
          <slot name="column-header" :column="column">{{ column.label }}</slot>
        </div>

        <div class="pxd-trace--head-cell py-1 min-h-5 relative select-none">
          <slot name="axis" :ticks="ticks" :range="range">
            <span
              v-for="tick in ticks"
              :key="tick.time"
              class="pxd-trace--tick absolute whitespace-nowrap"
              :style="{ insetInlineStart: `${tick.position}%` }"
            >
              {{ tick.label }}
            </span>
          </slot>
        </div>
      </div>

      <div class="pxd-trace--content relative" :style="contentStyle">
        <div
          v-for="row in renderRows"
          :key="row.key"
          :ref="virtual ? measureElement : undefined"
          :class="{ 'left-0 top-0 absolute w-full': virtual }"
          :style="virtual ? { transform: `translateY(${row.start}px)` } : undefined"
        >
          <PTraceRow
            v-bind="rowProps(row)"
            @press="onRowPress(row, $event)"
            @toggle="onIndicatorClick(row.key, $event)"
          />
        </div>
      </div>

      <div
        v-if="!rows.length && !loading"
        class="pxd-trace--empty px-2 py-8.5 text-sm text-center text-foreground-secondary"
      >
        <slot name="empty">{{ emptyText }}</slot>
      </div>
    </div>
  </div>
</template>

<style lang="postcss">
.pxd-trace--head,
.pxd-trace--row {
  display: grid;
  grid-template-columns: var(--trace-columns, minmax(0, 1fr) minmax(0, 2fr));
}

.pxd-trace--head {
  position: sticky;
  top: 0;
  z-index: 1;
  background-color: hsl(var(--background-100-value));
}

.pxd-trace--row[data-active] {
  background-color: var(--color-gray-alpha-100);
}

.pxd-trace--name {
  display: flex;
  min-height: 2rem;
}

.pxd-trace--bar-cell {
  min-height: 2rem;
}
</style>
