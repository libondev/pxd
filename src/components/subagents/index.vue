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
  taskProgress,
} from '../../utils/_internal/subagents-layout.js'
import { clampValue } from '../../utils/format.js'

defineOptions({
  name: 'PSubagents',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SubagentsProps>(), {
  agents: () => [],
  data: () => [],
  defaultValue: null,
  currentTime: undefined,
  defaultCurrentTime: null,
  scrubbable: true,
  range: undefined,
  pxPerMs: 0.05,
  mode: 'scroll',
  maxTicks: 5,
  timeFormat: undefined,
  laneHeight: 40,
  animated: true,
  emptyText: '',
})
const emits = defineEmits<SubagentsEmits>()

const DEFAULT_VIEWPORT_WIDTH = 600
const AXIS_HEIGHT = 28
const PLOT_PADDING = 8
const DRAG_GAIN = 1.68
const taskEls = new Map<string, HTMLElement>()
const dragOrigin = { pointerId: -1, clientX: 0, scrollLeft: 0, time: 0 }

const rootRef = shallowRef<HTMLElement>()
const cursorRef = shallowRef<HTMLElement>()
const scrollerRef = shallowRef<HTMLElement>()
const viewportWidth = shallowRef(0)
const internalCurrentTime = shallowRef<number | null>(props.defaultCurrentTime ?? null)
const scrubbing = shallowRef(false)
const hoveredKey = shallowRef<ComponentValue | null>(null)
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
const { modelValue: value, change } = useModelValue(props, emits, {
  defaultValue: () => props.defaultValue ?? null,
})

const layout = computed(() => {
  const value = rawRange.value
  const [start, end] = value[0] <= value[1] ? value : [value[1], value[0]]
  const span = Math.max(0, end - start)
  const width =
    props.mode === 'overview'
      ? Math.max(0, (viewportWidth.value || DEFAULT_VIEWPORT_WIDTH) - PLOT_PADDING * 2)
      : span * props.pxPerMs

  return subagentsLayout({
    agents: props.agents,
    data: props.data,
    range: [start, end],
    width,
    laneHeight: props.laneHeight,
    maxTicks: props.maxTicks,
    timeFormat: props.timeFormat,
  })
})
const contentWidth = computed(() => layout.value.width + timelineOffset.value * 2)

const overviewCursorLeft = computed(() => {
  const time = currentTime.value

  if (time == null) {
    return PLOT_PADDING
  }

  const [start, end] = layout.value.range
  const span = end - start
  const ratio = span > 0 ? clampValue((time - start) / span, 0, 1) : 0

  return PLOT_PADDING + ratio * layout.value.width
})

const cursorValueText = computed(() => {
  const time = currentTime.value

  if (time == null) {
    return ''
  }

  return props.timeFormat ? props.timeFormat(time) : formatSubagentsTime(time, layout.value.step)
})

const stats = computed(() => subagentsStats(layout.value, currentTime.value))

const headerScope = computed<SubagentsHeaderScope>(() => ({
  ticks: layout.value.ticks,
  range: layout.value.range,
  currentTime: currentTime.value,
}))

const axisScope = computed<SubagentsAxisScope>(() => ({
  ticks: layout.value.ticks,
  range: layout.value.range,
  currentTime: currentTime.value,
}))

const emphasisKey = computed(() => hoveredKey.value ?? value.value)

const chain = computed(() => subagentsChain(layout.value.handoffs, emphasisKey.value))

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

const renderTasks = computed(() =>
  layout.value.tasks.map((item) => {
    const progress = taskProgress(item.start, item.end, currentTime.value)
    const hasCursor = currentTime.value != null
    const scope: SubagentsTaskScope = {
      task: item.task,
      agent: item.agent,
      selected: value.value === item.task.id,
      highlighted: chain.value.tasks.has(item.task.id),
      progress,
    }

    return {
      layout: item,
      scope,
      key: String(item.task.id),
      label: taskLabel(item.task),
      style: {
        left: `${item.x}px`,
        top: `${item.y}px`,
        width: `${item.width}px`,
        height: `${item.height}px`,
      },
      scrim: hasCursor && progress < 1,
      scrimStyle:
        hasCursor && progress > 0 ? { clipPath: `inset(0 0 0 ${progress * 100}%)` } : undefined,
    }
  }),
)

const renderHandoffs = computed(() =>
  layout.value.handoffs.map((edge) => ({
    edge,
    active: chain.value.handoffs.has(edge.index),
    label: handoffLabel(edge),
  })),
)

const renderPorts = computed(() => renderHandoffs.value.filter((item) => item.edge.port))

const renderArrows = computed(() => {
  const arrows = new Map<
    string,
    { key: string; d: string; color: SubagentsHandoffLayout['color']; active: boolean }
  >()

  for (const item of renderHandoffs.value) {
    const d = item.edge.arrow

    if (!d) {
      continue
    }

    const key = `${item.edge.to.x},${item.edge.to.y}`
    const existing = arrows.get(key)

    if (existing) {
      existing.active ||= item.active

      if (item.active || !existing.active) {
        existing.color = item.edge.color
        existing.d = d
      }

      continue
    }

    arrows.set(key, { key, d, color: item.edge.color, active: item.active })
  }

  return [...arrows.values()]
})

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

function taskLabel(task: SubagentsTask): string {
  const label = task.label

  return label == null || label === '' ? String(task.id) : String(label)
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

function setCurrentTime(time: number | null) {
  if (time != null) {
    const [start, end] = layout.value.range

    time = clampValue(time, start, end)
  }

  writeTime(time, { reason: 'api' })
}

function scrollLeftForTime(time: number) {
  const [start] = layout.value.range

  return clampValue(
    (time - start) * props.pxPerMs + PLOT_PADDING,
    0,
    layout.value.width + PLOT_PADDING,
  )
}

function timeForScroll(scrollLeft: number) {
  const [start, end] = layout.value.range

  return Math.round(clampValue(start + (scrollLeft - PLOT_PADDING) / props.pxPerMs, start, end))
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

  if (Math.abs(el.scrollLeft - scrollLeftForTime(currentTime.value)) <= 1) {
    return
  }

  const next = timeForScroll(el.scrollLeft)

  if (next !== currentTime.value) {
    writeTime(next, { reason: 'drag' })
  }
}

function onWheel(event: WheelEvent) {
  const el = scrollerRef.value

  if (!el || props.mode === 'overview') {
    return
  }

  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX
  const max = el.scrollWidth - el.clientWidth

  if (delta === 0 || !(max > 0)) {
    return
  }

  const next = clampValue(el.scrollLeft + delta, 0, max)

  if (next === el.scrollLeft) {
    return
  }

  event.preventDefault()
  el.scrollLeft = next
  onScroll()
}

function dragCursor(clientX: number) {
  if (props.mode === 'overview') {
    const [start, end] = layout.value.range
    const span = end - start

    if (!(span > 0) || !(layout.value.width > 0)) {
      return
    }

    const nextTime = Math.round(
      dragOrigin.time + ((clientX - dragOrigin.clientX) / layout.value.width) * span,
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
    writeTime(nextTime, { reason: 'drag' })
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

function onTaskEnter(key: ComponentValue) {
  hoveredKey.value = key
}

function onTaskLeave(key: ComponentValue) {
  if (hoveredKey.value === key) {
    hoveredKey.value = null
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

watch([currentTime, layout, halfViewport, () => props.mode], syncScrollFromTime, { flush: 'post' })

onMounted(() => {
  updateViewportWidth()
  syncScrollFromTime()
})

defineExpose({
  focus: () => cursorRef.value?.focus(),
  selectTask: (id: ComponentValue) => {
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
    class="pxd-subagents-root w-full max-w-full"
    :data-animated="animated ? undefined : 'false'"
    :data-scrubbing="scrubbing || undefined"
    v-bind="$attrs"
  >
    <div v-if="$slots.header" class="pxd-subagents--header">
      <slot name="header" v-bind="headerScope" />
    </div>

    <div v-if="layout.tasks.length" class="pxd-subagents--frame w-full">
      <div class="pxd-subagents--body flex w-full">
        <div class="pxd-subagents--gutter w-32 shrink-0">
          <div :style="{ height: `${AXIS_HEIGHT}px` }" />
          <div
            v-for="lane in layout.lanes"
            :key="lane.agent.id"
            class="pxd-subagents--lane-mark flex items-center"
            :data-color="lane.color"
            :style="{ height: `${lane.height}px` }"
          >
            <slot name="lane" v-bind="laneScope(lane)">
              <span class="pxd-subagents--lane-label gap-2 pl-3 pr-2 min-w-0 flex items-center">
                <span
                  class="pxd-subagents--lane-dot size-2 shrink-0 rounded-full"
                  aria-hidden="true"
                />
                <span class="pxd-subagents--lane-name text-sm font-medium truncate text-foreground">
                  {{ laneName(lane.agent) }}
                </span>
              </span>
            </slot>
          </div>
        </div>

        <div class="pxd-subagents--viewport min-w-0 relative flex-1">
          <div
            ref="scrollerRef"
            class="pxd-subagents--scroller scrollbar-none w-full overflow-x-auto overflow-y-hidden"
            @scroll.passive="onScroll"
            @wheel="onWheel"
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
                  class="pxd-subagents--axis h-7 text-xs relative text-foreground-secondary select-none"
                >
                  <slot name="axis" v-bind="axisScope">
                    <span
                      v-for="tick in layout.ticks"
                      :key="tick.time"
                      class="pxd-subagents--tick bottom-1.5 absolute leading-none whitespace-nowrap"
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
                >
                  <div
                    class="pxd-subagents--grid inset-0 pointer-events-none absolute"
                    aria-hidden="true"
                  >
                    <span
                      v-for="tick in layout.ticks"
                      :key="tick.time"
                      class="pxd-subagents--grid-line top-0 bottom-0 absolute w-px bg-gray-alpha-200"
                      :style="{ left: `${tick.position}%` }"
                    />
                    <span
                      v-for="lane in layout.lanes"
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
                      :data-highlighted="item.active || undefined"
                    >
                      <g aria-hidden="true">
                        <path class="pxd-subagents--edge-base" :d="item.edge.line" fill="none" />
                        <path
                          v-if="item.active"
                          class="pxd-subagents--edge-active"
                          :d="item.edge.line"
                          fill="none"
                        />
                      </g>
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
                    <path
                      v-for="arrow in renderArrows"
                      :key="arrow.key"
                      class="pxd-subagents--edge-head"
                      :class="{ 'opacity-35': chainActive && !arrow.active }"
                      :data-color="arrow.color"
                      :d="arrow.d"
                      aria-hidden="true"
                    />
                  </svg>

                  <button
                    v-for="item in renderTasks"
                    :key="item.key"
                    :ref="(el: unknown) => setTaskElement(el, item.layout.task.id)"
                    type="button"
                    class="pxd-subagents--task gap-1.5 p-0 absolute flex cursor-pointer items-center overflow-hidden rounded-lg self-focus-ring outline-none select-none"
                    :data-muted="(chainActive && !item.scope.highlighted) || undefined"
                    :data-color="item.layout.color"
                    :data-status="item.layout.task.status"
                    :data-selected="item.scope.selected || undefined"
                    :data-highlighted="item.scope.highlighted || undefined"
                    :data-task="item.key"
                    :aria-pressed="item.scope.selected"
                    :style="item.style"
                    @click="onTaskClick(item.layout, $event)"
                    @keydown="onTaskKeydown(item.layout, $event)"
                    @pointerenter="onTaskEnter(item.layout.task.id)"
                    @pointerleave="onTaskLeave(item.layout.task.id)"
                    @focus="onTaskEnter(item.layout.task.id)"
                    @blur="onTaskLeave(item.layout.task.id)"
                  >
                    <span
                      class="pxd-subagents--task-face gap-1.5 px-2 relative flex h-full w-full items-center"
                    >
                      <slot name="task" v-bind="item.scope">
                        <component
                          :is="item.layout.task.icon"
                          v-if="item.layout.task.icon"
                          class="size-3.5 shrink-0"
                        />
                        <span class="pxd-subagents--task-label text-sm truncate">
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

                  <svg
                    v-if="renderPorts.length"
                    class="pxd-subagents--ports inset-0 pointer-events-none absolute z-3 overflow-visible"
                    :width="layout.width"
                    :height="layout.height"
                    :viewBox="`0 0 ${layout.width} ${layout.height}`"
                    aria-hidden="true"
                  >
                    <circle
                      v-for="item in renderPorts"
                      :key="item.edge.index"
                      class="pxd-subagents--port"
                      :class="{ 'opacity-35': chainActive && !item.active }"
                      :data-color="item.edge.color"
                      :data-kind="item.edge.kind"
                      :data-highlighted="item.active || undefined"
                      :cx="item.edge.from.x"
                      :cy="item.edge.from.y"
                      r="3.5"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <div
            v-if="currentTime != null"
            class="pxd-subagents--cursor-layer inset-x-0 top-0 pointer-events-none absolute"
            :style="{ height: `${AXIS_HEIGHT + layout.height}px` }"
          >
            <div
              ref="cursorRef"
              class="pxd-subagents--cursor bottom-0 pointer-events-auto absolute z-2 cursor-ew-resize touch-none"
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
                class="pxd-subagents--cursor-hit top-0 bottom-0 w-2 absolute left-1/2 -translate-x-1/2"
                aria-hidden="true"
              />
              <span
                class="pxd-subagents--cursor-line top-0 bottom-0 absolute left-1/2 w-px -translate-x-1/2 bg-blue-700"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>

      <div v-if="$slots.footer" class="pxd-subagents--footer">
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
  --subagents-fg: hsl(var(--color-blue-1000-value));
}

.pxd-subagents-root [data-color='purple'] {
  --subagents-accent: var(--color-purple-700-value);
  --subagents-fg: hsl(var(--color-purple-1000-value));
}

.pxd-subagents-root [data-color='teal'] {
  --subagents-accent: var(--color-teal-700-value);
  --subagents-fg: hsl(var(--color-teal-1000-value));
}

.pxd-subagents-root [data-color='green'] {
  --subagents-accent: var(--color-green-700-value);
  --subagents-fg: hsl(var(--color-green-1000-value));
}

.pxd-subagents-root [data-color='amber'] {
  --subagents-accent: var(--color-amber-700-value);
  --subagents-fg: hsl(var(--color-amber-1000-value));
}

.pxd-subagents-root [data-color='red'] {
  --subagents-accent: var(--color-red-700-value);
  --subagents-fg: hsl(var(--color-red-1000-value));
}

.pxd-subagents-root [data-color='pink'] {
  --subagents-accent: var(--color-pink-700-value);
  --subagents-fg: hsl(var(--color-pink-1000-value));
}

.pxd-subagents-root [data-color='gray'] {
  --subagents-accent: var(--color-gray-700-value);
  --subagents-fg: hsl(var(--color-gray-1000-value));
}

.pxd-subagents--lane-dot {
  background-color: hsl(var(--subagents-accent));
}

.pxd-subagents--task {
  color: var(--subagents-fg);
  background-color: color-mix(
    in srgb,
    hsl(var(--subagents-accent)) 25%,
    hsl(var(--background-100-value))
  );
  border: 1px solid
    color-mix(in srgb, hsl(var(--subagents-accent)) 36%, hsl(var(--background-100-value)));
  transition:
    background-color var(--duration) var(--timing-function),
    border-color var(--duration) var(--timing-function),
    box-shadow var(--duration) var(--timing-function),
    opacity var(--duration) var(--timing-function);
}

.pxd-subagents--task:hover {
  background-color: color-mix(
    in srgb,
    hsl(var(--subagents-accent)) 34%,
    hsl(var(--background-100-value))
  );
}

.pxd-subagents--task[data-muted='true'] {
  color: var(--color-foreground-secondary);
  background-color: var(--color-gray-100);
  border-color: var(--color-gray-200);
}

.pxd-subagents--task[data-selected='true'] {
  border-color: hsl(var(--subagents-accent));
  box-shadow: 0 0 0 1px hsl(var(--subagents-accent));
}

.pxd-subagents--task-scrim {
  background-color: hsla(var(--background-100-value), 0.66);
}

.pxd-subagents--edge-base,
.pxd-subagents--edge-active {
  stroke: hsl(var(--subagents-accent));
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition:
    stroke-width var(--duration) var(--timing-function),
    opacity var(--duration) var(--timing-function);
}

.pxd-subagents--handoff[data-highlighted='true'] .pxd-subagents--edge-base,
.pxd-subagents--handoff:hover .pxd-subagents--edge-base,
.pxd-subagents--edge-active {
  stroke-width: 2;
}

.pxd-subagents--port {
  fill: hsl(var(--background-100-value));
  stroke: hsl(var(--subagents-accent));
  stroke-width: 2;
  transition: opacity var(--duration) var(--timing-function);
}

.pxd-subagents--edge-head {
  fill: hsl(var(--subagents-accent));
  transition: opacity var(--duration) var(--timing-function);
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
.pxd-subagents-root[data-animated='false'] .pxd-subagents--edge-base,
.pxd-subagents-root[data-animated='false'] .pxd-subagents--edge-active,
.pxd-subagents-root[data-animated='false'] .pxd-subagents--edge-head,
.pxd-subagents-root[data-animated='false'] .pxd-subagents--port {
  transition: none;
}
</style>
