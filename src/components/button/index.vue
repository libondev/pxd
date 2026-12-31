<script lang="ts" setup>
import type { ButtonProps } from './types'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useButton } from '../../composables/_internal/use-button.js'

defineOptions({
  name: 'PButton',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ButtonProps>(), {
  iconOnly: false,
  shape: 'default',
})

const { attrs, classes, computedVariant, isDisabled } = useButton({
  variant: () => props.variant,
  size: () => props.size,
  shape: () => props.shape,
  align: () => props.align,
  iconOnly: () => props.iconOnly,
  fullWidth: () => props.fullWidth,
  disabled: () => props.disabled,
  loading: () => props.loading,
})

useAgentNode({
  name: 'button',
  state: () => ({
    disabled: isDisabled.value,
    loading: props.loading ?? false,
  }),
  actions: {},
})
</script>

<template>
  <button
    data-button
    type="button"
    :aria-busy="loading"
    :class="[classes, { 'is-disabled': isDisabled }]"
    :data-icon-only="iconOnly"
    :data-variant="computedVariant"
    :data-loading="loading || undefined"
    :disabled="isDisabled"
    v-bind="attrs"
  >
    <slot name="prefix" />

    <span data-button-content class="min-w-0 flex items-center whitespace-nowrap">
      <slot>{{ text }}</slot>
    </span>

    <slot name="suffix" />

    <span
      v-if="loading"
      aria-hidden="true"
      data-button-loading
      class="inset-0 pointer-events-none absolute z-1 flex items-center justify-center rounded-inherit bg-inherit text-foreground-secondary"
    >
      <IconLoader class="motion-safe:animate-spin size-em" />
    </span>
  </button>
</template>
