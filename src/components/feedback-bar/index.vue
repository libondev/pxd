<script lang="ts" setup>
import type { FeedbackBarEmits, FeedbackBarProps } from './types'
import IconInfoCircle from '@tabler/icons-vue/icons/IconInfoCircle'
import IconThumbDown from '@tabler/icons-vue/icons/IconThumbDown'
import IconThumbUp from '@tabler/icons-vue/icons/IconThumbUp'
import IconX from '@tabler/icons-vue/icons/IconX'
import { useConfigProvider } from '../../contexts/config-provider.js'
import PButton from '../button/index.vue'

defineOptions({
  name: 'PFeedbackBar',
  inheritAttrs: false,
})

const props = defineProps<FeedbackBarProps>()
const emits = defineEmits<FeedbackBarEmits>()

const configProvider = useConfigProvider()

function handleClose() {
  emits('close')
}

function handleThumbUp() {
  emits('thumb-up')
}

function handleThumbDown() {
  emits('thumb-down')
}
</script>

<template>
  <div
    data-feedback-bar
    class="pxd-feedback-bar p-1.5 gap-1 flex w-full max-w-full items-center overflow-hidden rounded-xl border bg-background-100"
    v-bind="$attrs"
  >
    <IconInfoCircle aria-hidden="true" class="ms-2.5 me-1 size-em shrink-0 text-gray-900" />

    <span class="pxd-feedback-bar--label text-sm flex-1 shrink-0 text-foreground">
      {{ label }}
    </span>

    <PButton
      variant="ghost"
      size="sm"
      icon-only
      class="text-gray-900"
      :aria-label="configProvider.locale.feedback.thumbUp"
      :title="configProvider.locale.feedback.thumbUp"
      @click="handleThumbUp"
    >
      <IconThumbUp class="size-em" aria-hidden="true" />
    </PButton>

    <PButton
      variant="ghost"
      size="sm"
      icon-only
      class="text-gray-900"
      :aria-label="configProvider.locale.feedback.thumbDown"
      :title="configProvider.locale.feedback.thumbDown"
      @click="handleThumbDown"
    >
      <IconThumbDown class="size-em" aria-hidden="true" />
    </PButton>

    <PButton
      variant="ghost"
      size="sm"
      icon-only
      class="text-gray-900"
      :aria-label="configProvider.locale.feedback.close"
      :title="configProvider.locale.feedback.close"
      @click="handleClose"
    >
      <IconX class="size-em" aria-hidden="true" />
    </PButton>
  </div>
</template>
