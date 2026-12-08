<script lang="ts" setup>
import type { ExpandButtonEmits, ExpandButtonProps } from './types'
import IconChevronDown from '@tabler/icons-vue/icons/IconChevronDown'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import PButton from '../button/index.vue'

defineOptions({
  name: 'PExpandButton',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ExpandButtonProps>(), {
  moreText: 'Show More',
  lessText: 'Show Less',
  modelValue: false,
})

const emits = defineEmits<ExpandButtonEmits>()

const { modelValue: isExpanded, change } = useModelValue(props, emits)

useAgentNode({
  name: 'expand-button',
  namedBy: 'button',
  state: () => ({ expanded: isExpanded.value }),
  actions: {
    setValue: (value) => {
      change(Boolean(value), { reason: 'api' })
    },
    toggle: () => {
      change(!isExpanded.value, { reason: 'api' })
    },
  },
})

function onToggleExpand() {
  change(!isExpanded.value, { reason: 'trigger-press' })
}
</script>

<template>
  <div data-expand-button class="pxd-expand-button px-4 mbs-4 flex w-full items-center">
    <PButton
      class="relative z-1"
      shape="rounded"
      :text="isExpanded ? lessText : moreText"
      v-bind="$attrs"
      @click="onToggleExpand"
    >
      <template #suffix>
        <IconChevronDown
          aria-hidden="true"
          class="-ms-0.5 size-em motion-safe:transition-transform"
          :class="{ 'rotate-180': isExpanded }"
        />
      </template>
    </PButton>
  </div>
</template>

<style>
.pxd-expand-button::before,
.pxd-expand-button::after {
  content: '';
  display: block;
  width: 100%;
  border-top: 1px solid var(--color-gray-alpha-300);
}
</style>
