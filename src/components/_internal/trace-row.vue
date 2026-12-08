<script lang="ts" setup>
import type { ComponentClass } from '../../types/shared/props'
import type { TraceCellScope, TraceColumn, TraceRowScope, TraceSpan } from '../trace/types'
import type { Slot } from 'vue'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import { computed } from 'vue'
import { PSlotRender } from './slot-render.js'

defineOptions({
  name: 'PTraceRow',
  inheritAttrs: false,
})
/**
 * One row, as its own component so Vue skips every row an interaction did not touch: an arrow
 * key changes two rows' props and leaves the rest identical.
 *
 * The caller's slots arrive as plain props rather than as slots of this component. A `v-for`
 * child declared with slot content is compiled with `DYNAMIC_SLOTS`, and `shouldUpdateComponent`
 * then re-renders it whatever its props say — the trap `.agents/guides/pitfalls.md` records.
 * A slot function passed as a prop is the caller's own, so it keeps its identity across the
 * trace's re-renders and lets a row be skipped.
 */
const props = defineProps<{
  id: string
  index: number
  span: TraceSpan
  level: number
  posinset: number
  setsize: number
  hasChildren: boolean
  expanded: boolean
  selected: boolean
  barStart: string
  barSize: string
  barLabel: string
  columns: readonly TraceColumn[]
  indent: number
  rowClass?: ComponentClass
  cellClass?: ComponentClass
  /** The caller's `#row`, `#label` and `#cell`, or undefined when it passed none. */
  rowSlot?: Slot
  labelSlot?: Slot
  cellSlot?: Slot
}>()

const emits = defineEmits<{
  press: [event: MouseEvent]
  toggle: [event: MouseEvent]
}>()

const scope = computed<TraceRowScope>(() => ({
  level: props.level,
  hasChildren: props.hasChildren,
  expanded: props.expanded,
  selected: props.selected,
}))

const placement = computed(() => ({ start: props.barStart, size: props.barSize }))
// Computed, so a row Vue patches for another reason writes no style it already had.
const rowStyle = computed(() => ({
  '--trace-start': props.barStart,
  '--trace-size': props.barSize,
}))

const nameStyle = computed(() => ({ paddingInlineStart: `${(props.level - 1) * props.indent}px` }))

const cellId = (at: number) => `${props.id}-cell-${at}`
</script>

<template>
  <div
    data-trace-row
    :id="id"
    role="row"
    :data-level="level"
    :data-key="span.value"
    :data-branch="hasChildren"
    :data-expanded="expanded"
    :data-selected="selected"
    :aria-level="level"
    :aria-posinset="posinset"
    :aria-setsize="setsize"
    :aria-expanded="hasChildren ? expanded : undefined"
    :aria-selected="selected ? 'true' : undefined"
    :class="[
      'pxd-trace--row px-2 gap-x-2 text-sm rounded-md motion-safe:transition-colors',
      rowClass,
    ]"
    :style="rowStyle"
    @click="emits('press', $event)"
  >
    <div
      role="rowheader"
      class="pxd-trace--name min-h-8 flex items-center truncate"
      :class="cellClass"
      :style="nameStyle"
    >
      <PSlotRender v-if="rowSlot" :render="() => rowSlot!({ span, row: scope, placement })" />
      <template v-else>
        <span
          v-if="hasChildren"
          data-trace-indicator
          tabindex="-1"
          aria-hidden="true"
          class="pxd-trace--indicator size-4 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-sm"
          @click="emits('toggle', $event)"
          @pointerdown.stop
        >
          <IconChevronRight
            aria-hidden="true"
            class="size-3 motion-safe:transition-transform"
            :class="{ 'rotate-90': expanded }"
          />
        </span>
        <span v-else aria-hidden="true" class="size-4 inline-block shrink-0" />

        <span class="pxd-trace--label truncate">
          <PSlotRender v-if="labelSlot" :render="() => labelSlot!({ span, row: scope })" />
          <template v-else>{{ span.label }}</template>
        </span>
      </template>
    </div>

    <div
      v-for="(column, at) in columns"
      :id="cellId(at)"
      :key="column.key"
      role="gridcell"
      class="pxd-trace--cell flex items-center truncate"
      :class="cellClass"
    >
      <PSlotRender
        v-if="cellSlot"
        :render="() => cellSlot!({ column, span, row: scope } satisfies TraceCellScope)"
      />
    </div>

    <div
      :id="cellId(columns.length)"
      role="gridcell"
      data-trace-bar
      :aria-label="barLabel"
      class="pxd-trace--bar-cell min-h-8 relative"
      :class="cellClass"
    >
      <span
        aria-hidden="true"
        class="pxd-trace--bar h-2.5 absolute top-1/2 -translate-y-1/2 rounded-sm bg-blue-700/70 data-[level='1']:bg-blue-800/80"
        :data-level="level"
        :style="{ insetInlineStart: 'var(--trace-start)', width: 'var(--trace-size)' }"
      />
    </div>
  </div>
</template>
