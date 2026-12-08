<script lang="ts" setup>
import type { ComponentVariant } from '../../types/shared/props'
import type { TagVariant } from '../tag/types'
import type {
  ApprovalCardEmits,
  ApprovalCardProps,
  ApprovalCause,
  ApprovalDecision,
  ApprovalResult,
  ApprovalStatus,
} from './types'
import IconCircleCheckFilled from '@tabler/icons-vue/icons/IconCircleCheckFilled'
import IconCircleXFilled from '@tabler/icons-vue/icons/IconCircleXFilled'
import IconClock from '@tabler/icons-vue/icons/IconClock'
import IconTerminal from '@tabler/icons-vue/icons/IconTerminal'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { isCompositionKeydown } from '../../utils/event.js'
import { isTruthyProp, toArray } from '../../utils/format.js'
import PButton from '../button/index.vue'
import PCheckbox from '../checkbox/index.vue'
import PCodeSnippet from '../code-snippet/index.vue'
import PInput from '../input/index.vue'
import PTag from '../tag/index.vue'

defineOptions({
  name: 'PApprovalCard',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ApprovalCardProps>(), {
  variant: 'warning',
  closeOnPressEscape: true,
})

const emits = defineEmits<ApprovalCardEmits>()

let timerId: ReturnType<typeof setTimeout> | undefined
const STATUS_ICON: Record<ApprovalStatus, typeof IconTerminal> = {
  pending: IconTerminal,
  approved: IconCircleCheckFilled,
  rejected: IconCircleXFilled,
  dismissed: IconClock,
}

const STATUS_CLASS: Record<ApprovalStatus, string> = {
  pending: '',
  approved: 'border-blue-400 bg-blue-200 text-blue-900',
  rejected: 'border-red-400 bg-red-200 text-red-900',
  dismissed: 'border-gray-400 bg-gray-200 text-gray-900',
}

const STATUS_BADGE: Record<ApprovalStatus, TagVariant> = {
  pending: 'amber-subtle',
  approved: 'green-subtle',
  rejected: 'red-subtle',
  dismissed: 'gray-subtle',
}

const VARIANT_CLASS: Record<ComponentVariant, string> = {
  primary: 'border-gray-alpha-400 text-primary',
  error: 'border-red-400 bg-red-200 text-red-900',
  warning: 'border-amber-400 bg-amber-200 text-amber-900',
  success: 'border-green-400 bg-green-200 text-green-900',
}

const internalStatus = shallowRef<ApprovalStatus>('pending')
const remembered = shallowRef(false)
const feedback = shallowRef('')
const timerKey = shallowRef(0)
const status = computed<ApprovalStatus>(() => props.modelValue ?? internalStatus.value)
const isPending = computed(() => status.value === 'pending')
const isDisabled = computed(() => isTruthyProp(props.disabled) || isTruthyProp(props.loading))
const commandList = computed(() => toArray(props.command).filter(Boolean))
const statusIcon = computed(() => STATUS_ICON[status.value])
const statusBadge = computed(() => STATUS_BADGE[status.value])

const iconClass = computed(() =>
  isPending.value ? VARIANT_CLASS[props.variant] : STATUS_CLASS[status.value],
)

const configProvider = useConfigProvider()

const computedHeading = computed(() => props.heading || configProvider.locale.approval.title)
const computedStatusLabel = computed(() => configProvider.locale.approval[status.value])
const computedRememberLabel = computed(
  () => props.rememberLabel || configProvider.locale.approval.remember,
)

useAgentNode({
  name: 'approval-card',
  state: () => ({ status: status.value, disabled: isDisabled.value }),
  pending: () => isTruthyProp(props.loading),
  actions: {
    approve,
    reject,
    dismiss,
    reset,
  },
})

function clearTimer() {
  if (timerId !== undefined) {
    clearTimeout(timerId)
    timerId = undefined
  }
}

function startTimer() {
  clearTimer()

  const { timeout } = props

  if (!isPending.value || !timeout) {
    return
  }

  timerKey.value++

  timerId = setTimeout(() => {
    dismiss('timeout')
  }, timeout)
}

function commit(next: ApprovalDecision, extra: Omit<ApprovalResult, 'status'> = {}) {
  if (!isPending.value) {
    return
  }

  clearTimer()

  const result: ApprovalResult = { ...extra, status: next }

  internalStatus.value = next
  emits('update:model-value', next)
  emits('decide', result)

  if (next === 'approved') {
    emits('approve', result)
  } else if (next === 'rejected') {
    emits('reject', result)
  }
}

function approve(reason?: string) {
  commit('approved', {
    reason,
    remember: props.rememberable ? remembered.value : false,
  })
}

function reject(reason?: string) {
  const feedbackReason = props.allowFeedback ? feedback.value.trim() || undefined : undefined
  commit('rejected', { reason: reason || feedbackReason })
}

function dismiss(cause: ApprovalCause = 'close') {
  commit('dismissed', { cause })
}

function reset() {
  clearTimer()
  remembered.value = false
  feedback.value = ''
  internalStatus.value = 'pending'
  emits('update:model-value', 'pending')
  startTimer()
}

function onEscape(ev: KeyboardEvent) {
  if (!props.closeOnPressEscape || !isPending.value || isCompositionKeydown(ev)) {
    return
  }

  ev.preventDefault()
  dismiss('escape')
}

watch(() => [status.value, props.timeout], startTimer, { immediate: true })

onBeforeUnmount(clearTimer)

defineExpose({
  status,
  approve,
  reject,
  dismiss,
  reset,
})
</script>

<template>
  <div
    data-approval-card
    class="pxd-approval-card bg-background p-3 gap-2 relative flex w-full max-w-full flex-col overflow-hidden rounded-xl border"
    :data-status="status"
    :data-variant="variant"
    v-bind="$attrs"
    @keydown.esc="onEscape"
  >
    <div
      v-if="isPending && timeout"
      :key="timerKey"
      aria-hidden="true"
      class="pxd-approval-card--progress pxd-countdown-progress inset-x-0 top-0 h-0.5 absolute rounded-full bg-current"
      :style="{ animationDuration: `${timeout}ms` }"
    />

    <div class="pxd-approval-card--header gap-2 flex items-center">
      <div
        class="pxd-approval-card--icon size-8 flex shrink-0 items-center justify-center rounded-md border"
        :class="iconClass"
      >
        <Component :is="statusIcon" class="size-em" />
      </div>

      <div class="min-w-0 flex-1">
        <div class="pxd-approval-card--title font-medium text-sm truncate text-foreground">
          {{ computedHeading }}
        </div>

        <div
          v-if="description"
          class="pxd-approval-card--description text-xs truncate text-foreground-secondary"
        >
          {{ description }}
        </div>
      </div>

      <PTag
        v-if="!isPending"
        class="pxd-approval-card--status shrink-0"
        size="sm"
        :variant="statusBadge"
      >
        {{ computedStatusLabel }}
      </PTag>
    </div>

    <slot v-if="$slots.default" />

    <div v-else-if="commandList.length > 0" class="pxd-approval-card--command">
      <PCodeSnippet :text="commandList" variant="secondary" copy-btn="hover" :prompt="false" />
    </div>

    <div v-if="isPending" class="pxd-approval-card--actions gap-2 flex items-center">
      <div v-if="rememberable" class="pxd-approval-card--remember shrink-0">
        <PCheckbox v-model="remembered" :disabled="isDisabled" :label="computedRememberLabel" />
      </div>

      <div v-if="allowFeedback" class="pxd-approval-card--feedback min-w-0 flex-1">
        <PInput
          v-model="feedback"
          size="sm"
          :disabled="isDisabled"
          :placeholder="configProvider.locale.approval.reason"
        />
      </div>

      <div class="gap-2 ms-auto flex items-center">
        <PButton
          size="sm"
          :disabled="isDisabled"
          :text="configProvider.locale.approval.reject"
          @click="reject()"
        />

        <PButton
          size="sm"
          variant="primary"
          :loading="loading"
          :text="configProvider.locale.approval.approve"
          @click="approve()"
        />
      </div>
    </div>
  </div>
</template>
