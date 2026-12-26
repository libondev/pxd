<script lang="ts" setup>
import type { SegmentedItemProps, SegmentedItemEmits } from './types'
import { computed, onScopeDispose } from 'vue'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useFormItem } from '../../composables/use-form-item.js'
import { useFormContext } from '../../contexts/form.js'
import { useSegmentedContext } from '../../contexts/segmented.js'
import { getUniqueId } from '../../utils/helper.js'

defineOptions({
  name: 'PSegmentedItem',
  inheritAttrs: false,
})

const props = defineProps<SegmentedItemProps>()
const emits = defineEmits<SegmentedItemEmits>()

let alive = true

const uniqueId = getUniqueId()

const segmentedGroupContext = useSegmentedContext()

const segmentedGroupName = segmentedGroupContext?.name ?? getUniqueId()

const form = useFormContext(null)
const formItem = useFormItem()

const isReadonly = computed(
  () =>
    props.readonly ||
    segmentedGroupContext?.readonly ||
    formItem?.readonly ||
    form?.readonly ||
    false,
)

const isDisabled = computed(
  () =>
    props.disabled ||
    segmentedGroupContext?.disabled ||
    formItem?.disabled ||
    form?.disabled ||
    false,
)

const { modelValue, change } = useModelValue(
  segmentedGroupContext?.props ?? props,
  segmentedGroupContext?.emits ?? emits,
)

const isChecked = computed(() => modelValue.value === props.value)

const { classes } = useTailwindVariant(
  {
    base: 'pxd-segmented-item--label font-medium min-w-0 flex size-full items-center justify-center rounded-sm px-(--segmented-item-px,0.625rem) text-foreground-secondary peer-focus-ring outline-none select-none peer-checked:bg-gray-100 peer-disabled:cursor-not-allowed peer-disabled:text-gray-800 hover:text-foreground motion-safe:transition-colors',
    variants: {
      disabled: {
        false: 'peer-checked:text-foreground',
      },
    },
  },
  {
    mergeAttrsClass: false,
    selection: () => ({ disabled: isDisabled.value }),
  },
)

function restoreSelection(input: HTMLInputElement | null) {
  if (!input) {
    return
  }

  const root = input.closest('[data-segmented]')
  const current = modelValue.value

  if (!root) {
    input.checked = isChecked.value
    return
  }

  for (const radio of root.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
    radio.checked = String(radio.value) === String(current)
  }
}

async function onInputChange(event: Event) {
  if (isDisabled.value) {
    return
  }

  const input = event.target instanceof HTMLInputElement ? event.target : null

  if (isReadonly.value) {
    restoreSelection(input)
    return
  }

  const next = props.value

  if (next === modelValue.value) {
    restoreSelection(input)
    return
  }

  const allow = segmentedGroupContext?.allowChange(next)

  if (typeof allow === 'boolean' && !allow) {
    restoreSelection(input)
    return
  }

  if (allow && typeof allow !== 'boolean') {
    restoreSelection(input)

    if (!(await allow) || !alive) {
      return
    }
  }

  change(next, { reason: 'item-press', event })
}

function onInputClick(event: MouseEvent) {
  if (isReadonly.value) {
    event.preventDefault()
  }
}

function onInputKeydown(event: KeyboardEvent) {
  if (
    isReadonly.value &&
    ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', ' '].includes(event.key)
  ) {
    event.preventDefault()
  }
}

onScopeDispose(() => {
  alive = false
})
</script>

<template>
  <label
    data-segmented-item
    :data-disabled="isDisabled"
    :data-readonly="isReadonly"
    class="pxd-segmented-item min-w-0 relative flex-auto cursor-pointer data-[readonly=true]:cursor-default"
    :for="uniqueId"
    v-bind="$attrs"
  >
    <input
      :id="uniqueId"
      type="radio"
      :value="value"
      class="peer visually-hidden"
      :checked="isChecked"
      :name="segmentedGroupName"
      :disabled="isDisabled"
      :aria-readonly="isReadonly || undefined"
      @change="onInputChange"
      @click="onInputClick"
      @keydown="onInputKeydown"
    />

    <div :class="classes" @focusin="onInputChange">
      <span class="min-w-0 truncate">
        <slot>
          {{ label }}
        </slot>
      </span>
    </div>
  </label>
</template>
