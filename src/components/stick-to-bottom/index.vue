<script lang="ts" setup>
import type { StickToBottomEmits, StickToBottomProps } from './types'
import { cn } from 'cn'
import { computed, shallowRef, watch } from 'vue'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useStickToBottom } from '../../composables/use-stick-to-bottom.js'
import PFader from '../fader/index.vue'

defineOptions({
  name: 'PStickToBottom',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<StickToBottomProps>(), {
  disabled: false,
  threshold: 16,
  fader: false,
  anchor: false,
})

const emits = defineEmits<StickToBottomEmits>()

const containerRef = shallowRef<HTMLElement>()
const contentRef = shallowRef<HTMLElement>()
const actionRef = shallowRef<HTMLElement>()

const wrapperClasses = computed(() =>
  cn(
    'pxd-stick-to-bottom--wrapper min-h-0 size-full max-h-inherit max-w-full overflow-y-auto overscroll-y-contain',
    props.anchor ? '[overflow-anchor:auto]' : '[overflow-anchor:none]',
    props.wrapperClass,
  ),
)

const notify = useAgentChange(emits)
const { isAtBottom, scrollToBottom, forceStickToBottom, stickIfNeeded, update } = useStickToBottom(
  containerRef,
  contentRef,
  {
    threshold: () => props.threshold,
    enabled: () => !props.disabled,
    action: actionRef,
  },
)

useAgentNode({
  name: 'stick-to-bottom',
  pressRoots: () => [],
  state: () => ({ atBottom: isAtBottom.value }),
  actions: {
    scrollToBottom,
  },
})

watch(
  () => isAtBottom.value,
  (value) => {
    notify(value, changeDetailsFor({ reason: 'sync' }))
  },
)

defineExpose({
  containerRef,
  contentRef,
  isAtBottom,
  scrollToBottom,
  forceStickToBottom,
  stickIfNeeded,
  update,
})
</script>

<template>
  <div
    data-stick-to-bottom
    class="pxd-stick-to-bottom min-h-0 relative w-full max-w-full"
    v-bind="$attrs"
  >
    <div ref="containerRef" :class="wrapperClasses">
      <div ref="contentRef" class="pxd-stick-to-bottom--content" :class="contentClass">
        <slot />
      </div>
    </div>

    <PFader
      v-if="fader"
      :color="faderColor"
      :direction="faderDirection"
      :dimension="faderDimension"
      :threshold="threshold"
      :scroll-target="containerRef"
    />

    <div
      v-if="$slots.action"
      ref="actionRef"
      class="pxd-stick-to-bottom--action inset-x-0 bottom-1 absolute z-1"
    >
      <slot
        name="action"
        :container="containerRef"
        :is-at-bottom="isAtBottom"
        :scroll-to-bottom="scrollToBottom"
        :force-stick-to-bottom="forceStickToBottom"
      />
    </div>
  </div>
</template>
