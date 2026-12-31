<script lang="ts" setup>
import type { UptimeBarDay, UptimeBarEmits, UptimeBarProps, UptimeBarStatus } from './types'
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { useOutsideClick } from '../../composables/use-outside-click.js'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { throttleByRaf } from '../../utils/event.js'
import { clampValue, getCssUnitValue } from '../../utils/format.js'
import { isNil, isNotNil } from '../../utils/is.js'

defineOptions({
  name: 'PUptimeBar',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<UptimeBarProps>(), {
  showUptime: true,
  maxCount: 90,
  minBarWidth: 3,
  dimension: 32,
})

const emits = defineEmits<UptimeBarEmits>()

const BAR_GAP = 2
const COUNT_STEPS = [60, 30]
const STRIP_STYLE = { columnGap: `${BAR_GAP}px` }
const STATUS_CLASS_NAMES: Record<UptimeBarStatus, string> = {
  up: 'is-up bg-teal-600',
  degraded: 'is-degraded bg-amber-600',
  down: 'is-down bg-red-700',
  unknown: 'is-unknown bg-gray-alpha-200',
}
let pendingClientX: number | null = null
const applyPendingMove = throttleByRaf(() => {
  if (pendingClientX !== null) {
    activateAt(pendingClientX)
  }
})

const stripElement = shallowRef<HTMLElement>()
const tooltipElement = shallowRef<HTMLElement>()
const stripWidth = shallowRef(0)
const tooltipWidth = shallowRef(0)
const activeIndex = shallowRef<number | null>(null)
const hasLabel = computed(() => !isNil(props.label) && props.label !== '')
const visibleCount = computed(() => {
  const fits =
    stripWidth.value > 0
      ? Math.floor((stripWidth.value + BAR_GAP) / (props.minBarWidth + BAR_GAP))
      : props.maxCount
  const step = [props.maxCount, ...COUNT_STEPS].find((count) => count <= fits)

  return step ?? Math.max(1, fits)
})

const paddingCount = computed(() => Math.max(0, visibleCount.value - props.data.length))

const days = computed<UptimeBarDay[]>(() => {
  const shown = props.data.slice(-visibleCount.value)
  const padding = Array.from({ length: paddingCount.value }, () => ({}) as UptimeBarDay)

  return [...padding, ...shown]
})

const cells = computed(() =>
  days.value.map((day) => ({ day, status: resolveStatus(day), label: labelOf(day) })),
)

const activeDay = computed(() =>
  activeIndex.value === null ? null : (days.value[activeIndex.value] ?? null),
)

const activeText = computed(() => (activeDay.value ? statusText(activeDay.value) : ''))

const averageText = computed(() => {
  const measured = days.value.map(uptimeOf).filter(isNotNil)

  return measured.length
    ? uptimeText(measured.reduce((sum, uptime) => sum + uptime, 0) / measured.length)
    : ''
})

const barStyle = computed(() => ({ height: getCssUnitValue(props.dimension) }))

const tooltipStyle = computed(() => {
  const strip = stripWidth.value
  const tooltip = tooltipWidth.value

  if (activeIndex.value === null || strip <= 0) {
    return {}
  }

  const center = ((activeIndex.value + 0.5) / days.value.length) * strip
  const offset = clampValue(center - tooltip / 2, 0, Math.max(0, strip - tooltip))

  return { transform: `translateX(${offset}px)` }
})

const configProvider = useConfigProvider()

const words = computed(() => configProvider.locale.uptimeBar)

useResizeObserver(
  () => (stripElement.value ? [stripElement.value] : []),
  (items) => {
    stripWidth.value = items[0]?.target.offsetWidth ?? 0
  },
)

useResizeObserver(
  () => (tooltipElement.value ? [tooltipElement.value] : []),
  (items) => {
    tooltipWidth.value = items[0]?.target.offsetWidth ?? 0
  },
)
// A tap has no pointer to leave with, so the tooltip it opened stays until the next tap outside.
useOutsideClick(stripElement, {
  enabled: () => activeIndex.value !== null,
  eventName: 'pointerdown',
  listenerOptions: { capture: true },
  onTrigger: deactivate,
})

function resolveStatus(day: UptimeBarDay): UptimeBarStatus {
  if (day.status) {
    return day.status
  }

  if (isNil(day.uptime)) {
    return 'unknown'
  }

  return day.uptime >= 99.9 ? 'up' : day.uptime >= 99 ? 'degraded' : 'down'
}

function uptimeOf(day: UptimeBarDay): number | null {
  if (isNotNil(day.uptime)) {
    return day.uptime
  }

  const status = resolveStatus(day)

  return status === 'unknown' ? null : status === 'down' ? 0 : 100
}

function uptimeText(uptime: number): string {
  return words.value.uptime.replace('{value}', String(Math.round(uptime * 100) / 100))
}

function statusText(day: UptimeBarDay): string {
  const status = words.value.status[resolveStatus(day)]
  const uptime = uptimeOf(day)

  return uptime === null ? status : `${status} · ${uptimeText(uptime)}`
}

function labelOf(day: UptimeBarDay): string {
  return [day.date, statusText(day), day.note].filter(Boolean).join(', ')
}

function indexAt(clientX: number): number | null {
  const strip = stripElement.value

  if (!strip) {
    return null
  }

  const rect = strip.getBoundingClientRect()

  if (!rect.width) {
    return null
  }

  const index = Math.floor(((clientX - rect.left) / rect.width) * days.value.length)

  return clampValue(index, 0, days.value.length - 1)
}

function activateAt(clientX: number) {
  const index = indexAt(clientX)

  if (index !== null) {
    activeIndex.value = index
  }
}

function onPointerMove(event: PointerEvent) {
  pendingClientX = event.clientX
  applyPendingMove()
}

function activate(event: PointerEvent) {
  activateAt(event.clientX)
}

function deactivate() {
  applyPendingMove.cancel()
  pendingClientX = null
  activeIndex.value = null
}

function onPointerLeave(event: PointerEvent) {
  if (event.pointerType !== 'touch') {
    deactivate()
  }
}

function onKeydown(event: KeyboardEvent) {
  const last = days.value.length - 1
  const current = activeIndex.value

  if (event.key === 'ArrowLeft') {
    activeIndex.value = current === null ? last : Math.max(0, current - 1)
  } else if (event.key === 'ArrowRight') {
    activeIndex.value = current === null ? 0 : Math.min(last, current + 1)
  } else if (event.key === 'Home') {
    activeIndex.value = 0
  } else if (event.key === 'End') {
    activeIndex.value = last
  } else if (event.key === 'Escape') {
    deactivate()
  } else {
    return
  }

  event.preventDefault()
}

function onClick(event: MouseEvent) {
  const index = indexAt(event.clientX)

  if (index === null) {
    return
  }

  const dataIndex = index - paddingCount.value

  if (dataIndex < 0) {
    return
  }

  emits('day-click', props.data[dataIndex]!, dataIndex)
}

onBeforeUnmount(() => {
  applyPendingMove.cancel()
})
</script>

<template>
  <div data-uptime-bar class="pxd-uptime-bar min-w-0 gap-2 flex w-full flex-col" v-bind="$attrs">
    <div v-if="hasLabel || showUptime" class="gap-2 flex items-center justify-between">
      <span v-if="hasLabel" class="min-w-0 text-sm font-medium flex-1 truncate">{{ label }}</span>
      <span
        v-if="showUptime && averageText"
        class="pxd-uptime-bar--average text-sm shrink-0 text-gray-alpha-700 tabular-nums"
      >
        {{ averageText }}
      </span>
    </div>

    <div class="relative">
      <div
        ref="stripElement"
        role="group"
        tabindex="0"
        class="pxd-uptime-bar--strip flex items-end rounded-sm self-focus-ring"
        :aria-label="hasLabel ? String(label) : words.history"
        :style="STRIP_STYLE"
        @click="onClick"
        @keydown="onKeydown"
        @pointerenter="activate"
        @pointermove="onPointerMove"
        @pointerdown="activate"
        @pointerleave="onPointerLeave"
        @pointercancel="deactivate"
        @blur="deactivate"
      >
        <span
          v-for="(cell, index) in cells"
          :key="index"
          v-memo="[cell, barStyle, index === activeIndex]"
          role="img"
          :aria-label="cell.label"
          class="pxd-uptime-bar--day min-w-0 rounded-xs flex-1"
          :class="[
            STATUS_CLASS_NAMES[cell.status],
            {
              'is-active outline-1 outline-offset-1 outline-gray-alpha-900': index === activeIndex,
            },
          ]"
          :style="barStyle"
        />
      </div>

      <div
        v-if="activeDay"
        ref="tooltipElement"
        aria-hidden="true"
        class="pxd-uptime-bar--tooltip mb-2 gap-0.5 px-2.5 py-1.5 shadow-md pointer-events-none absolute bottom-full z-10 flex max-w-full flex-col rounded-md border bg-background-100"
        :class="{ invisible: tooltipWidth === 0 }"
        :style="tooltipStyle"
      >
        <span v-if="activeDay.date" class="text-xs font-medium tabular-nums">{{
          activeDay.date
        }}</span>
        <span class="text-xs text-gray-alpha-700 tabular-nums">{{ activeText }}</span>
        <span v-if="activeDay.note" class="text-xs text-gray-alpha-900">{{ activeDay.note }}</span>
      </div>
    </div>
  </div>
</template>
