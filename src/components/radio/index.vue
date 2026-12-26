<script lang="ts" setup>
import type { RadioEmits, RadioProps } from './types'
import { computed } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useFormItem } from '../../composables/use-form-item.js'
import { useFormContext } from '../../contexts/form.js'
import { useRadioGroupContext } from '../../contexts/radio.js'
import { getUniqueId } from '../../utils/helper.js'

defineOptions({
  name: 'PRadio',
  inheritAttrs: false,
})

const props = defineProps<RadioProps>()
const emits = defineEmits<RadioEmits>()

const uniqueId = getUniqueId()

const radioGroupContext = useRadioGroupContext()

const radioGroupName = radioGroupContext?.name ?? getUniqueId()

const form = useFormContext(null)
const formItem = useFormItem()

const isReadonly = computed(
  () =>
    props.readonly || radioGroupContext?.readonly || formItem?.readonly || form?.readonly || false,
)

const isDisabled = computed(
  () =>
    props.disabled || radioGroupContext?.disabled || formItem?.disabled || form?.disabled || false,
)

const { modelValue, change } = useModelValue(
  radioGroupContext?.props ?? props,
  radioGroupContext?.emits ?? emits,
)

const isSelected = computed(() => modelValue.value === props.value)

const { classes } = useTailwindVariant(
  {
    base: 'pxd-radio--inner size-4 after:content-empty after:size-2 inline-flex items-center justify-center rounded-full border peer-focus-ring after:scale-40 after:rounded-full after:bg-primary after:opacity-0 peer-checked:after:scale-100 peer-checked:after:opacity-100 motion-safe:transition-colors motion-safe:after:transition-appearance',
    variants: {
      checked: {
        true: 'border-primary bg-background-100',
        false: 'border-gray-alpha-400 bg-background-100',
      },
      disabled: {
        true: 'border-gray-500 bg-gray-100 group-hover/radio:bg-gray-100 after:bg-gray-500',
        false: 'group-hover/radio:bg-gray-200',
      },
    },
  },
  {
    mergeAttrsClass: false,
    selection: () => ({
      checked: isSelected.value,
      disabled: isDisabled.value,
    }),
  },
)

// A group that renders its choices from `options` reports them once; one whose buttons are
// written by hand leaves each button to report itself.
if (!radioGroupContext?.props.options?.length) {
  useAgentNode({
    name: 'radio',
    state: () => ({
      checked: isSelected.value,
      disabled: isDisabled.value,
      readonly: isReadonly.value,
    }),
    actions: {
      select: () => {
        change(props.value, { reason: 'api' })
      },
    },
  })
}

function onInputChange(event: Event) {
  if (isDisabled.value) {
    return
  }

  const input = event.target as HTMLInputElement

  if (isReadonly.value) {
    input.checked = isSelected.value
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
    data-radio
    :data-disabled="isDisabled"
    :data-readonly="isReadonly"
    class="pxd-radio group/radio gap-2 relative inline-flex max-w-full cursor-pointer touch-manipulation items-center data-[disabled=true]:cursor-not-allowed data-[disabled=true]:text-gray-500 data-[readonly=true]:cursor-default"
    :for="uniqueId"
    v-bind="$attrs"
  >
    <input
      :id="uniqueId"
      type="radio"
      :value="value"
      class="peer visually-hidden"
      :checked="isSelected"
      :disabled="isDisabled"
      :aria-readonly="isReadonly || undefined"
      :name="radioGroupName"
      @change="onInputChange"
      @click="onInputClick"
      @keydown="onInputKeydown"
    />

    <span aria-hidden="true" :class="classes" />

    <span class="text-sm flex-1 shrink-0 leading-none empty:hidden">
      <slot>
        {{ label }}
      </slot>
    </span>
  </label>
</template>
