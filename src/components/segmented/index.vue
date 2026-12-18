<script lang="ts" setup>
import type { SegmentedProps, SegmentedEmits, SegmentedChangeValue } from './types'
import { computed, watch } from 'vue'
import { optionItems } from '../../agent/items.js'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { cancelableChangeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { BASIC_HEIGHTS, SIZE_TEXT_CLASS } from '../../constants/size.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { provideSegmentedContext } from '../../contexts/segmented.js'
import { runBeforeAction } from '../../utils/_internal/before-action.js'
import { getUniqueId, getFallbackValue } from '../../utils/helper.js'
import PSegmentedItem from '../segmented-item/index.vue'

defineOptions({
  name: 'PSegmented',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SegmentedProps>(), {
  options: () => [],
  modelValue: '',
})

const emits = defineEmits<SegmentedEmits>()

const SIZES = {
  sm: `${BASIC_HEIGHTS.sm} ${SIZE_TEXT_CLASS.sm}`,
  md: `${BASIC_HEIGHTS.md} ${SIZE_TEXT_CLASS.md}`,
  lg: `${BASIC_HEIGHTS.lg} ${SIZE_TEXT_CLASS.lg}`,
}

let changeToken = 0

const notify = useAgentChange(emits)
const configProvider = useConfigProvider()

const computedSize = computed(() => getFallbackValue(props.size, SIZES, configProvider.size))

const {
  id: controlId,
  invalid: isInvalid,
  disabled: isDisabled,
  required: isRequired,
  describedBy,
  labelId,
} = useFormControl({
  id: () => props.id,
  fallbackId: getUniqueId('p-segmented'),
  invalid: () => props.invalid,
  disabled: () => props.disabled,
})
useAgentNode({
  name: 'segmented',
  items: () => optionItems(props.options, props.modelValue),
  state: () => ({ value: props.modelValue ?? null }),
  actions: {
    setValue: async (value) => {
      const next = value as SegmentedChangeValue

      if (next === props.modelValue) {
        return
      }

      if (!(await allowChange(next))) {
        return
      }

      const details = cancelableChangeDetailsFor({ reason: 'api' })

      notify(next, details)

      if (!details.canceled) {
        emits('update:model-value', next)
      }
    },
  },
})

function allowChange(next: SegmentedChangeValue) {
  const token = ++changeToken

  if (!props.beforeChange) {
    return true
  }

  const result = runBeforeAction(props.beforeChange, next, props.modelValue ?? '')

  if (typeof result === 'boolean') {
    return result
  }

  return result.then((allowed) => allowed && token === changeToken)
}

watch(
  () => props.modelValue,
  () => {
    changeToken += 1
  },
)

provideSegmentedContext({
  props,
  emits,
  name: getUniqueId(),
  get disabled() {
    return isDisabled.value
  },
  get readonly() {
    return props.readonly
  },
  allowChange,
})
</script>

<template>
  <div
    data-segmented
    role="radiogroup"
    :id="controlId"
    class="pxd-segmented p-1 flex touch-manipulation rounded-lg border"
    :class="[fullWidth ? 'w-full' : 'w-max', computedSize]"
    :aria-invalid="isInvalid || undefined"
    :aria-disabled="isDisabled || undefined"
    :aria-readonly="readonly || undefined"
    :aria-required="isRequired || undefined"
    :aria-describedby="describedBy || undefined"
    :aria-labelledby="labelId || undefined"
    v-bind="$attrs"
  >
    <slot>
      <PSegmentedItem
        v-for="option in options"
        :key="option.value"
        :label="option.label"
        :value="option.value"
        :disabled="option.disabled"
      />
    </slot>
  </div>
</template>
