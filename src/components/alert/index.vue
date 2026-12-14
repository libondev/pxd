<script lang="ts" setup>
import type { AlertProps } from './types'
import IconAlertTriangle from '@tabler/icons-vue/icons/IconAlertTriangle'
import IconCircleCheck from '@tabler/icons-vue/icons/IconCircleCheck'
import IconInfoCircle from '@tabler/icons-vue/icons/IconInfoCircle'
import IconInfoOctagon from '@tabler/icons-vue/icons/IconInfoOctagon'
import { computed, h } from 'vue'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useConfigProvider } from '../../contexts/config-provider.js'

defineOptions({
  name: 'PAlert',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<AlertProps>(), {
  showLabel: true,
  variant: 'default',
})

const VARIANTS_ICON = {
  success: IconCircleCheck,
  error: IconInfoOctagon,
  warning: IconAlertTriangle,
  default: IconInfoCircle,
  primary: IconInfoCircle,
  violet: IconInfoCircle,
  cyan: IconInfoCircle,
  ghost: IconInfoCircle,
} as const

const computedLabel = computed(() => {
  if (props.label) {
    return h('span', null, props.label)
  }

  if (props.showLabel) {
    return VARIANTS_ICON[props.variant]
  }

  return false
})

const configProvider = useConfigProvider()
const { attrs, classes } = useTailwindVariant(
  {
    base: 'pxd-alert gap-2 max-sm:flex-col flex max-w-full rounded-md border',
    variants: {
      size: {
        sm: 'px-2 py-1.5 text-xs has-[[data-alert-action]]:pe-1.5',
        md: 'px-3 py-2 text-sm has-[[data-alert-action]]:pe-2',
        lg: 'px-4 py-2.5 text-base has-[[data-alert-action]]:pe-2.5',
      },
      variant: {
        success: 'border-blue-500 text-blue-900',
        error: 'border-red-500 text-red-900',
        warning: 'border-amber-500 text-amber-900',
        default: 'text-gray-1000',
        primary: 'border-gray-alpha-400 text-primary',
        violet: 'text-violet-900 border-violet-300',
        cyan: 'border-teal-500 text-teal-900',
        ghost: 'border-transparent',
      },
      fill: {},
    },
    compoundVariants: [
      { variant: 'success', fill: true, class: 'border-blue-400 bg-blue-200' },
      { variant: 'error', fill: true, class: 'border-red-400 bg-red-200' },
      { variant: 'warning', fill: true, class: 'border-amber-400 bg-amber-200' },
      { variant: 'default', fill: true, class: 'border-gray-400 bg-gray-200' },
      {
        variant: 'primary',
        fill: true,
        class: 'border-gray-100 bg-primary text-primary-foreground',
      },
      { variant: 'violet', fill: true, class: 'border-violet-300 bg-violet-200' },
      { variant: 'cyan', fill: true, class: 'border-teal-400 bg-teal-200' },
    ],
  },
  {
    selection: () => ({
      fill: props.fill,
      size: props.size || configProvider.size,
      variant: props.variant,
    }),
  },
)
</script>

<template>
  <div data-alert :class="classes" :data-variant="variant" v-bind="attrs">
    <div class="gap-2 flex flex-1 shrink-0 items-center">
      <slot v-if="computedLabel" name="label">
        <Component :is="computedLabel" class="font-medium size-em h-lh shrink-0" />
      </slot>

      <span class="flex-1 shrink-0">
        <slot>{{ text }}</slot>
      </span>
    </div>

    <div v-if="$slots.action" data-alert-action class="pxd-alert--action max-sm:ps-7 shrink-0">
      <slot name="action" />
    </div>
  </div>
</template>
