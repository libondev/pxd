<script lang="ts" setup>
import type { CheckboxGroupChangeValue, CheckboxGroupEmits, CheckboxGroupProps } from './types'
import { optionItems } from '../../agent/items.js'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { cancelableChangeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { provideCheckboxGroupContext } from '../../contexts/checkbox.js'
import { getUniqueId } from '../../utils/helper.js'
import PCheckbox from '../checkbox/index.vue'
import PStack from '../stack/index.vue'

defineOptions({
  name: 'PCheckboxGroup',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<CheckboxGroupProps>(), {
  modelValue: () => [],
  options: () => [],
})

const emits = defineEmits<CheckboxGroupEmits>()
const notify = useAgentChange(emits)

const {
  id: controlId,
  invalid: isInvalid,
  disabled: isDisabled,
  required: isRequired,
  describedBy,
  labelId,
} = useFormControl({
  id: () => props.id,
  fallbackId: getUniqueId('p-checkbox-group'),
  invalid: () => props.invalid,
  disabled: () => props.disabled,
})

useAgentNode({
  name: 'checkbox-group',
  closed: true,
  items: () => optionItems(props.options, props.modelValue),
  state: () => ({ value: props.modelValue ?? [] }),
  actions: {
    setValue,
  },
})

function setValue(value: CheckboxGroupChangeValue) {
  const details = cancelableChangeDetailsFor({ reason: 'api' })

  notify(value, details)

  if (!details.canceled) {
    emits('update:model-value', value)
  }
}

function selectAll(): void {
  if (isDisabled.value) {
    return
  }

  const current = props.modelValue ?? []
  const selected = new Set(current)
  const next = [...current]

  for (const option of props.options) {
    if (!option.disabled && !selected.has(option.value)) {
      selected.add(option.value)
      next.push(option.value)
    }
  }

  if (next.length === current.length) {
    return
  }

  setValue(next)
}

function isAllSelected(): boolean {
  const enabled = props.options.filter((option) => !option.disabled)
  const current = props.modelValue ?? []

  return enabled.length > 0 && enabled.every((option) => current.includes(option.value))
}

provideCheckboxGroupContext({
  props,
  emits,
  get disabled() {
    return isDisabled.value
  },
  get readonly() {
    return props.readonly
  },
})

defineExpose({
  selectAll,
  isAllSelected,
})
</script>

<template>
  <PStack
    data-checkbox-group
    class="pxd-checkbox-group"
    role="group"
    aria-label="Checkbox Group"
    aria-multiselectable="true"
    :id="controlId"
    :aria-invalid="isInvalid || undefined"
    :aria-disabled="isDisabled || undefined"
    :aria-readonly="readonly || undefined"
    :aria-required="isRequired || undefined"
    :aria-describedby="describedBy || undefined"
    :aria-labelledby="labelId || undefined"
    v-bind="$attrs"
  >
    <slot>
      <PCheckbox v-for="option in options" :key="option.value" v-bind="option" />
    </slot>
  </PStack>
</template>
