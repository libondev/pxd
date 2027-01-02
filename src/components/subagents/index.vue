<script lang="ts" setup>
import type { ChangeAt } from '../../types/shared/change'
import type { ComponentValue } from '../../types/shared/props'
import type {
  SubagentsHandoffLayout,
  SubagentsLaneLayout,
  SubagentsTaskLayout,
} from '../../utils/_internal/subagents-layout'
import type {
  SubagentsAxisScope,
  SubagentsChangeReason,
  SubagentsEmits,
  SubagentsFooterScope,
  SubagentsHeaderScope,
  SubagentsLaneScope,
  SubagentsProps,
  SubagentsTask,
  SubagentsTaskScope,
  SubagentsTimeChangeReason,
} from './types'
import type { Component } from 'vue'
import { computed, onMounted, shallowRef, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import {
  formatSubagentsTime,
  subagentsChain,
  subagentsLayout,
  subagentsRange,
  subagentsStats,
} from '../../utils/_internal/subagents-layout.js'
import { clampValue } from '../../utils/format.js'

interface BaseTaskEntry {
  layout: SubagentsTaskLayout
  key: string
  label: string
  icons: readonly (string | Component)[]
  selected: boolean
  highlighted: boolean
  style: Record<string, string>
}

interface RenderTaskEntry {
  base: BaseTaskEntry
  hasCursor: boolean
  progress: number
  layout: SubagentsTaskLayout
  scope: SubagentsTaskScope
  key: string
  label: string
  icons: readonly (string | Component)[]
  style: Record<string, string>
  scrim: boolean
  scrimStyle: { clipPath: string } | undefined
}

defineOptions({
  name: 'PSubagents',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SubagentsProps>(), {
  agents: () => [],
  data: () => [],
  heading: undefined,
  defaultValue: null,
  currentTime: undefined,
  defaultCurrentTime: null,
  scrubbable: true,
  range: undefined,
  foldGaps: true,
  mode: 'scroll',
  maxTicks: 5,
  timeFormat: undefined,
  laneHeight: 44,
  animated: true,
  emptyText: '',
})
const emits = defineEmits<SubagentsEmits>()

const DEFAULT_VIEWPORT_WIDTH = 600
const SCROLL_TASK_WIDTH = 160
const AXIS_HEIGHT = 32
const PLOT_PADDING = 8
const DRAG_GAIN = 1.68
const taskEls = new Map<string, HTMLElement>()
const dragOrigin = { pointerId: -1, clientX: 0, scrollLeft: 0, time: 0 }
let scrollDrivenTime: number | null | undefined
let taskRenderCache = new Map<string, RenderTaskEntry>()

const rootRef = shallowRef<HTMLElement>()
const cursorRef = shallowRef<HTMLElement>()
const scrollerRef = shallowRef<HTMLElement>()
const viewportWidth = shallowRef(0)
const internalCurrentTime = shallowRef<number | null>(props.defaultCurrentTime ?? null)
const scrubbing = shallowRef(false)
const rawRange = computed<readonly [number, number]>(
  () => props.range ?? subagentsRange(props.data),
)

const currentTime = computed<number | null>(() =>
  props.currentTime === undefined ? internalCurrentTime.value : props.currentTime,
)
const halfViewport = computed(() => (viewportWidth.value || DEFAULT_VIEWPORT_WIDTH) / 2)

const edgePad = computed(() =>
  props.mode === 'scroll' && currentTime.value != null ? halfViewport.value : 0,
)

const timelineOffset = computed(() => edgePad.value + PLOT_PADDING)

const configProvider = useConfigProvider()

const headerHeading = computed(() => props.heading ?? configProvider.locale.subagents.heading)

const { modelValue: value, change } = useModelValue(props, emits, {
  defaultValue: () => props.defaultValue ?? null,
})

const layout = computed(() => {
  const value = rawRange.value
  const [start, end] = value[0] <= value[1] ? value : [value[1], value[0]]
  const viewportInner = Math.max(
    0,
    (viewportWidth.value || DEFAULT_VIEWPORT_WIDTH) - PLOT_PADDING * 2,
  )
  const width =
    props.mode === 'overview'
      ? viewportInner
      : Math.max(viewportInner, props.data.length * SCROLL_TASK_WIDTH)

  return subagentsLayout({
    agents: props.agents,
    data: props.data,
    range: [start, end],
    width,
    foldGaps: props.foldGaps,
    laneHeight: props.laneHeight,
    maxTicks: props.maxTicks,
    timeFormat: props.timeFormat,
  })
})
const contentWidth = computed(() => layout.value.width + timelineOffset.value * 2)

const showHeader = computed(() => Boolean(layout.value.tasks.length && props.heading !== ''))
const foldedSegments = computed(() =>
  layout.value.segments
    .filter((segment) => segment.folded)
    .map((segment) => {
      const gap = segment.to - segment.from
      const duration = formatSubagentsTime(gap, gap < 1000 ? 1 : 1000)

      return {
        key: `${segment.from}:${segment.to}`,
        x: segment.x,
        width: segment.width,
        text: duration,
        label: configProvider.locale.subagents.foldGap.replace('{duration}', duration),
      }
    }),
)

const overviewCursorLeft = computed(() => {
  const time = currentTime.value

  if (time == null) {
    return PLOT_PADDING
  }

  return PLOT_PADDING + layout.value.xForTime(time)
})

const cursorValueText = computed(() => {
  const time = currentTime.value

  if (time == null) {
    return ''
  }

  return props.timeFormat ? props.timeFormat(time) : formatSubagentsTime(time, layout.value.step)
})

const baseStats = computed(() => subagentsStats(layout.value, null))

const stats = computed(() => ({
  ...baseStats.value,
  elapsed:
    currentTime.value == null
      ? baseStats.value.duration
      : clampValue(currentTime.value - layout.value.range[0], 0, baseStats.value.duration),
}))

const runningText = computed(() =>
  configProvider.locale.subagents.running.replace('{count}', String(baseStats.value.running)),
)

const rangeBadgeText = computed(() => formatRangeDuration(baseStats.value.duration))

const headerScope = computed<SubagentsHeaderScope>(() => ({
  stats: stats.value,
  ticks: layout.value.ticks,
  range: layout.value.range,
  currentTime: currentTime.value,
}))

const axisScope = computed<SubagentsAxisScope>(() => ({
  ticks: layout.value.ticks,
  range: layout.value.range,
  currentTime: currentTime.value,
}))

const chain = computed(() => subagentsChain(layout.value.handoffs, value.value))

const chainActive = computed(() => chain.value.handoffs.size > 0)

const selectedTask = computed<SubagentsTask | null>(
  () => layout.value.tasks.find((item) => item.task.id === value.value)?.task ?? null,
)

const footerScope = computed<SubagentsFooterScope>(() => ({
  stats: stats.value,
  range: layout.value.range,
  currentTime: currentTime.value,
  selectedTask: selectedTask.value,
}))

const baseTasks = computed(() =>
  layout.value.tasks.map((item) => ({
    layout: item,
    key: String(item.task.id),
    label: taskLabel(item.task),
    icons: taskIcons(item.task),
    selected: value.value === item.task.id,
    highlighted: chain.value.tasks.has(item.task.id),
    style: {
      left: `${item.x}px`,
      top: `${item.y}px`,
      width: `${item.width}px`,
      height: `${item.height}px`,
    },
  })),
)

const renderTasks = computed(() => {
  const time = currentTime.value
  const hasCursor = time != null
  const cursorX = hasCursor ? layout.value.xForTime(time) : 0
  const nextCache = new Map<string, RenderTaskEntry>()

  const entries = baseTasks.value.map((base) => {
    const item = base.layout
    const progress =
      hasCursor && item.width > 0 ? clampValue((cursorX - item.x) / item.width, 0, 1) : 0
    const prev = taskRenderCache.get(base.key)

    if (prev && prev.base === base && prev.hasCursor === hasCursor && prev.progress === progress) {
      nextCache.set(base.key, prev)

      return prev
    }

    const scope: SubagentsTaskScope = {
      task: item.task,
      agent: item.agent,
      selected: base.selected,
      highlighted: base.highlighted,
      progress,
    }
    const entry: RenderTaskEntry = {
      base,
      hasCursor,
      progress,
      layout: item,
      scope,
      key: base.key,
      label: base.label,
      icons: base.icons,
      style: base.style,
      scrim: hasCursor && progress < 1,
      scrimStyle:
        hasCursor && progress > 0 ? { clipPath: `inset(0 0 0 ${progress * 100}%)` } : undefined,
    }

    nextCache.set(base.key, entry)

    return entry
  })

  taskRenderCache = nextCache

  return entries
})

const renderHandoffs = computed(() =>
  layout.value.handoffs.map((edge) => ({
    edge,
    active: chain.value.handoffs.has(edge.index),
    inProgress: edge.handoff.to.status === 'pending' || edge.handoff.to.status === 'running',
    label: handoffLabel(edge),
  })),
)

useResizeObserver(scrollerRef, updateViewportWidth)
useAgentNode({
  name: 'subagents',
  el: () => rootRef.value,
  items: () =>
    layout.value.tasks.map((item) => ({
      label: taskLabel(item.task),
      value: item.task.id,
      ...(value.value === item.task.id ? { selected: true } : {}),
    })),
  state: () => ({ value: value.value, currentTime: currentTime.value }),
  actions: {
    setValue: (id) => {
      selectTask(id as ComponentValue, { reason: 'api' })
    },
    setCurrentTime: (time) => {
      setCurrentTime(time as number | null)
    },
    focus: () => cursorRef.value?.focus(),
  },
})

function formatRangeDuration(duration: number): string {
  if (!(duration > 0)) {
    return ''
  }

  if (duration < 1000) {
    return `${Math.round(duration)}ms`
  }

  if (duration < 60_000) {
    return `${Number((duration / 1000).toFixed(1))}s`
  }

  if (duration < 3_600_000) {
    return duration % 60_000 === 0 ? `${duration / 60_000}m` : formatSubagentsTime(duration, 1000)
  }

  return duration % 3_600_000 === 0
    ? `${duration / 3_600_000}h`
    : formatSubagentsTime(duration, 1000)
}

function taskLabel(task: SubagentsTask): string {
  const label = task.label

  return label == null || label === '' ? String(task.id) : String(label)
}

function taskIcons(task: SubagentsTask): readonly (string | Component)[] {
  if (!task.icon) {
    return []
  }

  return Array.isArray(task.icon) ? task.icon : [task.icon]
}

function laneName(agent: SubagentsLaneLayout['agent']) {
  const label = agent.label

  return label == null || label === '' ? agent.id : String(label)
}

function laneScope(lane: SubagentsLaneLayout): SubagentsLaneScope {
  return { agent: lane.agent, index: lane.index }
}

function handoffLabel(edge: SubagentsHandoffLayout): string {
  return configProvider.locale.subagents.handoff
    .replace('{from}', taskLabel(edge.handoff.from))
    .replace('{to}', taskLabel(edge.handoff.to))
}

function updateViewportWidth() {
  const next = scrollerRef.value?.clientWidth ?? 0

  if (next > 0 && next !== viewportWidth.value) {
    viewportWidth.value = next
  }
}

function writeTime(next: number | null, at: ChangeAt<SubagentsTimeChangeReason>) {
  if (next === currentTime.value) {
    return
  }

  if (props.currentTime === undefined) {
    internalCurrentTime.value = next
  }

  emits('update:current-time', next)
  emits('time-change', next, changeDetailsFor(at))
}

function writeScrollTime(next: number) {
  scrollDrivenTime = next
  writeTime(next, { reason: 'drag' })

  if (currentTime.value !== next) {
    scrollDrivenTime = undefined
  }
}

function setCurrentTime(time: number | null) {
  if (time != null) {
    const [start, end] = layout.value.range

    time = clampValue(time, start, end)
  }

  writeTime(time, { reason: 'api' })
}

function scrollLeftForTime(time: number) {
  return clampValue(
    layout.value.xForTime(time) + PLOT_PADDING,
    0,
    layout.value.width + PLOT_PADDING,
  )
}

function timeForScroll(scrollLeft: number) {
  const [start, end] = layout.value.range

  return Math.round(clampValue(layout.value.xToTime(scrollLeft - PLOT_PADDING), start, end))
}

function syncScrollFromTime() {
  const el = scrollerRef.value

  if (!el) {
    return
  }

  if (props.mode === 'overview') {
    if (el.scrollLeft !== 0) {
      el.scrollLeft = 0
    }

    return
  }

  const time = currentTime.value

  if (time == null) {
    return
  }

  const next = scrollLeftForTime(time)

  if (Math.abs(el.scrollLeft - next) > 0.5) {
    el.scrollLeft = next
  }
}

function onScroll() {
  const el = scrollerRef.value

  if (!el || props.mode === 'overview' || currentTime.value == null) {
    return
  }

  const left = el.scrollLeft

  if (Math.abs(left - scrollLeftForTime(currentTime.value)) <= 1) {
    return
  }

  const next = timeForScroll(left)

  if (next !== currentTime.value) {
    writeScrollTime(next)
  }
}

function onAxisClick(event: MouseEvent) {
  if (!props.scrubbable || currentTime.value == null) {
    return
  }

  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const x = clampValue(event.clientX - rect.left, 0, layout.value.width)
  const [start, end] = layout.value.range
  const next = Math.round(clampValue(layout.value.xToTime(x), start, end))

  writeTime(next, { reason: 'item-press', event })
}

function dragCursor(clientX: number) {
  if (props.mode === 'overview') {
    const [start, end] = layout.value.range

    if (!(layout.value.width > 0)) {
      return
    }

    const nextTime = Math.round(
      layout.value.xToTime(layout.value.xForTime(dragOrigin.time) + (clientX - dragOrigin.clientX)),
    )
    const clamped = clampValue(nextTime, start, end)

    if (clamped !== currentTime.value) {
      writeTime(clamped, { reason: 'drag' })
    }

    return
  }

  const el = scrollerRef.value

  if (!el) {
    return
  }

  const nextLeft = clampValue(
    dragOrigin.scrollLeft + (clientX - dragOrigin.clientX) * DRAG_GAIN,
    0,
    layout.value.width + PLOT_PADDING,
  )

  if (Math.abs(el.scrollLeft - nextLeft) > 0.5) {
    el.scrollLeft = nextLeft
  }

  const nextTime = timeForScroll(nextLeft)

  if (nextTime !== currentTime.value) {
    writeScrollTime(nextTime)
  }
}

function onCursorPointerDown(event: PointerEvent) {
  const el = cursorRef.value

  if (!props.scrubbable || event.button !== 0 || !el) {
    return
  }

  event.preventDefault()

  try {
    el.setPointerCapture?.(event.pointerId)
  } catch {}

  dragOrigin.pointerId = event.pointerId
  dragOrigin.clientX = event.clientX
  dragOrigin.scrollLeft = scrollerRef.value?.scrollLeft ?? 0
  dragOrigin.time = currentTime.value ?? layout.value.range[0]
  scrubbing.value = true
}

function onCursorPointerMove(event: PointerEvent) {
  if (!scrubbing.value || event.pointerId !== dragOrigin.pointerId) {
    return
  }

  event.preventDefault()
  dragCursor(event.clientX)
}

function onCursorPointerEnd(event: PointerEvent) {
  if (!scrubbing.value || event.pointerId !== dragOrigin.pointerId) {
    return
  }

  dragCursor(event.clientX)

  try {
    cursorRef.value?.releasePointerCapture?.(event.pointerId)
  } catch {}

  dragOrigin.pointerId = -1
  scrubbing.value = false
}

function onCursorLostPointerCapture(event: PointerEvent) {
  if (dragOrigin.pointerId !== event.pointerId) {
    return
  }

  dragOrigin.pointerId = -1
  scrubbing.value = false
}

function onCursorKeydown(event: KeyboardEvent) {
  if (
    !props.scrubbable ||
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return
  }

  const [start, end] = layout.value.range
  const step = Math.max(1, layout.value.step)
  const base = currentTime.value ?? start
  let next: number

  if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    next = base - step
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    next = base + step
  } else if (event.key === 'Home') {
    next = start
  } else if (event.key === 'End') {
    next = end
  } else {
    return
  }

  event.preventDefault()
  writeTime(clampValue(next, start, end), { reason: 'step-key', event })
}

function clearSelection(at: ChangeAt<SubagentsChangeReason>): boolean {
  if (value.value == null) {
    return false
  }

  return change(null, at)
}

function selectTask(id: ComponentValue, at: ChangeAt<SubagentsChangeReason>): boolean {
  const item = layout.value.tasks.find((entry) => entry.task.id === id)

  if (!item) {
    return false
  }

  if (value.value === id) {
    return true
  }

  return change(id, at)
}

function onPlotClick(event: MouseEvent) {
  if (
    event.target instanceof Element &&
    event.target.closest('.pxd-subagents--task, .pxd-subagents--edge-hit, .pxd-subagents--fold')
  ) {
    return
  }

  clearSelection({ reason: 'outside-press', event })
}

function onRootKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) {
    return
  }

  if (clearSelection({ reason: 'escape-key', event })) {
    event.preventDefault()
  }
}

function onTaskClick(item: SubagentsTaskLayout, event: MouseEvent) {
  if (!selectTask(item.task.id, { reason: 'item-press', event })) {
    return
  }

  emits('task-click', item.task, event)
}

function setTaskElement(el: unknown, id: ComponentValue) {
  const key = String(id)

  if (el instanceof HTMLElement) {
    taskEls.set(key, el)
  } else {
    taskEls.delete(key)
  }
}

function onTaskKeydown(item: SubagentsTaskLayout, event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
    return
  }

  const list = layout.value.tasks
  const at = list.findIndex((entry) => entry.task.id === item.task.id)

  if (at === -1) {
    return
  }

  let next = at

  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    next = Math.max(0, at - 1)
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    next = Math.min(list.length - 1, at + 1)
  } else if (event.key === 'Home') {
    next = 0
  } else if (event.key === 'End') {
    next = list.length - 1
  } else {
    return
  }

  event.preventDefault()

  const target = list[next]

  if (!target || target.task.id === item.task.id) {
    return
  }

  const accepted = selectTask(target.task.id, { reason: 'item-press' })

  if (accepted) {
    taskEls.get(String(target.task.id))?.focus()
  }
}

function onHandoffClick(edge: SubagentsHandoffLayout, event: MouseEvent) {
  emits('handoff-click', edge.handoff, event)
}

function onHandoffKeydown(edge: SubagentsHandoffLayout, event: KeyboardEvent) {
  if (event.key !== 'Enter' && event.key !== ' ') {
    return
  }

  event.preventDefault()
  emits('handoff-click', edge.handoff, event)
}

watch(
  [currentTime, layout, halfViewport, () => props.mode],
  (next, prev) => {
    if (
      next[0] === scrollDrivenTime &&
      next[1] === prev[1] &&
      next[2] === prev[2] &&
      next[3] === prev[3]
    ) {
      scrollDrivenTime = undefined

      return
    }

    scrollDrivenTime = undefined
    syncScrollFromTime()
  },
  { flush: 'post' },
)

onMounted(() => {
  updateViewportWidth()
  syncScrollFromTime()
})

defineExpose({
  focus: () => cursorRef.value?.focus(),
  selectTask: (id: ComponentValue | null) => {
    if (id == null) {
      clearSelection({ reason: 'api' })

      return
    }

    selectTask(id, { reason: 'api' })
  },
  setCurrentTime: (time: number | null) => {
    setCurrentTime(time)
  },
  getHandoffs: () => layout.value.handoffs.map((edge) => edge.handoff),
})
</script>

<template>
  <div
    ref="rootRef"
    data-subagents
    class="pxd-subagents-root w-full max-w-full overflow-clip rounded-xl border border-gray-alpha-200 bg-background-100"
    :data-animated="animated ? undefined : 'false'"
    :data-scrubbing="scrubbing || undefined"
    v-bind="$attrs"
    @keydown="onRootKeydown"
  >
    <div
      v-if="$slots.header || showHeader"
      class="pxd-subagents--header px-4 py-3 border-b border-gray-alpha-100"
    >
      <slot name="header" v-bind="headerScope">
        <div class="gap-3 flex items-center justify-between">
          <div class="gap-2.5 min-w-0 flex items-center">
            <span
              class="pxd-subagents--header-title text-sm font-semibold truncate text-foreground"
            >
              {{ headerHeading }}
            </span>
            <span
              v-if="baseStats.running > 0"
              class="pxd-subagents--header-status gap-1.5 text-xs flex shrink-0 items-center text-foreground-secondary tabular-nums"
            >
              <span class="size-1.5 rounded-full bg-blue-700" aria-hidden="true" />
              {{ runningText }}
            </span>
          </div>
          <span
            v-if="rangeBadgeText"
            class="pxd-subagents--header-range px-2 py-1 text-xs font-medium shrink-0 rounded-md bg-gray-alpha-100 leading-none text-foreground-secondary tabular-nums"
          >
            {{ rangeBadgeText }}
          </span>
        </div>
      </slot>
    </div>

    <div v-if="layout.tasks.length" class="pxd-subagents--frame pb-2 w-full">
      <div class="pxd-subagents--body flex w-full">
        <div class="pxd-subagents--gutter w-36 shrink-0">
          <div :style="{ height: `${AXIS_HEIGHT}px` }" />
          <div
            v-for="lane in layout.lanes"
            :key="lane.agent.id"
            class="pxd-subagents--lane-mark flex items-start"
            :data-color="lane.color"
            :style="{ height: `${lane.height}px` }"
          >
            <div
              class="pxd-subagents--lane-anchor min-w-0 flex w-full items-center"
              :style="{ height: `${Math.max(1, props.laneHeight)}px` }"
            >
              <slot name="lane" v-bind="laneScope(lane)">
                <div
                  class="pxd-subagents--lane-label gap-2.5 pl-4 pr-3 min-w-0 flex flex-1 items-center"
                >
                  <img
                    v-if="typeof lane.agent.icon === 'string'"
                    :src="lane.agent.icon"
                    alt=""
                    class="pxd-subagents--lane-icon size-4 rounded-xs shrink-0 object-cover"
                  />
                  <component
                    :is="lane.agent.icon"
                    v-else-if="lane.agent.icon"
                    class="pxd-subagents--lane-icon size-4 shrink-0"
                  />
                  <span
                    v-else
                    class="pxd-subagents--lane-dot size-2 shrink-0 rounded-full"
                    aria-hidden="true"
                  />
                  <div class="pxd-subagents--lane-meta gap-0.5 min-w-0 flex flex-1 flex-col">
                    <span
                      class="pxd-subagents--lane-name text-sm font-medium leading-tight truncate text-foreground"
                    >
                      {{ laneName(lane.agent) }}
                    </span>
                    <span
                      v-if="lane.agent.description != null && lane.agent.description !== ''"
                      class="pxd-subagents--lane-description text-xs leading-tight truncate text-foreground-secondary"
                    >
                      {{ lane.agent.description }}
                    </span>
                  </div>
                </div>
              </slot>
            </div>
          </div>
        </div>

        <div class="pxd-subagents--viewport min-w-0 relative flex-1">
          <div
            ref="scrollerRef"
            class="pxd-subagents--scroller scrollbar-none w-full overflow-x-auto overflow-y-hidden overscroll-x-contain"
            @scroll.passive="onScroll"
          >
            <div
              class="pxd-subagents--content relative"
              :style="{
                width: `${contentWidth}px`,
                height: `${AXIS_HEIGHT + layout.height}px`,
              }"
            >
              <div
                class="pxd-subagents--timeline top-0 absolute"
                :style="{ left: `${timelineOffset}px`, width: `${layout.width}px` }"
              >
                <div
                  class="pxd-subagents--axis h-8 text-xs relative text-foreground-secondary tabular-nums select-none"
                  :class="{ 'cursor-pointer': scrubbable && currentTime != null }"
                  @click="onAxisClick"
                >
                  <slot name="axis" v-bind="axisScope">
                    <span
                      v-for="tick in layout.ticks"
                      :key="tick.time"
                      class="pxd-subagents--tick bottom-2 absolute leading-none whitespace-nowrap"
                      :class="{
                        '-translate-x-1/2': tick.position > 0 && tick.position < 100,
                        '-translate-x-full': tick.position >= 100,
                      }"
                      :style="{ left: `${tick.position}%` }"
                    >
                      {{ tick.label }}
                    </span>
                  </slot>
                </div>

                <div
                  class="pxd-subagents--plot min-w-0 relative"
                  :style="{ height: `${layout.height}px` }"
                  :data-chained="chainActive || undefined"
                  @click="onPlotClick"
                >
                  <div
                    class="pxd-subagents--grid inset-0 pointer-events-none absolute"
                    aria-hidden="true"
                  >
                    <span
                      v-for="tick in layout.ticks"
                      :key="tick.time"
                      class="pxd-subagents--grid-line top-0 bottom-0 w-0 absolute border-l border-dashed border-gray-alpha-200"
                      :style="{ left: `${tick.position}%` }"
                    />
                    <span
                      v-for="lane in layout.lanes.slice(1)"
                      :key="lane.agent.id"
                      class="pxd-subagents--lane-line inset-x-0 absolute h-px bg-gray-alpha-100"
                      :style="{ top: `${lane.top}px` }"
                    />
                  </div>

                  <svg
                    class="pxd-subagents--edges inset-0 pointer-events-none absolute overflow-visible"
                    :width="layout.width"
                    :height="layout.height"
                    :viewBox="`0 0 ${layout.width} ${layout.height}`"
                  >
                    <g
                      v-for="item in renderHandoffs"
                      :key="item.edge.index"
                      class="pxd-subagents--handoff"
                      :class="{ 'opacity-35': chainActive && !item.active }"
                      :data-color="item.edge.color"
                      :data-kind="item.edge.kind"
                      :data-progress="item.inProgress || undefined"
                      :data-highlighted="item.active || undefined"
                    >
                      <path
                        class="pxd-subagents--edge"
                        :d="item.edge.path"
                        fill="none"
                        aria-hidden="true"
                      />
                      <path
                        class="pxd-subagents--edge-hit cursor-pointer outline-none"
                        :d="item.edge.path"
                        fill="none"
                        tabindex="0"
                        role="button"
                        :aria-label="item.label"
                        @click="onHandoffClick(item.edge, $event)"
                        @keydown="onHandoffKeydown(item.edge, $event)"
                      />
                    </g>
                  </svg>

                  <button
                    v-for="item in renderTasks"
                    :key="item.key"
                    :ref="(el: unknown) => setTaskElement(el, item.layout.task.id)"
                    type="button"
                    class="pxd-subagents--task p-0 absolute flex cursor-pointer items-center overflow-hidden rounded-lg self-focus-ring outline-none select-none"
                    :data-muted="(chainActive && !item.scope.highlighted) || undefined"
                    :data-color="item.layout.color"
                    :data-status="item.layout.task.status"
                    :data-selected="item.scope.selected || undefined"
                    :data-highlighted="item.scope.highlighted || undefined"
                    :data-task="item.key"
                    :aria-pressed="item.scope.selected"
                    :title="item.label"
                    :style="item.style"
                    @click="onTaskClick(item.layout, $event)"
                    @keydown="onTaskKeydown(item.layout, $event)"
                  >
                    <span
                      class="pxd-subagents--task-face gap-1.5 px-2.5 relative flex h-full w-full items-center"
                    >
                      <slot name="task" v-bind="item.scope">
                        <span
                          v-if="item.icons.length"
                          class="pxd-subagents--task-icons gap-1 flex shrink-0 items-center"
                          aria-hidden="true"
                        >
                          <template v-for="(icon, iconIndex) in item.icons" :key="iconIndex">
                            <img
                              v-if="typeof icon === 'string'"
                              :src="icon"
                              alt=""
                              class="size-3.5 shrink-0 object-contain"
                            />
                            <component :is="icon" v-else class="size-3.5 shrink-0" />
                          </template>
                        </span>
                        <span class="pxd-subagents--task-label text-xs font-medium truncate">
                          {{ item.label }}
                        </span>
                      </slot>
                    </span>
                    <span
                      v-if="item.scrim"
                      class="pxd-subagents--task-scrim inset-0 pointer-events-none absolute z-1 rounded-inherit"
                      :style="item.scrimStyle"
                      aria-hidden="true"
                    />
                  </button>

                  <div
                    v-for="fold in foldedSegments"
                    :key="fold.key"
                    class="pxd-subagents--fold pxd-subagents--fold-band top-0 bottom-0 absolute z-3 flex items-center justify-center overflow-hidden select-none"
                    :style="{ left: `${fold.x}px`, width: `${fold.width}px` }"
                    role="img"
                    :aria-label="fold.label"
                    :title="fold.label"
                  >
                    <span
                      class="pxd-subagents--fold-label py-0.5 my-auto text-[10px] leading-none text-foreground-secondary"
                    >
                      {{ fold.text }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            v-if="mode === 'scroll'"
            class="pxd-subagents--edge-fade top-0 bottom-0 left-0 w-6 pointer-events-none absolute z-2"
            aria-hidden="true"
          />

          <div
            v-if="currentTime != null"
            class="pxd-subagents--cursor-layer inset-x-0 top-0 pointer-events-none absolute"
            :style="{ height: `${AXIS_HEIGHT + layout.height}px` }"
          >
            <div
              ref="cursorRef"
              class="pxd-subagents--cursor bottom-0 pointer-events-auto absolute z-4 cursor-ew-resize touch-none"
              :class="{ 'left-1/2': mode === 'scroll' }"
              :style="{
                top: `${AXIS_HEIGHT}px`,
                left: mode === 'overview' ? `${overviewCursorLeft}px` : undefined,
              }"
              :data-scrubbing="scrubbing || undefined"
              :role="scrubbable ? 'slider' : undefined"
              :tabindex="scrubbable ? 0 : undefined"
              :aria-label="scrubbable ? configProvider.locale.subagents.cursor : undefined"
              :aria-valuemin="scrubbable ? layout.range[0] : undefined"
              :aria-valuemax="scrubbable ? layout.range[1] : undefined"
              :aria-valuenow="scrubbable ? (currentTime ?? layout.range[0]) : undefined"
              :aria-valuetext="scrubbable ? cursorValueText : undefined"
              :aria-orientation="scrubbable ? 'horizontal' : undefined"
              @pointerdown="onCursorPointerDown"
              @pointermove="onCursorPointerMove"
              @pointerup="onCursorPointerEnd"
              @pointercancel="onCursorPointerEnd"
              @lostpointercapture="onCursorLostPointerCapture"
              @keydown="onCursorKeydown"
            >
              <span
                class="pxd-subagents--cursor-pill px-2 py-0.5 top-0 font-medium absolute left-1/2 -translate-x-1/2 -translate-y-full rounded-sm border border-blue-400 bg-blue-200 text-[10px] leading-none whitespace-nowrap text-blue-900 tabular-nums select-none"
                aria-hidden="true"
              >
                {{ cursorValueText }}
              </span>
              <span
                class="pxd-subagents--cursor-hit top-0 bottom-0 w-4 absolute left-1/2 -translate-x-1/2"
                aria-hidden="true"
              />
              <span
                class="pxd-subagents--cursor-line top-0 bottom-0 absolute left-1/2 w-px -translate-x-1/2 bg-blue-700/80"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="$slots.footer"
        class="pxd-subagents--footer px-4 py-3 border-t border-gray-alpha-100"
      >
        <slot name="footer" v-bind="footerScope" />
      </div>
    </div>

    <div
      v-else
      class="pxd-subagents--empty px-3 py-8 text-sm text-center text-foreground-secondary"
    >
      <slot name="empty">{{ emptyText }}</slot>
    </div>
  </div>
</template>

<style lang="postcss">
.pxd-subagents-root[data-scrubbing] {
  cursor: ew-resize;
}

.pxd-subagents-root[data-scrubbing] .pxd-subagents--task,
.pxd-subagents-root[data-scrubbing] .pxd-subagents--edge-hit {
  cursor: ew-resize;
}

.pxd-subagents-root [data-color='blue'] {
  --subagents-accent: var(--color-blue-700-value);
  --subagents-surface: var(--color-blue-200-value);
  --subagents-surface-end: var(--color-blue-300-value);
  --subagents-border: var(--color-blue-500-value);
  --subagents-text: var(--color-blue-900-value);
}

.pxd-subagents-root [data-color='purple'] {
  --subagents-accent: var(--color-purple-700-value);
  --subagents-surface: var(--color-purple-200-value);
  --subagents-surface-end: var(--color-purple-300-value);
  --subagents-border: var(--color-purple-500-value);
  --subagents-text: var(--color-purple-900-value);
}

.pxd-subagents-root [data-color='teal'] {
  --subagents-accent: var(--color-teal-700-value);
  --subagents-surface: var(--color-teal-200-value);
  --subagents-surface-end: var(--color-teal-300-value);
  --subagents-border: var(--color-teal-500-value);
  --subagents-text: var(--color-teal-900-value);
}

.pxd-subagents-root [data-color='green'] {
  --subagents-accent: var(--color-green-700-value);
  --subagents-surface: var(--color-green-200-value);
  --subagents-surface-end: var(--color-green-300-value);
  --subagents-border: var(--color-green-500-value);
  --subagents-text: var(--color-green-900-value);
}

.pxd-subagents-root [data-color='amber'] {
  --subagents-accent: var(--color-amber-700-value);
  --subagents-surface: var(--color-amber-200-value);
  --subagents-surface-end: var(--color-amber-300-value);
  --subagents-border: var(--color-amber-500-value);
  --subagents-text: var(--color-amber-900-value);
}

.pxd-subagents-root [data-color='red'] {
  --subagents-accent: var(--color-red-700-value);
  --subagents-surface: var(--color-red-200-value);
  --subagents-surface-end: var(--color-red-300-value);
  --subagents-border: var(--color-red-500-value);
  --subagents-text: var(--color-red-900-value);
}

.pxd-subagents-root [data-color='pink'] {
  --subagents-accent: var(--color-pink-700-value);
  --subagents-surface: var(--color-pink-200-value);
  --subagents-surface-end: var(--color-pink-300-value);
  --subagents-border: var(--color-pink-500-value);
  --subagents-text: var(--color-pink-900-value);
}

.pxd-subagents-root [data-color='gray'] {
  --subagents-accent: var(--color-gray-700-value);
  --subagents-surface: var(--color-gray-100-value);
  --subagents-surface-end: var(--color-gray-200-value);
  --subagents-border: var(--color-gray-400-value);
  --subagents-text: var(--color-gray-900-value);
}

.pxd-subagents--frame {
  container-type: inline-size;
}

@container (inline-size < 480px) {
  .pxd-subagents--gutter {
    width: 7rem;
  }

  .pxd-subagents--lane-label {
    gap: 0.5rem;
    padding-left: 0.75rem;
    padding-right: 0.5rem;
  }
}

.pxd-subagents--plot {
  contain: layout style;
}

.pxd-subagents--lane-dot {
  background-color: hsl(var(--subagents-accent));
}

.pxd-subagents--lane-icon {
  color: hsl(var(--subagents-text));
}

.pxd-subagents--edge-fade {
  background: linear-gradient(to right, var(--color-background-100), transparent);
}

.pxd-subagents--fold-band {
  background:
    repeating-linear-gradient(135deg, transparent 0 4px, var(--color-gray-alpha-300) 4px 5px),
    var(--color-background-100);
  border-left: 1px dashed var(--color-gray-alpha-500);
  border-right: 1px dashed var(--color-gray-alpha-500);
}

.pxd-subagents--fold-label {
  writing-mode: vertical-rl;
  text-orientation: mixed;
}

.pxd-subagents--task {
  color: hsl(var(--subagents-text));
  border: 1px solid color-mix(in srgb, hsl(var(--subagents-border)) 70%, transparent);
  background: linear-gradient(
    90deg,
    hsl(var(--subagents-surface)),
    hsl(var(--subagents-surface-end))
  );
  transition:
    background-color var(--duration) var(--timing-function),
    border-color var(--duration) var(--timing-function),
    box-shadow var(--duration) var(--timing-function),
    color var(--duration) var(--timing-function),
    opacity var(--duration) var(--timing-function);
}

.pxd-subagents--task:hover {
  z-index: 2;
  border-color: hsl(var(--subagents-accent));
  box-shadow: 0 0 0 2px color-mix(in srgb, hsl(var(--subagents-accent)) 20%, transparent);
}

.pxd-subagents--task[data-status='running'],
.pxd-subagents--task[data-status='running']:hover {
  border-color: transparent;
}

.pxd-subagents--task[data-status='running']:hover {
  box-shadow: 0 0 0 1.5px color-mix(in srgb, hsl(var(--subagents-accent)) 65%, transparent);
}

.pxd-subagents--task[data-status='completed'] {
  color: var(--color-gray-900);
  border-color: var(--color-gray-100);
  background: var(--color-gray-100);
}

.pxd-subagents--task[data-status='completed']:hover {
  color: var(--color-foreground);
  border-color: var(--color-gray-alpha-500);
  background: var(--color-gray-500);
  box-shadow: none;
}

.pxd-subagents--task[data-status='pending'] {
  color: var(--color-foreground-secondary);
  border-style: dashed;
  border-color: color-mix(in srgb, hsl(var(--subagents-border)) 60%, transparent);
  background: color-mix(in srgb, hsl(var(--subagents-surface)) 55%, var(--color-background-100));
}

.pxd-subagents--task[data-status='pending']:hover {
  border-color: hsl(var(--subagents-accent));
}

.pxd-subagents--task[data-status='error'] {
  --subagents-accent: var(--color-red-700-value);
  --subagents-surface: var(--color-red-200-value);
  --subagents-surface-end: var(--color-red-300-value);
  --subagents-border: var(--color-red-500-value);
  --subagents-text: var(--color-red-900-value);
}

.pxd-subagents--task[data-muted='true'] {
  opacity: 0.42;
}

.pxd-subagents--task[data-muted='true']:hover {
  opacity: 0.85;
}

.pxd-subagents--task[data-selected='true'],
.pxd-subagents--plot[data-chained='true'] .pxd-subagents--task[data-highlighted='true'] {
  box-shadow: 0 0 0 1.5px hsl(var(--subagents-accent));
}

.pxd-subagents--plot[data-chained='true'] .pxd-subagents--task[data-highlighted='true'] {
  z-index: 1;
}

.pxd-subagents--task[data-selected='true'] {
  z-index: 2;
}

.pxd-subagents--plot[data-chained='true']
  .pxd-subagents--task[data-status='completed'][data-highlighted='true'] {
  border-color: transparent;
}

.pxd-subagents--task[data-status='completed'][data-selected='true'] {
  color: var(--color-foreground);
  border-color: transparent;
  background: color-mix(in srgb, hsl(var(--subagents-accent)) 50%, var(--color-gray-100));
}

.pxd-subagents--task[data-status='completed'][data-selected='true']:hover {
  border-color: transparent;
  background: color-mix(in srgb, hsl(var(--subagents-accent)) 64%, var(--color-gray-200));
}

.pxd-subagents--task-scrim {
  background-color: hsla(var(--background-100-value), 0.55);
}

.pxd-subagents--edge {
  stroke: var(--color-gray-alpha-400);
  stroke-width: 1.25;
  stroke-linecap: round;
  transition:
    stroke var(--duration) var(--timing-function),
    stroke-width var(--duration) var(--timing-function),
    opacity var(--duration) var(--timing-function);
}

.pxd-subagents--handoff[data-progress='true'] .pxd-subagents--edge {
  stroke: color-mix(in srgb, hsl(var(--subagents-accent)) 65%, transparent);
  stroke-dasharray: 4 5;
}

.pxd-subagents--handoff[data-highlighted='true'] .pxd-subagents--edge {
  stroke: hsl(var(--subagents-accent));
  stroke-width: 1.75;
}

.pxd-subagents--handoff {
  transition: opacity var(--duration) var(--timing-function);
}

.pxd-subagents--edge-hit {
  pointer-events: stroke;
  stroke: transparent;
  stroke-width: 12;
}

.pxd-subagents--edge-hit:focus-visible {
  stroke: hsla(var(--primary), 0.35);
  stroke-width: 6;
}

.pxd-subagents-root[data-animated='false'] .pxd-subagents--task,
.pxd-subagents-root[data-animated='false'] .pxd-subagents--handoff,
.pxd-subagents-root[data-animated='false'] .pxd-subagents--edge {
  transition: none;
}
</style>
