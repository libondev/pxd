<script lang="ts" setup>
import type { RatingEmits, RatingProps } from './types'
import IconStar from '@tabler/icons-vue/icons/IconStar'
import IconStarFilled from '@tabler/icons-vue/icons/IconStarFilled'
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { cachedOff, cachedOn, throttleByRaf } from '../../utils/event.js'

defineOptions({
  name: 'PRating',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<RatingProps>(), {
  count: 5,
  modelValue: 0,
  allowHalf: false,
  readonly: false,
  disabled: false,
  clearable: false,
})

const emits = defineEmits<RatingEmits>()

let activePointerId: number | null = null
let ratingRect: DOMRect | null = null
let lastClientX: number | null = null
let lastHoverClientX: number | null = null

const ratingRef = shallowRef<HTMLElement>()
const hoverValue = shallowRef<number | null>(null)

const scheduleHoverUpdate = throttleByRaf(() => {
  if (lastHoverClientX !== null) {
    const value = getValueFromPosition(lastHoverClientX)

    if (hoverValue.value !== value) {
      hoverValue.value = value
    }
  }
})

const dragValue = shallowRef<number | null>(null)

const scheduleDragUpdate = throttleByRaf(() => {
  if (lastClientX !== null) {
    dragValue.value = getValueFromPosition(lastClientX)
  }
})

const isDragging = shallowRef(false)
const starCount = computed(() => Math.max(1, props.count))

const configProvider = useConfigProvider()
const { modelValue, change } = useModelValue(props, emits)

const displayValue = computed(() => dragValue.value ?? hoverValue.value ?? modelValue.value)
const fills = computed(() => {
  const value = displayValue.value
  const result: number[] = []
  for (let i = 0; i < starCount.value; i++) {
    if (i + 1 <= value) {
      result.push(1)
    } else if (props.allowHalf && i + 0.5 <= value) {
      result.push(0.5)
    } else {
      result.push(0)
    }
  }
  return result
})

const { disabled: isDisabled, readonly: isReadonly } = useFormControl({
  disabled: () => props.disabled,
  readonly: () => props.readonly,
})
const { attrs, classes } = useTailwindVariant(
  {
    base: 'pxd-rating inline-flex cursor-pointer touch-none items-center rounded-sm self-focus-ring select-none',
    variants: {
      size: {
        xs: 'text-xs',
        sm: 'text-sm',
        md: 'text-base',
        lg: 'text-xl',
      },
      disabled: {
        true: 'cursor-not-allowed',
      },
      readonly: {
        true: 'cursor-default',
      },
    },
  },
  {
    selection: () => {
      const { size } = props

      return {
        size: size || configProvider.size,
        disabled: isDisabled.value,
        readonly: isReadonly.value,
      }
    },
  },
)

useAgentNode({
  name: 'rating',
  state: () => ({ value: modelValue.value ?? 0, count: starCount.value }),
  actions: {
    setValue: (value) => {
      change(Math.max(0, Math.min(starCount.value, Number(value))), { reason: 'api' })
    },
  },
})

function getValueFromPosition(clientX: number): number {
  if (!ratingRef.value) {
    return 0
  }

  const rect = ratingRect ?? ratingRef.value.getBoundingClientRect()
  if (!rect.width) {
    return 0
  }

  const position = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  const rawValue = position * starCount.value
  const step = props.allowHalf ? 0.5 : 1

  return Math.max(step, Math.ceil(rawValue / step) * step)
}

function commitValue(value: number, event: Event) {
  const next = props.clearable && value === modelValue.value ? 0 : value

  change(next, { reason: 'settle', event })
}

function resetDragging() {
  isDragging.value = false
  activePointerId = null
  ratingRect = null
  lastClientX = null
  dragValue.value = null

  scheduleDragUpdate.cancel()

  cachedOff(document, 'pointermove', handleDocumentPointerMove, { passive: false })
  cachedOff(document, 'pointerup', handleDocumentPointerUp)
  cachedOff(document, 'pointercancel', handleDocumentPointerCancel)
}

function isActivePointer(event: PointerEvent) {
  return isDragging.value && event.pointerId === activePointerId
}
function handlePointerDown(event: PointerEvent) {
  if (isReadonly.value || isDisabled.value || !ratingRef.value) {
    return
  }

  isDragging.value = true
  activePointerId = event.pointerId
  ratingRect = ratingRef.value.getBoundingClientRect()
  lastClientX = event.clientX
  scheduleHoverUpdate.cancel()
  lastHoverClientX = null
  hoverValue.value = null
  dragValue.value = getValueFromPosition(event.clientX)

  cachedOn(document, 'pointermove', handleDocumentPointerMove, { passive: false })
  cachedOn(document, 'pointerup', handleDocumentPointerUp)
  cachedOn(document, 'pointercancel', handleDocumentPointerCancel)
}

function handleDocumentPointerMove(event: PointerEvent) {
  if (!isActivePointer(event)) {
    return
  }

  event.preventDefault()
  lastClientX = event.clientX
  scheduleDragUpdate()
}

function handleDocumentPointerUp(event: PointerEvent) {
  if (!isActivePointer(event)) {
    return
  }

  commitValue(getValueFromPosition(event.clientX), event)
  resetDragging()
}

function handleDocumentPointerCancel(event: PointerEvent) {
  if (!isActivePointer(event)) {
    return
  }

  resetDragging()
}

function handlePointerEnter() {
  if (ratingRef.value) {
    ratingRect = ratingRef.value.getBoundingClientRect()
  }
}

function handlePointerMove(event: PointerEvent) {
  if (isReadonly.value || isDisabled.value || isDragging.value || event.pointerType !== 'mouse') {
    return
  }

  lastHoverClientX = event.clientX
  scheduleHoverUpdate()
}

function handlePointerLeave() {
  if (isDragging.value) {
    return
  }

  scheduleHoverUpdate.cancel()
  lastHoverClientX = null
  ratingRect = null
  hoverValue.value = null
}

function handleKeydown(event: KeyboardEvent) {
  if (isReadonly.value || isDisabled.value) {
    return
  }
  const { key } = event
  const step = props.allowHalf ? 0.5 : 1
  if (key === 'ArrowRight' || key === 'ArrowUp') {
    event.preventDefault()
    change(Math.min(starCount.value, modelValue.value + step), { reason: 'step', event })
  } else if (key === 'ArrowLeft' || key === 'ArrowDown') {
    event.preventDefault()
    change(Math.max(0, modelValue.value - step), { reason: 'step', event })
  }
}

onBeforeUnmount(() => {
  scheduleHoverUpdate.cancel()
  resetDragging()
})
</script>

<template>
  <div
    data-rating
    ref="ratingRef"
    role="radiogroup"
    tabindex="0"
    :class="classes"
    v-bind="attrs"
    @keydown="handleKeydown"
    @pointerdown.prevent="handlePointerDown"
    @pointerenter="handlePointerEnter"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <span
      v-for="i in starCount"
      :key="i"
      class="pxd-rating--item relative inline-flex"
      role="radio"
      :aria-checked="i <= modelValue"
      :aria-posinset="i"
      :aria-setsize="starCount"
      tabindex="-1"
    >
      <span
        class="pxd-rating--star-empty inline-flex text-gray-400 text-trim-both"
        :style="{ color: voidColor }"
      >
        <IconStar class="size-em" aria-hidden="true" />
      </span>

      <span
        class="pxd-rating--star-filled inset-0 absolute inline-flex text-trim-both"
        :class="isDisabled ? 'text-gray-500' : 'text-primary'"
        :style="{
          clipPath: `inset(0 ${(1 - fills[i - 1]) * 100}% 0 0)`,
          color: color,
        }"
      >
        <IconStarFilled class="size-em" aria-hidden="true" />
      </span>
    </span>
  </div>
</template>
