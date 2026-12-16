<script lang="ts" setup>
import type { ToolCallProps, ToolCallStatus } from './types'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import IconCircleCheck from '@tabler/icons-vue/icons/IconCircleCheck'
import IconCircleX from '@tabler/icons-vue/icons/IconCircleX'
import IconClock from '@tabler/icons-vue/icons/IconClock'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import { computed, shallowRef, watch } from 'vue'
import { useDelayDestroy } from '../../composables/use-delay-destroy.js'
import { useDetailsCollapse } from '../../composables/use-details-collapse.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getTransitionDuration } from '../../utils/dom.js'
import PCodeBlock from '../code-block/index.vue'

interface PayloadView {
  text: string
  isJson: boolean
}

defineOptions({
  name: 'PToolCall',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ToolCallProps>(), {
  variant: 'default',
  status: 'pending',
  expand: true,
})

const STATUS_ICON: Record<ToolCallStatus, typeof IconClock> = {
  pending: IconClock,
  running: IconLoader,
  completed: IconCircleCheck,
  error: IconCircleX,
}

const contentRef = shallowRef<HTMLElement>()

const inputPayload = computed(() => formatPayload(props.input))
const outputPayload = computed(() => formatPayload(props.output))

const configProvider = useConfigProvider()

const { isOpen, detailsOpen, onToggleClick, onDetailsToggle } = useDetailsCollapse(
  contentRef,
  () => props.expand,
)

const { render, show, hide } = useDelayDestroy(isOpen, {
  delay: () => getTransitionDuration(contentRef.value) + 3000,
})

function formatPayload(value: unknown): PayloadView {
  if (!value) {
    return { text: '', isJson: false }
  }

  const blockText = formatContentBlocks(value)

  if (blockText !== undefined) {
    return { text: blockText, isJson: false }
  }

  if (typeof value === 'string') {
    try {
      return { text: JSON.stringify(JSON.parse(value), null, 2), isJson: true }
    } catch {
      return { text: value, isJson: false }
    }
  }

  try {
    return { text: JSON.stringify(value, null, 2) ?? '', isJson: true }
  } catch {
    return { text: String(value), isJson: false }
  }
}

function formatContentBlocks(value: unknown): string | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  const lines: string[] = []

  for (const item of value) {
    if (isTextBlock(item)) {
      lines.push(item.text)
    } else if (isImageBlock(item)) {
      lines.push('[image]')
    } else {
      return undefined
    }
  }

  return lines.length > 0 ? lines.join('\n') : undefined
}

function isTextBlock(value: unknown): value is { type: 'text'; text: string } {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const { type, text } = value as Record<string, unknown>

  return type === 'text' && typeof text === 'string'
}

function isImageBlock(value: unknown): value is { type: 'image' } {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  return (value as Record<string, unknown>).type === 'image'
}

watch(isOpen, (value) => {
  void (value ? show() : hide())
})
</script>

<template>
  <details
    data-tool-call
    class="pxd-tool-call w-full max-w-full"
    :class="{ 'overflow-hidden rounded-lg border bg-background-100': variant === 'default' }"
    v-bind="$attrs"
    :open="detailsOpen"
    @toggle="onDetailsToggle"
  >
    <summary
      class="pxd-tool-call--trigger group gap-2 text-sm flex cursor-pointer touch-manipulation list-none appearance-none items-center self-focus-ring outline-none select-none focus-visible:-outline-offset-2"
      :class="{
        'font-medium ps-3 p-2.5 rounded-lg text-foreground': variant === 'default',
        'w-max text-foreground-secondary hover:text-foreground motion-safe:transition-colors':
          variant === 'simple',
      }"
      @click.prevent="onToggleClick"
    >
      <Component
        :is="STATUS_ICON[status]"
        class="size-em shrink-0"
        :class="{
          'text-red-900': status === 'error',
          'text-green-900': status === 'completed',
          'motion-safe:animate-spin text-blue-900': status === 'running',
        }"
      />

      <span class="pxd-tool-call--title min-w-0 truncate">
        {{ heading }}
      </span>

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
        class="pxd-tool-call--content gap-4 min-w-0 flex flex-col"
        :class="{
          'p-3 border-t': variant === 'default',
          'ms-1.5 mbs-1.5 ps-3 py-1 border-l': variant === 'simple',
        }"
      >
        <div
          v-if="inputPayload.text || $slots.input"
          class="pxd-tool-call--section gap-2 flex flex-col"
        >
          <div
            class="pxd-tool-call--label text-xs font-medium tracking-wide text-foreground-secondary uppercase"
          >
            {{ configProvider.locale.toolCall.input }}
          </div>
          <slot name="input">
            <PCodeBlock
              class="pxd-tool-call--code"
              :content="inputPayload.text"
              :language="inputPayload.isJson ? 'json' : undefined"
              copy-btn="hidden"
              size="sm"
              wrap
            />
          </slot>
        </div>

        <div
          v-if="outputPayload.text || $slots.output"
          class="pxd-tool-call--section gap-2 flex flex-col"
        >
          <div
            class="pxd-tool-call--label text-xs font-medium tracking-wide text-foreground-secondary uppercase"
          >
            {{ configProvider.locale.toolCall.output }}
          </div>
          <slot name="output">
            <PCodeBlock
              class="pxd-tool-call--code"
              :content="outputPayload.text"
              :language="outputPayload.isJson ? 'json' : undefined"
              copy-btn="hidden"
              size="sm"
              wrap
            />
          </slot>
        </div>
      </div>
    </div>
  </details>
</template>
