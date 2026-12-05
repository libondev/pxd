<script lang="ts" setup>
import type { SegmentedItemProps, SegmentedItemEmits } from './types'
import { computed } from 'vue'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useFormItem } from '../../composables/use-form-item.js'
import { useSegmentedContext } from '../../contexts/segmented.js'
import { getUniqueId } from '../../utils/helper.js'

defineOptions({
  name: 'PSegmentedItem',
  inheritAttrs: false,
})

const props = defineProps<SegmentedItemProps>()
const emits = defineEmits<SegmentedItemEmits>()

const uniqueId = getUniqueId()

const segmentedGroupContext = useSegmentedContext()

const segmentedGroupName = segmentedGroupContext?.name ?? getUniqueId()

const isReadonly = computed(() => props.readonly || segmentedGroupContext?.readonly || false)

const formItem = useFormItem()

const isDisabled = computed(
  () => props.disabled || segmentedGroupContext?.disabled || formItem?.disabled || false,
)

const { modelValue, change } = useModelValue(
  segmentedGroupContext?.props ?? props,
  segmentedGroupContext?.emits ?? emits,
)

const isChecked = computed(() => modelValue.value === props.value)

const { classes } = useTailwindVariant(
  {
    base: 'pxd-segmented-item--label px-2.5 font-medium flex size-full items-center justify-center truncate rounded-sm text-foreground-secondary peer-focus-ring outline-none select-none peer-checked:bg-gray-100 peer-disabled:cursor-not-allowed peer-disabled:text-gray-800 empty:hidden hover:text-foreground motion-safe:transition-colors',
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

function onInputChange(event: Event) {
  if (isDisabled.value) {
    return
  }

  if (isReadonly.value) {
    if (event.target instanceof HTMLInputElement) {
      event.target.checked = isChecked.value
    }

    return
  }

  change(props.value, { reason: 'item-press', event })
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
</script>

<template>
  <label
    data-segmented-item
    :data-disabled="isDisabled"
    :data-readonly="isReadonly"
    class="pxd-segmented-item relative flex-1 shrink-0 cursor-pointer data-[readonly=true]:cursor-default"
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
      <slot>
        {{ label }}
      </slot>
    </div>
  </label>
</template>
