<script lang="ts" setup>
import type { TagEmits, TagProps } from './types'
import IconX from '@tabler/icons-vue/icons/IconX'
import { computed } from 'vue'
import {
  createTailwindVariant,
  useTailwindVariant,
} from '../../composables/_internal/use-tailwind-variant.js'
import { useConfigProvider } from '../../contexts/config-provider.js'

defineOptions({
  name: 'PTag',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<TagProps>(), {
  as: 'span',
  shape: 'default',
  variant: 'pill',
})

const emits = defineEmits<TagEmits>()

const iconSlotClasses = createTailwindVariant({
  base: 'inline-flex shrink-0 items-center justify-center',
  variants: {
    size: {
      xs: 'w-2.5 h-2.5 p-0.5 text-[0.6875rem]',
      sm: 'w-3 h-3 p-0.5 text-xs',
      md: 'w-4 h-4 text-xs',
      lg: 'w-5 h-5 text-sm',
    },
    slot: {},
  },
  compoundVariants: [
    {
      size: 'sm',
      slot: 'prefix',
      class: '-ms-0.5',
    },
    {
      size: 'md',
      slot: 'prefix',
      class: '-ms-01',
    },
    {
      size: 'lg',
      slot: 'prefix',
      class: '-ms-1.5',
    },
    {
      size: 'sm',
      slot: 'suffix',
      class: '-me-0.5',
    },
    {
      size: 'md',
      slot: 'suffix',
      class: '-me-1.5',
    },
    {
      size: 'lg',
      slot: 'suffix',
      class: '-me-1.5',
    },
  ],
})

const configProvider = useConfigProvider()

const computedSize = computed(() => props.size || configProvider.size)

const prefixClasses = computed(() => iconSlotClasses({ size: computedSize.value, slot: 'prefix' }))
const suffixClasses = computed(() => iconSlotClasses({ size: computedSize.value, slot: 'suffix' }))

const { attrs, classes } = useTailwindVariant(
  {
    base: 'pxd-tag font-medium gap-1 font-sans inline-flex items-center justify-center leading-none text-nowrap whitespace-nowrap no-underline! outline-none text-trim-both motion-safe:transition-appearance',
    variants: {
      variant: {
        pill: 'border bg-background-100',
        primary: 'bg-primary text-primary-foreground',
        secondary: 'border border-gray-alpha-300 bg-gray-200 text-gray-1000',
        gray: 'text-white bg-gray-900',
        blue: 'bg-blue-800 text-gray-100 dark:text-gray-1000',
        purple: 'bg-purple-900 text-gray-100 dark:text-gray-1000',
        amber: 'bg-amber-700 text-gray-1000 dark:text-gray-100',
        red: 'bg-red-900 text-gray-100 dark:text-gray-1000',
        pink: 'bg-pink-900 text-gray-100 dark:text-gray-1000',
        green: 'bg-green-900 text-gray-100 dark:text-gray-1000',
        teal: 'bg-teal-900 text-gray-100 dark:text-gray-1000',
        'gray-subtle': 'bg-gray-200 text-gray-1000',
        'blue-subtle': 'bg-blue-200 text-blue-900',
        'purple-subtle': 'bg-purple-200 text-purple-900',
        'amber-subtle': 'bg-amber-200 text-amber-900',
        'red-subtle': 'bg-red-200 text-red-900',
        'pink-subtle': 'bg-pink-200 text-pink-900',
        'green-subtle': 'bg-green-200 text-green-900',
        'teal-subtle': 'bg-teal-200 text-teal-900',
        inverted: 'bg-gray-1000 text-gray-100',
        vue: 'bg-[linear-gradient(315deg,#42d392_25%,#647eff)] text-gray-100 dark:text-gray-1000',
        trial: 'bg-[linear-gradient(135deg,#0070f3,#f81ce5)] text-gray-100 dark:text-gray-1000',
        turborepo: 'bg-[linear-gradient(135deg,#ff1e56,#0096ff)] text-gray-100 dark:text-gray-1000',
      },
      shape: {
        default: 'rounded-md',
        square: 'rounded-none',
        rounded: 'rounded-full',
      },
      size: {
        xs: 'px-1 h-4 text-[0.6875rem]',
        sm: 'px-1.5 h-5 text-xs',
        md: 'px-2.5 h-6 text-xs',
        lg: 'px-3 h-8 text-sm',
      },
    },
  },
  {
    selection: () => ({
      variant: props.variant,
      shape: props.shape,
      size: computedSize.value,
    }),
  },
)

function onClose(ev: Event) {
  emits('close', ev)
}
</script>

<template>
  <Component
    data-tag
    :is="as"
    :type="as === 'button' ? 'button' : undefined"
    :class="classes"
    :data-variant="variant"
    v-bind="attrs"
  >
    <span v-if="$slots.prefix" class="pxd-tag--prefix" :class="prefixClasses">
      <slot name="prefix" />
    </span>

    <slot />

    <button
      v-if="closeable"
      type="button"
      class="pxd-tag--close relative cursor-pointer appearance-none rounded-sm text-foreground-secondary self-focus-ring hover:bg-gray-alpha-200 hover:text-foreground active:bg-gray-alpha-300 motion-safe:transition-colors"
      :class="suffixClasses"
      @click.stop="onClose"
    >
      <IconX class="size-em" aria-hidden="true" />
    </button>
  </Component>
</template>
