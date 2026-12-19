<script lang="ts" setup>
import type { SuggestionEmits, SuggestionOption, SuggestionProps } from './types'
import { computed } from 'vue'
import { optionItems } from '../../agent/items.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import {
  createTailwindVariant,
  useTailwindVariant,
} from '../../composables/_internal/use-tailwind-variant.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getUniqueId } from '../../utils/helper.js'

defineOptions({
  name: 'PSuggestion',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SuggestionProps>(), {
  direction: 'horizontal',
})

const emits = defineEmits<SuggestionEmits>()

const headingId = getUniqueId('pxd-suggestion-heading')
const listClasses = createTailwindVariant({
  base: 'pxd-suggestion--list gap-2 flex',
  variants: {
    direction: {
      horizontal: 'flex-row flex-wrap',
      vertical: 'flex-col',
    },
  },
})

const itemClasses = createTailwindVariant({
  base: 'pxd-suggestion--item gap-2 flex max-w-full min-w-0 cursor-pointer appearance-none items-center rounded-lg border bg-background-100 text-start font-inherit text-foreground self-focus-ring outline-none not-aria-disabled:hover:bg-background-hover not-aria-disabled:active:bg-background-active aria-disabled:cursor-not-allowed aria-disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11 motion-safe:transition-colors',
  variants: {
    size: {
      sm: 'px-2.5 py-1.5 text-sm',
      md: 'px-3 py-2 text-sm',
      lg: 'px-4 py-2.5 text-base',
    },
  },
})

const optionList = computed<SuggestionOption[]>(() =>
  props.options.map((option) => {
    const resolved = typeof option === 'string' ? { value: option } : option

    return { ...resolved, label: resolved.label ?? resolved.value }
  }),
)

const configProvider = useConfigProvider()

const computedSize = computed(() => props.size || configProvider.size)

const { attrs, classes } = useTailwindVariant({
  base: 'pxd-suggestion gap-2 min-w-0 flex max-w-full flex-col',
})
useAgentNode({
  name: 'suggestion',
  items: () => optionItems(optionList.value),
  state: () => ({ disabled: props.disabled ?? false }),
  actions: {},
})

function isOptionDisabled(option: SuggestionOption) {
  return Boolean(props.disabled || option.disabled)
}

function onSelect(option: SuggestionOption) {
  if (isOptionDisabled(option)) {
    return
  }

  emits('select', option)
}
</script>

<template>
  <div
    data-suggestion
    role="group"
    :aria-labelledby="heading || $slots.heading ? headingId : undefined"
    :aria-disabled="disabled || undefined"
    :class="classes"
    v-bind="attrs"
  >
    <h3
      v-if="heading || $slots.heading"
      :id="headingId"
      class="pxd-suggestion--heading text-sm font-medium text-balance text-foreground-secondary"
    >
      <slot name="heading">{{ heading }}</slot>
    </h3>

    <div :class="listClasses({ direction })">
      <button
        v-for="(option, index) in optionList"
        :key="option.value"
        type="button"
        data-suggestion-item
        :class="itemClasses({ size: computedSize })"
        :aria-disabled="isOptionDisabled(option) || undefined"
        :data-agent-confirm="option.confirm"
        @click="onSelect(option)"
      >
        <slot name="item" :item="option" :index="index">
          <component
            :is="option.icon"
            v-if="option.icon"
            aria-hidden="true"
            class="pxd-suggestion--icon size-em shrink-0 text-foreground-secondary"
          />

          <span class="pxd-suggestion--body min-w-0 gap-0.5 flex flex-col items-start">
            <span class="pxd-suggestion--label break-words">{{ option.label }}</span>

            <span
              v-if="option.description"
              class="pxd-suggestion--description text-xs break-words text-foreground-secondary"
            >
              {{ option.description }}
            </span>
          </span>
        </slot>
      </button>
    </div>
  </div>
</template>
