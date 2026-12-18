<script lang="ts" setup>
import type { SwipeCellEntry } from '../../utils/_internal/swipe-cell-instances'
import type {
  SwipeCellCloseTrigger,
  SwipeCellEmits,
  SwipeCellProps,
  SwipeCellSide,
  SwipeCellSlotState,
} from './types'
import { nextTick, onBeforeUnmount, onMounted, shallowReactive, shallowRef, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useSwipeGesture } from '../../composables/_internal/use-swipe-gesture.js'
import { useOutsideClick } from '../../composables/use-outside-click.js'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { runBeforeAction } from '../../utils/_internal/before-action.js'
import { exclusiveOpen, registerSwipeCell } from '../../utils/_internal/swipe-cell-instances.js'
import { getElement } from '../../utils/dom.js'

defineOptions({
  name: 'PSwipeCell',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SwipeCellProps>(), {
  as: 'div',
  modelValue: false,
  thresholdRate: 0.5,
  overSwipeRate: 1.68,
  closeOnOverSwipe: false,
  closeOnClick: true,
  exclusive: true,
  group: 'default',
})

const emits = defineEmits<SwipeCellEmits>()

let alive = true
let offset = 0
let openToken = 0
let trackOffset = 0
let gestureStartOffset = 0
const cellEntry: SwipeCellEntry = {
  getGroup: () => props.group,
  close: (trigger) => {
    void setOpen(false, trigger)
  },
}

const unregisterCell = registerSwipeCell(cellEntry)

const rootRef = shallowRef()
const contentRef = shallowRef<HTMLElement>()
const prefixRef = shallowRef<HTMLElement>()
const suffixRef = shallowRef<HTMLElement>()
const dragging = shallowRef(false)
const openedSide = shallowRef<SwipeCellSide | false>(props.modelValue)
const prefixWidth = shallowRef(0)
const suffixWidth = shallowRef(0)

const prefixSlotState = shallowReactive<SwipeCellSlotState>({
  side: 'prefix',
  active: false,
  distance: 0,
  progress: 0,
  overSwipe: false,
})

const suffixSlotState = shallowReactive<SwipeCellSlotState>({
  side: 'suffix',
  active: false,
  distance: 0,
  progress: 0,
  overSwipe: false,
})

useSwipeGesture(rootRef, {
  enabled: () => !props.disabled,
  beforeStart: () => {
    const side = openedSide.value

    if (!side || !props.beforeClose) {
      return true
    }

    return Promise.resolve(runBeforeAction(props.beforeClose, side)).then(
      (allowed) => allowed && alive && !props.disabled,
    )
  },
  onPress: () => {
    openToken += 1
    measureWidths()

    // A settle can still be running from the previous release; start the new drag from what is on
    // screen, not from the offset it is heading to.
    const content = contentRef.value
    const running = content ? getComputedStyle(content).transform : 'none'

    gestureStartOffset =
      running && running !== 'none' ? new DOMMatrixReadOnly(running).m41 : trackOffset
  },
  onFollow: ({ displacement }) => {
    if (!dragging.value) {
      dragging.value = true
    }

    trackOffset = gestureStartOffset + displacement
    applyOffset(clampOffset(trackOffset))
    syncSlots()
  },
  onRelease: ({ displacement, velocity, axisLocked, event }) => {
    if (event.type === 'pointercancel') {
      openToken += 1
      syncOpenOffset()
      return
    }

    if (!axisLocked) {
      return
    }

    trackOffset = gestureStartOffset + displacement
    void releaseSwipe(velocity)
  },
  onTap: ({ startEvent, vetoed }) => {
    if (vetoed || !startEvent) {
      return
    }

    const target = startEvent.target

    if (target instanceof Node) {
      closeByTarget(target)
    }
  },
})

useOutsideClick(getRootEl, {
  eventName: 'pointerdown',
  listenerOptions: { capture: true },
  enabled: () => Boolean(openedSide.value) && !props.disabled,
  onTrigger: () => {
    void close('outside')
  },
})

useResizeObserver([prefixRef, suffixRef], measureWidths)

useAgentNode({
  name: 'swipe-cell',
  state: () => ({ value: openedSide.value, disabled: props.disabled ?? false }),
  actions: {
    open: (side) => {
      const actions =
        side === 'prefix' ? prefixRef.value : side === 'suffix' ? suffixRef.value : null

      if (!actions) {
        throw new Error(`No "${String(side)}" actions on this swipe-cell.`)
      }

      return setOpen(side)
    },
    close: () => close(),
  },
})

function getRootEl() {
  return getElement(rootRef)
}

function applyOffset(next: number) {
  offset = next

  if (contentRef.value) {
    contentRef.value.style.transform = `translate3d(${next}px, 0, 0)`
  }
}

function clampOffset(raw: number) {
  if (raw > 0) {
    return prefixWidth.value > 0 ? Math.min(raw, prefixWidth.value) : 0
  }

  if (raw < 0) {
    return suffixWidth.value > 0 ? Math.max(raw, -suffixWidth.value) : 0
  }

  return 0
}

function openOffset(side: SwipeCellSide | false) {
  if (side === 'prefix') {
    return prefixWidth.value
  }

  if (side === 'suffix') {
    return -suffixWidth.value
  }

  return 0
}

function sideOf(value: number): SwipeCellSide | false {
  if (value > 0 && prefixWidth.value > 0) {
    return 'prefix'
  }

  if (value < 0 && suffixWidth.value > 0) {
    return 'suffix'
  }

  return false
}

function syncSlots() {
  for (const side of ['prefix', 'suffix'] as const) {
    const state = side === 'prefix' ? prefixSlotState : suffixSlotState
    const width = side === 'prefix' ? prefixWidth.value : suffixWidth.value
    const distance = Math.max(0, Math.round(side === 'prefix' ? trackOffset : -trackOffset))
    const trigger = width * props.overSwipeRate
    const progress = trigger > 0 ? Math.round(Math.min(distance / trigger, 1) * 100) / 100 : 0
    const overSwipe = trigger > 0 && distance >= trigger
    const active = distance > 0

    if (
      state.active === active &&
      state.distance === distance &&
      state.progress === progress &&
      state.overSwipe === overSwipe
    ) {
      continue
    }

    state.active = active
    state.distance = distance
    state.progress = progress
    state.overSwipe = overSwipe
  }
}

function syncOpenOffset() {
  trackOffset = openOffset(openedSide.value)
  applyOffset(trackOffset)
  syncSlots()
}

function measureWidths() {
  if (dragging.value) {
    return
  }

  prefixWidth.value = prefixRef.value?.offsetWidth ?? 0
  suffixWidth.value = suffixRef.value?.offsetWidth ?? 0

  if (openedSide.value) {
    syncOpenOffset()
  }
}

async function setOpen(side: SwipeCellSide | false, trigger?: SwipeCellCloseTrigger) {
  const token = ++openToken
  const prev = openedSide.value || sideOf(offset)

  if (!side && !prev) {
    return true
  }

  if (side && side === openedSide.value) {
    syncOpenOffset()
    return true
  }

  if (!side && trigger && props.beforeClose) {
    const allowed = await runBeforeAction(props.beforeClose, trigger)

    if (!alive || token !== openToken) {
      return false
    }

    if (!allowed) {
      syncOpenOffset()
      return false
    }
  } else if (!alive || token !== openToken) {
    return false
  }

  if (side) {
    measureWidths()

    if (props.exclusive) {
      exclusiveOpen(cellEntry)
    }
  }

  openedSide.value = side
  syncOpenOffset()
  emits('update:model-value', side)

  if (side) {
    emits('open', side)
  } else {
    emits('close')
  }

  return true
}

function close(trigger: SwipeCellCloseTrigger = 'outside') {
  return setOpen(false, trigger)
}

function closeByTarget(target: Node) {
  if (props.disabled || !openedSide.value) {
    return
  }

  if (prefixRef.value?.contains(target)) {
    void close('prefix')
    return
  }

  if (suffixRef.value?.contains(target)) {
    void close('suffix')
    return
  }

  if (props.closeOnClick) {
    void close('content')
  }
}

function onWrapperClick(ev: MouseEvent) {
  if (ev.detail !== 0) {
    return
  }

  closeByTarget(ev.target as Node)
}

async function releaseSwipe(velocity = 0) {
  // Drop `transition-none` before settling, otherwise transform snaps with no transition.
  dragging.value = false
  await nextTick()

  const side = sideOf(trackOffset)
  const width = side === 'prefix' ? prefixWidth.value : side === 'suffix' ? suffixWidth.value : 0
  const distance = Math.abs(trackOffset)

  if (side && width > 0 && distance >= width * props.overSwipeRate) {
    emits('over-swipe', {
      side,
      distance,
      width,
      direction: side === 'prefix' ? 'right' : 'left',
    })

    if (props.closeOnOverSwipe) {
      await setOpen(false, side)
      return
    }
  }

  const reveal = Math.min(Math.abs(offset), width)
  // Velocity is signed along the horizontal axis; only motion toward this side counts.
  const velocityTowardSide = side === 'prefix' ? velocity : -velocity
  const flung = velocityTowardSide >= 0.3
  const next = side && width > 0 && (reveal >= width * props.thresholdRate || flung) ? side : false

  if (!next && openedSide.value) {
    await setOpen(false, openedSide.value)
    return
  }

  await setOpen(next)
}

watch(
  () => props.modelValue,
  (value) => {
    openToken += 1

    if (value === openedSide.value) {
      syncOpenOffset()
      return
    }

    openedSide.value = value

    if (value) {
      measureWidths()

      if (props.exclusive) {
        exclusiveOpen(cellEntry)
      }
    }

    syncOpenOffset()
  },
)

onMounted(() => {
  measureWidths()

  if (props.modelValue) {
    syncOpenOffset()

    if (props.exclusive) {
      exclusiveOpen(cellEntry)
    }
  }
})

onBeforeUnmount(() => {
  alive = false
  openToken += 1
  unregisterCell()
})

defineExpose({
  close,
  open: (side: SwipeCellSide) => setOpen(side),
})
</script>

<template>
  <Component
    data-swipe-cell
    :is="as"
    ref="rootRef"
    class="pxd-swipe-cell relative w-full max-w-full touch-pan-y overflow-hidden"
    v-bind="$attrs"
    @click="onWrapperClick"
  >
    <div
      v-if="$slots.prefix"
      ref="prefixRef"
      :inert="openedSide !== 'prefix'"
      class="pxd-swipe-cell--prefix inset-y-0 left-0 absolute z-0 flex h-full items-center"
      :class="prefixClass"
    >
      <slot name="prefix" v-bind="prefixSlotState" />
    </div>

    <div
      ref="contentRef"
      class="pxd-swipe-cell--content relative z-1 bg-background-100 motion-safe:transition-transform"
      :class="[{ 'transition-none! select-none': dragging }, contentClass]"
    >
      <slot />
    </div>

    <div
      v-if="$slots.suffix"
      ref="suffixRef"
      :inert="openedSide !== 'suffix'"
      class="pxd-swipe-cell--suffix inset-y-0 right-0 absolute z-0 flex h-full items-center"
      :class="suffixClass"
    >
      <slot name="suffix" v-bind="suffixSlotState" />
    </div>
  </Component>
</template>
