<script lang="ts" setup>
import type { ChangeAt } from '../../types/shared/change'
import type { CheckboxChangeReason, CheckboxEmits, CheckboxProps } from './types'
import IconCheck from '@tabler/icons-vue/icons/IconCheck'
import IconMinus from '@tabler/icons-vue/icons/IconMinus'
import { computed, shallowRef } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useFormItem } from '../../composables/use-form-item.js'
import { useCheckboxGroupContext } from '../../contexts/checkbox.js'
import { useFormContext } from '../../contexts/form.js'
import { getUniqueId } from '../../utils/helper.js'

defineOptions({
  name: 'PCheckbox',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<CheckboxProps>(), {
  shape: 'default',
  value: true,
})

const emits = defineEmits<CheckboxEmits>()

const uniqueId = getUniqueId()

const rootRef = shallowRef<HTMLElement>()

const checkboxGroupContext = useCheckboxGroupContext()
const form = useFormContext(null)
const formItem = useFormItem()

const isReadonly = computed(
  () =>
    props.readonly ||
    checkboxGroupContext?.readonly ||
    formItem?.readonly ||
    form?.readonly ||
    false,
)

const isDisabled = computed(
  () =>
    props.disabled ||
    checkboxGroupContext?.disabled ||
    formItem?.disabled ||
    form?.disabled ||
    false,
)

const { modelValue, change } = useModelValue(
  checkboxGroupContext?.props ?? props,
  checkboxGroupContext?.emits ?? emits,
)

const isSelected = computed(() => {
  if (Array.isArray(modelValue.value)) {
    return modelValue.value.includes(props.value)
  }

  if (typeof props.value === 'boolean') {
    return modelValue.value as boolean
  }

  return modelValue.value === props.value
})

const { classes } = useTailwindVariant(
  {
    base: 'pxd-checkbox--inner size-4 p-0.5 inline-flex shrink-0 transform-gpu items-center justify-center overflow-hidden border text-primary-foreground peer-focus-ring motion-safe:transition-colors',
    variants: {
      checked: {},
      disabled: {},
      shape: {
        default: 'rounded-sm',
        square: 'rounded-none',
        rounded: 'rounded-full',
      },
    },
    compoundVariants: [
      {
        checked: true,
        disabled: false,
        class: 'border-primary bg-primary',
      },
      {
        checked: true,
        disabled: true,
        class: 'border-gray-500 bg-gray-500',
      },
      {
        checked: false,
        disabled: false,
        class: 'border-gray-alpha-400 bg-background-100 group-hover/checkbox:bg-gray-200',
      },
      {
        checked: false,
        disabled: true,
        class: 'border-gray-500 bg-gray-100',
      },
    ],
  },
  {
    mergeAttrsClass: false,
    selection: () => ({
      shape: props.shape,
      checked: isSelected.value,
      disabled: isDisabled.value,
    }),
  },
)

// A group that renders its choices from `options` reports them once, with the group's own
// `setValue`; one whose boxes are written by hand leaves each box to report itself.
if (!checkboxGroupContext?.props.options?.length) {
  useAgentNode({
    name: 'checkbox',
    el: () => rootRef.value,
    state: () => ({
      checked: isSelected.value,
      disabled: isDisabled.value,
      readonly: isReadonly.value,
      indeterminate: props.indeterminate ?? false,
    }),
    actions: {
      setValue: (value) => {
        setChecked(Boolean(value), { reason: 'api' })
      },
      toggle: () => {
        setChecked(!isSelected.value, { reason: 'api' })
      },
    },
  })
}

function setChecked(checked: boolean, at: ChangeAt<CheckboxChangeReason>) {
  if (Array.isArray(modelValue.value)) {
    change(
      checked
        ? [...modelValue.value, props.value]
        : modelValue.value.filter((v) => v !== props.value),
      at,
    )

    return
  }

  change(checked, at)
}

function onInputChange(event: Event) {
  const input = event.target as HTMLInputElement

  if (isReadonly.value) {
    input.checked = isSelected.value
    return
  }

  setChecked(input.checked, { reason: 'item-press', event })
}

function onInputClick(event: MouseEvent) {
  if (isReadonly.value) {
    event.preventDefault()
  }
}
</script>

<template>
  <label
    ref="rootRef"
    data-checkbox
    :data-disabled="isDisabled"
    :data-readonly="isReadonly"
    class="pxd-checkbox group/checkbox gap-2 relative inline-flex max-w-full cursor-pointer touch-manipulation items-center data-[disabled=true]:cursor-not-allowed data-[disabled=true]:text-gray-500 data-[readonly=true]:cursor-default"
    :for="uniqueId"
    v-bind="$attrs"
  >
    <input
      :id="uniqueId"
      :value="value"
      type="checkbox"
      class="peer visually-hidden"
      :checked="isSelected"
      :indeterminate="indeterminate"
      :disabled="isDisabled"
      :aria-readonly="isReadonly || undefined"
      :name="uniqueId"
      @change="onInputChange"
      @click="onInputClick"
    />

    <span aria-hidden="true" :class="classes">
      <IconCheck aria-hidden="true" v-if="isSelected" class="size-3" />
      <IconMinus aria-hidden="true" v-else-if="indeterminate" class="size-3" />
      <span v-else class="size-3" />
    </span>

    <span class="text-sm flex-1 shrink-0 leading-none empty:hidden">
      <slot>
        {{ label }}
      </slot>
    </span>
  </label>
</template>
