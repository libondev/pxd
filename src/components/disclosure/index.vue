<script lang="ts" setup>
import type { DisclosureEmits, DisclosureProps, DisclosureVariant } from './types'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import { cn } from 'cn'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { useDetailsReveal } from '../../composables/_internal/use-details-reveal.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useMotionReduced } from '../../composables/use-motion-reduce.js'
import { getTransitionDuration } from '../../utils/dom.js'

defineOptions({
  name: 'PDisclosure',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<DisclosureProps>(), {
  expand: true,
  unmount: false,
  variant: 'default',
})
const emits = defineEmits<DisclosureEmits>()

const SUMMARY_BASE =
  'pxd-disclosure--trigger max-w-full group relative gap-2 text-sm flex cursor-pointer touch-manipulation list-none appearance-none items-center self-focus-ring outline-none select-none focus-visible:z-1'

const SUMMARY_VARIANTS: Record<DisclosureVariant, string> = {
  default: 'font-medium px-2.5 py-2 rounded-lg text-foreground focus-visible:-outline-offset-2',
  simple:
    'w-max rounded-sm text-foreground-secondary group-open/disclosure:text-foreground hover:text-foreground motion-safe:transition-colors',
  plain: '',
}

const CONTENT_VARIANTS: Record<DisclosureVariant, string> = {
  default: 'p-3 border-t',
  simple: 'ms-1.5 mbs-1.5 ps-4 py-0.5 border-l',
  plain: '',
}

// A transition that never runs (zero duration outside the reduced-motion path) would otherwise
// leave the clip on while the content is open.
const REVEAL_FALLBACK_MS = 50
let revealTimer: ReturnType<typeof setTimeout> | undefined

const contentRef = shallowRef<HTMLElement>()

const summaryClasses = computed(() =>
  cn(SUMMARY_BASE, SUMMARY_VARIANTS[props.variant], props.summaryClass),
)

const contentClasses = computed(() => cn(CONTENT_VARIANTS[props.variant], props.contentClass))

const { attrs, classes } = useTailwindVariant(
  {
    base: 'pxd-disclosure group/disclosure w-full max-w-full',
    variants: {
      variant: {
        default: 'overflow-hidden rounded-lg border bg-background-100',
        simple: '',
        plain: '',
      },
    },
  },
  {
    selection: () => ({ variant: props.variant }),
  },
)

const { isOpen, detailsOpen, onToggleClick, onDetailsToggle, render } = useDetailsReveal(
  contentRef,
  () => props.expand,
)

const overflowRevealed = shallowRef(isOpen.value)

const chevronClasses = computed(() => ({
  'rotate-90': isOpen.value,
  'me-1 ml-auto': props.variant === 'default',
  'opacity-0 group-hover:opacity-100': props.variant === 'simple' && !isOpen.value,
}))

const motionReduced = useMotionReduced()

function clearRevealTimer() {
  clearTimeout(revealTimer)
  revealTimer = undefined
}

function revealOverflow() {
  clearRevealTimer()
  overflowRevealed.value = true
}

function waitForRevealEnd() {
  clearRevealTimer()

  if (motionReduced.value) {
    overflowRevealed.value = true
    return
  }

  revealTimer = setTimeout(
    revealOverflow,
    getTransitionDuration(contentRef.value) + REVEAL_FALLBACK_MS,
  )
}

function onContentTransitionEnd(event: TransitionEvent) {
  if (
    event.target !== event.currentTarget ||
    event.propertyName !== 'grid-template-rows' ||
    !isOpen.value
  ) {
    return
  }

  revealOverflow()
}

watch(isOpen, (open) => {
  if (open) {
    waitForRevealEnd()
  } else {
    clearRevealTimer()
    overflowRevealed.value = false
  }

  emits('update:expand', open)
})

watch(motionReduced, (reduced) => {
  if (reduced && isOpen.value) {
    revealOverflow()
  }
})

onScopeDispose(clearRevealTimer)
</script>

<template>
  <details
    data-disclosure
    :class="classes"
    v-bind="attrs"
    :open="detailsOpen"
    @toggle="onDetailsToggle"
  >
    <summary :class="summaryClasses" @click.prevent="onToggleClick">
      <slot name="header" :is-open="isOpen" />

      <slot name="toggle" :is-open="isOpen">
        <IconChevronRight
          aria-hidden="true"
          class="pxd-disclosure--chevron size-3.5 text-foreground-secondary motion-safe:transition-transform-opacity"
          :class="chevronClasses"
        />
      </slot>
    </summary>

    <div
      ref="contentRef"
      class="grid grid-cols-[minmax(0,1fr)] motion-safe:transition-[grid-template-rows]"
      :class="[
        isOpen ? 'grid-rows-[minmax(0,1fr)]' : 'grid-rows-[minmax(0,0fr)]',
        isOpen && overflowRevealed ? 'overflow-visible' : 'overflow-hidden',
      ]"
      @transitionend="onContentTransitionEnd"
    >
      <slot v-if="!unmount || render" :is-open="isOpen" :content-class="contentClasses" />
    </div>
  </details>
</template>
