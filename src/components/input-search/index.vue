<script lang="ts" setup>
import type { InputSearchEmits, InputSearchProps } from './types'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import IconSearch from '@tabler/icons-vue/icons/IconSearch'
import { shallowRef } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { useForwardRefExpose } from '../../composables/_internal/use-forward-ref-expose.js'
import { isCompositionKeydown } from '../../utils/event.js'
import PInput from '../input/index.vue'

defineOptions({
  name: 'PInputSearch',
  inheritAttrs: false,
})

const props = defineProps<InputSearchProps>()
const emits = defineEmits<InputSearchEmits>()

const inputRef = shallowRef<InstanceType<typeof PInput>>()

const { disabled: isDisabled, readonly: isReadonly } = useFormControl({
  disabled: () => props.disabled,
  readonly: () => props.readonly,
})

useAgentNode({
  name: 'input-search',
  state: () => ({
    value: props.modelValue ?? '',
    loading: props.loading ?? false,
    disabled: isDisabled.value,
    readonly: isReadonly.value,
  }),
  actions: {
    setValue: (value) => {
      emits('update:model-value', value == null ? '' : String(value))
    },
    search: () => {
      const value = props.modelValue == null ? '' : String(props.modelValue)

      if (value && !props.loading) {
        emits('search', value)
      }
    },
    focus: () => inputRef.value?.focus(),
    blur: () => inputRef.value?.blur(),
    select: () => inputRef.value?.select(),
  },
})

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || props.loading || isCompositionKeydown(event)) {
    return
  }

  const value = (event.target as HTMLInputElement).value

  if (!value) {
    return
  }

  emits('search', value)
}

defineExpose(useForwardRefExpose(inputRef))
</script>

<template>
  <PInput
    data-input-search
    ref="inputRef"
    :default-prefix-style="false"
    v-bind="$attrs"
    :model-value="modelValue"
    :disabled="disabled"
    :readonly="readonly"
    :clearable="clearable"
    @keydown="onKeydown"
    @update:model-value="emits('update:model-value', $event)"
  >
    <template #prefix>
      <div class="pxd-input-search--prefix-icon ps-3">
        <IconLoader v-if="loading" aria-hidden="true" class="motion-safe:animate-spin size-em" />
        <slot v-else name="prefix">
          <IconSearch aria-hidden="true" class="size-em" />
        </slot>
      </div>
    </template>

    <template v-if="$slots.suffix" #suffix>
      <slot name="suffix" />
    </template>
  </PInput>
</template>
