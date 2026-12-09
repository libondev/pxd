<script lang="ts" setup>
import type { ReasoningProps } from './types'
import IconBrain from '@tabler/icons-vue/icons/IconBrain'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import { shallowRef, watch } from 'vue'
import { useDelayDestroy } from '../../composables/use-delay-destroy.js'
import { useDetailsCollapse } from '../../composables/use-details-collapse.js'
import { getTransitionDuration } from '../../utils/dom.js'
import PShimmerText from '../shimmer-text/index.vue'

defineOptions({
  name: 'PReasoning',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ReasoningProps>(), {
  variant: 'default',
  streaming: true,
  expand: true,
})

const contentRef = shallowRef<HTMLElement>()

const { isOpen, detailsOpen, onToggleClick, onDetailsToggle } = useDetailsCollapse(
  contentRef,
  () => props.expand,
)

const { render, show, hide } = useDelayDestroy(isOpen, {
  delay: () => getTransitionDuration(contentRef.value) + 3000,
})

watch(isOpen, (value) => {
  void (value ? show() : hide())
})
</script>

<template>
  <details
    data-reasoning
    class="pxd-reasoning w-full max-w-full"
    :class="{ 'overflow-hidden rounded-xl border bg-background-100': variant === 'default' }"
    v-bind="$attrs"
    :open="detailsOpen"
    @toggle="onDetailsToggle"
  >
    <summary
      class="pxd-reasoning--trigger group gap-2 text-sm flex cursor-pointer touch-manipulation list-none appearance-none items-center self-focus-ring outline-none select-none focus-visible:-outline-offset-2"
      :class="{
        'ps-3 p-2.5 font-medium rounded-xl text-foreground': variant === 'default',
        'w-max text-foreground-secondary hover:text-foreground motion-safe:transition-colors':
          variant === 'simple',
      }"
      @click.prevent="onToggleClick"
    >
      <IconBrain aria-hidden="true" class="size-em shrink-0" />

      <PShimmerText :variant="shimmerVariant" class="pxd-reasoning--title" :animated="streaming">
        {{ heading }}
      </PShimmerText>

      <IconChevronRight
        aria-hidden="true"
        class="size-3.5 motion-safe:transition-transform-opacity"
        :class="{
          'rotate-90': isOpen,
          'me-1 ml-auto': variant === 'default',
          'opacity-0 group-hover:opacity-100': variant === 'simple',
        }"
      />
    </summary>

    <div
      ref="contentRef"
      class="grid grid-cols-[minmax(0,1fr)] overflow-hidden motion-safe:transition-[grid-template-rows]"
      :class="isOpen ? 'grid-rows-[minmax(0,1fr)]' : 'grid-rows-[minmax(0,0fr)]'"
    >
      <div
        v-if="render"
        class="pxd-reasoning--content whitespace-normal"
        :class="{
          'px-3 py-2 text-sm border-t text-foreground-secondary': variant === 'default',
          'mbs-1.5 text-sm ms-1.5 py-1 ps-3 border-l text-foreground-secondary':
            variant === 'simple',
        }"
      >
        <slot />
      </div>
    </div>
  </details>
</template>
