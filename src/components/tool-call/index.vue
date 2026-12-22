<script lang="ts" setup>
import type { ToolCallProps, ToolCallStatus } from './types'
import IconCircleCheck from '@tabler/icons-vue/icons/IconCircleCheck'
import IconCircleX from '@tabler/icons-vue/icons/IconCircleX'
import IconClock from '@tabler/icons-vue/icons/IconClock'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import { computed } from 'vue'
import { useConfigProvider } from '../../contexts/config-provider.js'
import PCodeBlock from '../code-block/index.vue'
import PDisclosure from '../disclosure/index.vue'

interface PayloadView {
  text: string
  language: string | undefined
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

const inputPayload = computed(() => formatPayload(props.input, props.inputLanguage))
const outputPayload = computed(() => formatPayload(props.output, props.outputLanguage))

const configProvider = useConfigProvider()

function formatPayload(value: unknown, language: string | undefined): PayloadView {
  if (!value) {
    return { text: '', language }
  }

  const blockText = formatContentBlocks(value)

  if (blockText !== undefined) {
    return { text: blockText, language }
  }

  if (typeof value === 'string') {
    try {
      return { text: JSON.stringify(JSON.parse(value), null, 2), language: language ?? 'json' }
    } catch {
      return { text: value, language }
    }
  }

  try {
    return { text: JSON.stringify(value, null, 2) ?? '', language: language ?? 'json' }
  } catch {
    return { text: String(value), language }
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
</script>

<template>
  <PDisclosure
    data-tool-call
    class="pxd-tool-call"
    :variant="variant"
    :expand="expand"
    summary-class="pxd-tool-call--trigger"
    unmount
    v-bind="$attrs"
  >
    <template #header>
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
    </template>

    <template #default="{ contentClass }">
      <div class="pxd-tool-call--content gap-4 min-w-0 flex flex-col" :class="contentClass">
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
              :language="inputPayload.language"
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
              :language="outputPayload.language"
              copy-btn="hidden"
              size="sm"
              wrap
            />
          </slot>
        </div>
      </div>
    </template>
  </PDisclosure>
</template>
