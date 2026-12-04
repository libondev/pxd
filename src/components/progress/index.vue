<script lang="ts" setup>
import type { ProgressProps } from './types'
import { computed, shallowRef, useAttrs } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { VARIANT_COLORS } from '../../constants/variant-colors.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getColorByThreshold } from '../../utils/helper.js'

defineOptions({
  name: 'PProgress',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ProgressProps>(), {
  min: 0,
  max: 100,
  showLabel: false,
  variant: 'primary',
})

const isIndeterminate = computed(() => props.modelValue === null || props.modelValue === undefined)

const progress = computed(() => props.modelValue ?? 0)

const computedLabel = computed(() => {
  if (props.label) {
    return String(props.label)
  }

  if (props.showLabel && !isIndeterminate.value) {
    return String(progress.value)
  }

  return false
})
const relativeProgress = computed(() => progress.value - props.min)

const percentage = computed(() => {
  const range = props.max - props.min
  return range > 0 ? (relativeProgress.value / range) * 100 : 0
})

const progressValue = computed(() => (isIndeterminate.value ? undefined : percentage.value))

const computedColors = computed(() => {
  const { colors, variant } = props

  if (colors) {
    return getColorByThreshold(percentage.value, colors) || VARIANT_COLORS[variant]
  }

  return VARIANT_COLORS[variant]
})

const computedProgressBarStyles = computed(() => {
  return {
    '--progress-fill': computedColors.value || VARIANT_COLORS.primary,
  }
})

const progressRef = shallowRef<HTMLProgressElement>()
const configProvider = useConfigProvider()
const attrs = useAttrs()
const progressAttrs = computed(() =>
  Object.fromEntries(Object.entries(attrs).filter(([key]) => key.startsWith('aria-'))),
)
const wrapperAttrs = computed(() =>
  Object.fromEntries(Object.entries(attrs).filter(([key]) => !key.startsWith('aria-'))),
)
const { classes } = useTailwindVariant(
  {
    base: 'pxd-progress-bar flex-1 shrink-0 appearance-none overflow-clip rounded-full bg-gray-200',
    variants: {
      size: {
        sm: 'h-2',
        md: 'h-2.5',
        lg: 'h-3.5',
      },
    },
  },
  {
    mergeAttrsClass: false,
    selection: () => ({ size: props.size || configProvider.size }),
  },
)

useAgentNode({
  name: 'progress',
  el: () => progressRef.value,
  state: () => ({
    value: isIndeterminate.value ? null : progress.value,
    min: props.min,
    max: props.max,
    percentage: Math.round(percentage.value),
    indeterminate: isIndeterminate.value,
  }),
  actions: {},
})
</script>

<template>
  <div
    data-progress
    class="pxd-progress flex w-full items-center"
    :data-variant="variant"
    :data-indeterminate="isIndeterminate || undefined"
    v-bind="wrapperAttrs"
  >
    <progress
      ref="progressRef"
      v-bind="progressAttrs"
      :class="classes"
      max="100"
      :data-indeterminate="isIndeterminate || undefined"
      :value="progressValue"
      :style="computedProgressBarStyles"
    />

    <span
      v-if="computedLabel || $slots.default"
      class="text-sm ms-3 font-mono text-foreground-secondary empty:hidden"
    >
      <slot>
        {{ computedLabel }}
      </slot>
    </span>
  </div>
</template>

<style lang="postcss">
.pxd-progress-bar {
  &::-webkit-progress-bar {
    background-color: transparent;
  }

  &::-webkit-progress-value {
    background-color: var(--progress-fill);
    border-radius: 9999px;
  }

  &::-moz-progress-bar {
    background-color: var(--progress-fill);
    border-radius: 9999px;
  }

  &[data-indeterminate] {
    background-image: linear-gradient(90deg, transparent, var(--progress-fill), transparent);
    background-repeat: no-repeat;
    background-size: 40% 100%;
    animation: pxd-progress-indeterminate 1.4s ease-in-out infinite;
  }
}

@keyframes pxd-progress-indeterminate {
  from {
    background-position: -50% 0;
  }

  to {
    background-position: 150% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pxd-progress-bar[data-indeterminate] {
    animation: none;
    background-position: center;
  }
}
</style>
